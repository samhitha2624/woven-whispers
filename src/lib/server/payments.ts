import { FieldValue, type DocumentData, type Firestore } from "firebase-admin/firestore";
import { fetchRazorpayOrderPayments, isSuccessfulPayment, paymentDetails, type RazorpayPayment } from "./razorpay";

export class PaymentError extends Error {}

/** How long an unpaid online order holds its stock before the admin dashboard releases it. */
export const UNPAID_ORDER_TTL_MS = 30 * 60 * 1000;

/** What the checkout's confirmation screen needs about an order. */
export function orderSummary(id: string, data: DocumentData) {
  const { paidAt: _paidAt, ...payment } = (data.payment ?? {}) as Record<string, unknown>;
  void _paidAt;
  return {
    id, status: data.status, paymentStatus: data.paymentStatus, payment, items: data.items,
    itemCount: data.itemCount, mrpTotal: data.mrpTotal, discount: data.discount, subtotal: data.subtotal, shipping: data.shipping, total: data.total,
  };
}

/**
 * Marks an online order as paid. Safe to call more than once for the same payment.
 * If the order had already been released (customer closed Checkout, then the payment went through late),
 * it stays cancelled and shows "Refund due" so the admin can refund it from the Razorpay dashboard.
 */
export async function markOrderPaid(db: Firestore, orderId: string, payment: RazorpayPayment) {
  const ref = db.collection("orders").doc(orderId);
  return db.runTransaction(async (transaction) => {
    const order = await transaction.get(ref);
    if (!order.exists) throw new PaymentError("Order not found.");
    const data = order.data()!;
    if (data.razorpayOrderId !== payment.order_id) throw new PaymentError("This payment does not belong to this order.");
    if (data.paymentStatus === "paid") return data;
    const expected = Math.round(Number(data.total) * 100);
    if (Number(payment.amount) !== expected) throw new PaymentError(`Paid amount (${payment.amount} paise) does not match the order total (${expected} paise).`);

    const updates = {
      paymentStatus: "paid",
      payment: { ...data.payment, ...paymentDetails(payment), transactionId: payment.id, amount: Number(data.total), paidAt: new Date() },
      ...(data.status === "cancelled" ? { paidAfterCancel: true } : {}),
    };
    transaction.update(ref, updates);
    return { ...data, ...updates };
  });
}

/** Cancels an unpaid online order and returns its stock. Does nothing if it is no longer awaiting payment. */
export async function releaseUnpaidOrder(db: Firestore, orderId: string) {
  const ref = db.collection("orders").doc(orderId);
  await db.runTransaction(async (transaction) => {
    const order = await transaction.get(ref);
    if (!order.exists || order.get("paymentStatus") !== "awaiting_payment") return;

    const quantities = new Map<string, number>();
    for (const line of (order.get("items") ?? []) as Array<{ productId?: unknown; quantity?: unknown }>) {
      const quantity = Number(line.quantity);
      if (typeof line.productId === "string" && Number.isInteger(quantity) && quantity > 0) {
        quantities.set(line.productId, (quantities.get(line.productId) ?? 0) + quantity);
      }
    }
    const refs = [...quantities.keys()].map((id) => db.collection("products").doc(id));
    const products = order.get("stockDeducted") === true && refs.length ? await transaction.getAll(...refs) : [];
    for (const product of products) {
      if (product.exists) transaction.update(product.ref, { stock: Number(product.get("stock") || 0) + quantities.get(product.id)! });
    }
    transaction.update(ref, {
      status: "cancelled",
      statusHistory: FieldValue.arrayUnion({ status: "cancelled", at: new Date() }),
      paymentStatus: "abandoned",
      stockDeducted: false,
      stockRestored: products.length > 0,
    });
  });
}

/**
 * Settles an online order that is still awaiting payment: asks Razorpay whether it was paid after all
 * (marks it paid), otherwise releases it. Throws if Razorpay can't be reached, so nothing is released by mistake.
 */
export async function settleUnpaidOrder(db: Firestore, orderId: string, razorpayOrderId: string) {
  const paid = (await fetchRazorpayOrderPayments(razorpayOrderId)).find(isSuccessfulPayment);
  if (paid) return { paid: true as const, order: await markOrderPaid(db, orderId, paid) };
  await releaseUnpaidOrder(db, orderId);
  return { paid: false as const };
}
