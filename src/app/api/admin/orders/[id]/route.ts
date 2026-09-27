import { requireAdmin } from "@/lib/server/admin-api";

const statuses = ["pending", "processing", "shipped", "delivered", "cancelled"];
type Context = { params: Promise<{ id: string }> };
type OrderLine = { productId?: unknown; quantity?: unknown; name?: unknown };
class StatusError extends Error {}

/**
 * Updates an order's status. Orders whose stock was deducted at checkout (`stockDeducted: true`)
 * return that stock when cancelled, and take it again if the admin reopens them.
 */
export async function PATCH(request: Request, { params }: Context) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const { id } = await params;
  const { status } = await request.json().catch(() => ({}));
  if (!statuses.includes(status)) return Response.json({ error: "Invalid order status." }, { status: 400 });
  const db = access.db;
  const ref = db.collection("orders").doc(id);

  try {
    const message = await db.runTransaction(async (transaction) => {
      const order = await transaction.get(ref);
      if (!order.exists) throw new StatusError("Order not found.");
      const previous = order.get("status");
      if (previous === status) return "Order unchanged.";

      const cancelling = status === "cancelled" && previous !== "cancelled";
      const reopening = previous === "cancelled" && status !== "cancelled";
      const tracksStock = order.get("stockDeducted") === true || order.get("stockRestored") === true;
      if (!tracksStock || (!cancelling && !reopening)) {
        transaction.update(ref, { status });
        return "Order updated.";
      }

      // Total quantity per product across all sizes in the order.
      const quantities = new Map<string, number>();
      for (const line of (order.get("items") ?? []) as OrderLine[]) {
        const quantity = Number(line.quantity);
        if (typeof line.productId === "string" && Number.isInteger(quantity) && quantity > 0) {
          quantities.set(line.productId, (quantities.get(line.productId) ?? 0) + quantity);
        }
      }
      const productRefs = [...quantities.keys()].map((productId) => db.collection("products").doc(productId));
      const products = productRefs.length ? await transaction.getAll(...productRefs) : [];

      if (reopening) {
        for (const product of products) {
          const needed = quantities.get(product.id)!;
          const stock = Number(product.get("stock"));
          if (!product.exists || !Number.isInteger(stock) || stock < needed) {
            throw new StatusError(`Can't reopen this order: not enough stock of ${product.get("name") ?? "a deleted product"} (needs ${needed}, has ${Number.isInteger(stock) ? stock : 0}).`);
          }
        }
      }
      for (const product of products) {
        if (!product.exists) continue; // Deleted products can't be restocked.
        const change = quantities.get(product.id)! * (cancelling ? 1 : -1);
        transaction.update(product.ref, { stock: Number(product.get("stock") || 0) + change });
      }
      transaction.update(ref, { status, stockDeducted: reopening, stockRestored: cancelling });
      return cancelling ? "Order cancelled and its stock returned to the store." : "Order reopened and its stock deducted again.";
    });
    return Response.json({ id, status, message });
  } catch (error) {
    if (error instanceof StatusError) return Response.json({ error: error.message }, { status: error.message === "Order not found." ? 404 : 409 });
    console.error("Order status update failed", error);
    return Response.json({ error: "Could not update the order. Please try again." }, { status: 503 });
  }
}
