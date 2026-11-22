import type { Firestore } from "firebase-admin/firestore";
import { requireAdmin } from "@/lib/server/admin-api";
import { UNPAID_ORDER_TTL_MS, settleUnpaidOrder } from "@/lib/server/payments";
import { isRazorpayConfigured } from "@/lib/server/razorpay";

export async function GET(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  await settleStaleOnlineOrders(access.db);
  const snapshot = await access.db.collection("orders").get();
  const orders = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: doc.get("createdAt")?.toDate?.()?.toISOString?.() ?? null }));
  return Response.json(orders.sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))));
}

/**
 * Online orders whose customer closed the browser mid-payment keep holding stock. When the admin opens
 * the orders list, any that are older than 30 minutes are checked with Razorpay: paid ones are confirmed,
 * the rest are cancelled and their stock returned.
 */
async function settleStaleOnlineOrders(db: Firestore) {
  if (!isRazorpayConfigured()) return;
  const pending = await db.collection("orders").where("paymentStatus", "==", "awaiting_payment").get();
  const cutoff = Date.now() - UNPAID_ORDER_TTL_MS;
  const stale = pending.docs.filter((doc) => (doc.get("createdAt")?.toDate?.()?.getTime?.() ?? 0) < cutoff).slice(0, 20);
  await Promise.all(stale.map(async (doc) => {
    const razorpayOrderId = doc.get("razorpayOrderId");
    try {
      if (typeof razorpayOrderId === "string") await settleUnpaidOrder(db, doc.id, razorpayOrderId);
    } catch (error) {
      console.error("Settling unpaid order failed", doc.id, error);
    }
  }));
}
