import { getAdminDb } from "@/lib/firebase/admin";
import { PaymentError, markOrderPaid, orderSummary, settleUnpaidOrder } from "@/lib/server/payments";
import { fetchRazorpayPayment, isRazorpayConfigured, isSuccessfulPayment, isValidPaymentSignature, type RazorpayPayment } from "@/lib/server/razorpay";

type Context = { params: Promise<{ id: string }> };
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";

/**
 * Called by the checkout after Razorpay Checkout closes.
 * - `verify`: the customer paid. The signature is checked with the secret key before the order is marked paid.
 * - `cancel`: the customer closed Checkout. Razorpay is asked whether a payment went through anyway;
 *   if not, the order is cancelled and its stock returned.
 * Knowing the Razorpay order ID (only given to the browser that placed the order) is required for both.
 */
export async function POST(request: Request, { params }: Context) {
  const db = getAdminDb();
  if (!db || !isRazorpayConfigured()) return Response.json({ error: "Online payment isn't available right now." }, { status: 503 });
  const { id } = await params;
  const body = await request.json().catch(() => null);
  const razorpayOrderId = text(body?.razorpayOrderId);

  const snapshot = await db.collection("orders").doc(id).get();
  if (!snapshot.exists || !razorpayOrderId || snapshot.get("razorpayOrderId") !== razorpayOrderId) {
    return Response.json({ error: "Order not found." }, { status: 404 });
  }

  try {
    if (body?.action === "cancel") {
      const result = await settleUnpaidOrder(db, id, razorpayOrderId);
      return Response.json(result.paid ? { paid: true, order: orderSummary(id, result.order) } : { paid: false });
    }

    if (body?.action !== "verify") return Response.json({ error: "Unknown action." }, { status: 400 });
    const paymentId = text(body?.razorpayPaymentId);
    const signature = text(body?.razorpaySignature);
    if (!paymentId || !signature || !isValidPaymentSignature(razorpayOrderId, paymentId, signature)) {
      return Response.json({ error: "We couldn't verify your payment. If money was deducted, it will be refunded automatically. Please contact us with your order number." }, { status: 400 });
    }

    // The signature proves the payment. Fetch it for the method details shown on the receipt.
    let payment: RazorpayPayment;
    try {
      payment = await fetchRazorpayPayment(paymentId);
    } catch (error) {
      console.error("Fetching Razorpay payment details failed; recording the verified payment without them", error);
      payment = { id: paymentId, order_id: razorpayOrderId, amount: Math.round(Number(snapshot.get("total")) * 100), currency: "INR", status: "captured", method: "" };
    }
    if (payment.order_id !== razorpayOrderId || !isSuccessfulPayment(payment)) {
      return Response.json({ error: "This payment hasn't gone through. Please try again." }, { status: 400 });
    }
    const order = await markOrderPaid(db, id, payment);
    return Response.json({ paid: true, order: orderSummary(id, order) });
  } catch (error) {
    if (error instanceof PaymentError) {
      console.error("Payment check failed", id, error.message);
      return Response.json({ error: "We couldn't confirm your payment. If money was deducted, please contact us with your order number." }, { status: 409 });
    }
    console.error("Payment update failed", id, error);
    return Response.json({ error: "We couldn't reach the payment service. Please try again in a moment." }, { status: 503 });
  }
}
