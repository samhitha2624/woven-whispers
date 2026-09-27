import { getAdminDb } from "@/lib/firebase/admin";
import { INDIAN_STATES, isValidPincode, normalizeIndianMobile } from "@/lib/india";
import { CURRENCY, calculateTotals, effectiveMrp } from "@/lib/money";

type RequestedItem = { id: string; size: string; quantity: number };
class OrderValidationError extends Error {}

export async function POST(request: Request) {
  const db = getAdminDb();
  if (!db) return Response.json({ error: "Ordering is not configured yet. Please try again later." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const customer = body?.customer;
  const items: RequestedItem[] = body?.items;
  const clean = (value: unknown) => typeof value === "string" ? value.trim() : "";
  const name = clean(customer?.name);
  const email = clean(customer?.email).toLowerCase();
  const phone = normalizeIndianMobile(clean(customer?.phone));
  const address = clean(customer?.address);
  const city = clean(customer?.city);
  const state = clean(customer?.state);
  const pincode = clean(customer?.pincode);
  if (!name || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !address || address.length > 200 || !city || city.length > 100) {
    return Response.json({ error: "Please complete all delivery details." }, { status: 400 });
  }
  if (!phone) return Response.json({ error: "Please enter a valid 10-digit Indian mobile number." }, { status: 400 });
  if (!INDIAN_STATES.includes(state)) return Response.json({ error: "Please choose your state." }, { status: 400 });
  if (!isValidPincode(pincode)) return Response.json({ error: "Please enter a valid 6-digit PIN code." }, { status: 400 });
  if (!Array.isArray(items) || items.length === 0 || items.length > 30 || items.some((item) => !item || typeof item.id !== "string" || !item.id || typeof item.size !== "string" || !item.size || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20)) {
    return Response.json({ error: "Your bag has invalid items." }, { status: 400 });
  }
  const keys = items.map((item) => `${item.id}:${item.size}`);
  if (new Set(keys).size !== keys.length) return Response.json({ error: "Your bag has duplicate items." }, { status: 400 });

  // Read each product once, even if it is in the bag in several sizes.
  const productIds = [...new Set(items.map((item) => item.id))];
  const refs = productIds.map((id) => db.collection("products").doc(id));
  const orderRef = db.collection("orders").doc();
  try {
    const order = await db.runTransaction(async (transaction) => {
      const snapshots = await transaction.getAll(...refs);
      const products = new Map(snapshots.map((snapshot) => [snapshot.id, snapshot]));

      const lines = items.map((item) => {
        const product = products.get(item.id)?.data();
        if (!product || product.active !== true || !Array.isArray(product.sizes) || !product.sizes.includes(item.size)) {
          throw new OrderValidationError(`${product?.name ?? "An item"} (size ${item.size}) is no longer available. Please remove it from your bag.`);
        }
        const price = Number(product.price);
        if (!Number.isFinite(price) || price <= 0) throw new OrderValidationError(`${product.name ?? "An item"} is not available for sale right now.`);
        const mrp = effectiveMrp(price, Number(product.mrp));
        return {
          productId: item.id,
          name: String(product.name),
          size: item.size,
          quantity: item.quantity,
          unitPrice: price,
          ...(mrp ? { unitMrp: mrp } : {}),
          lineTotal: Math.round(price * 100 * item.quantity) / 100,
          image: String(product.image ?? ""),
        };
      });

      // Stock is shared across sizes, so check the combined quantity per product.
      const requested = new Map<string, number>();
      for (const line of lines) requested.set(line.productId, (requested.get(line.productId) ?? 0) + line.quantity);
      for (const [id, quantity] of requested) {
        const product = products.get(id)!.data()!;
        const stock = Number(product.stock);
        if (!Number.isInteger(stock) || stock <= 0) throw new OrderValidationError(`${product.name} is sold out. Please remove it from your bag.`);
        if (stock < quantity) throw new OrderValidationError(`Only ${stock} of ${product.name} left. Please reduce the quantity in your bag.`);
      }

      const totals = calculateTotals(lines.map((line) => ({ price: line.unitPrice, mrp: line.unitMrp, quantity: line.quantity })));
      const record = {
        customerName: name, customerEmail: email, phone,
        address: { line1: address, city, state, pincode, country: "India" },
        items: lines,
        itemCount: totals.itemCount,
        mrpTotal: totals.mrpTotal,
        discount: totals.discount,
        subtotal: totals.subtotal,
        shipping: totals.shipping,
        total: totals.total,
        currency: CURRENCY,
        status: "pending",
        paymentStatus: "not_collected",
        // Stock was deducted for this order; cancelling it in admin puts the stock back.
        stockDeducted: true,
        demo: true,
        createdAt: new Date(),
      };
      for (const [id, quantity] of requested) {
        transaction.update(products.get(id)!.ref, { stock: Number(products.get(id)!.data()!.stock) - quantity });
      }
      transaction.create(orderRef, record);
      return record;
    });
    return Response.json({ id: orderRef.id, status: order.status, items: order.items, itemCount: order.itemCount, mrpTotal: order.mrpTotal, discount: order.discount, subtotal: order.subtotal, shipping: order.shipping, total: order.total }, { status: 201 });
  } catch (error) {
    if (error instanceof OrderValidationError) return Response.json({ error: error.message }, { status: 400 });
    console.error("Sample order creation failed", error);
    return Response.json({ error: "Could not place your sample order. Please try again." }, { status: 503 });
  }
}
