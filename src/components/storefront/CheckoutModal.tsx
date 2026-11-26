"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import SafeImage from "@/components/SafeImage";
import { INDIAN_STATES } from "@/lib/india";
import type { DeliverySettings } from "@/lib/delivery";
import { calculateTotals, formatINR, type OrderTotals } from "@/lib/money";
import { describePayment, type PaymentMethod, type PaymentRecord } from "@/lib/payment";
import { orderReference, rememberOrder } from "@/lib/orders";
import { ArrowIcon, CloseIcon } from "./icons";
import type { CartItem } from "./CartDrawer";
import PaymentStep from "./PaymentStep";
import Price from "./Price";
import PriceBreakdown from "./PriceBreakdown";
import { openRazorpayCheckout } from "./razorpay-checkout";

type Customer = { name: string; email: string; phone: string; address: string; city: string; state: string; pincode: string };
type PlacedLine = { name: string; size: string; quantity: number; unitPrice: number; unitMrp?: number; image?: string };
type PlacedPayment = PaymentRecord & { transactionId: string | null; amount: number };
type PlacedOrder = Omit<OrderTotals, "toFreeShipping"> & { id: string; items: PlacedLine[]; payment: PlacedPayment; paymentStatus: string };
type RazorpayStart = { keyId: string; orderId: string; amount: number; currency: string };
type Step = "details" | "payment";
/** idle → creating the order → customer paying in Razorpay → confirming with our server. */
type Phase = "idle" | "starting" | "paying" | "confirming";

const initial: Customer = { name: "", email: "", phone: "", address: "", city: "", state: "", pincode: "" };
const NOT_PLACED = "Your order wasn't placed and no money was taken. Please try again.";

async function postJson(url: string, body: unknown) {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? NOT_PLACED);
  return result;
}
const STEPS = ["Delivery", "Payment", "Confirmation"];

export default function CheckoutModal({ cart, delivery, onClose, onPlaced }: { cart: CartItem[]; delivery: DeliverySettings; onClose: () => void; onPlaced: () => void }) {
  const [customer, setCustomer] = useState(initial);
  const [step, setStep] = useState<Step>("details");
  const [method, setMethod] = useState<PaymentMethod>("razorpay");
  const [phase, setPhase] = useState<Phase>("idle");
  const busy = phase !== "idle";
  const [error, setError] = useState("");
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  // Snapshot of the estimate at the moment the order was placed, to explain any price change.
  const [estimate, setEstimate] = useState<number | null>(null);
  const totals = calculateTotals(cart.map((item) => ({ price: item.price, mrp: item.mrp, quantity: item.quantity })), delivery);
  const field = (key: keyof Customer) => ({ value: customer[key], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setCustomer({ ...customer, [key]: event.target.value }) });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKey); };
  }, [busy, onClose]);

  function continueToPayment(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setStep("payment");
  }

  function finish(placed: PlacedOrder) {
    setEstimate(totals.total);
    setOrder(placed);
    // Remember the order on this device so the customer can track it later without retyping details.
    rememberOrder({ reference: orderReference(placed.id), contact: customer.phone, placedAt: new Date().toISOString() });
    onPlaced();
  }

  async function pay() {
    setPhase("starting"); setError("");
    try {
      const created = await postJson("/api/orders", { customer, payment: { method }, items: cart.map(({ id, size, quantity }) => ({ id, size, quantity })) });
      if (method === "cod") return finish(created as PlacedOrder);

      // Online: the server has reserved the stock and created a Razorpay order for the amount it calculated.
      const razorpay = created.razorpay as RazorpayStart;
      const paymentUrl = `/api/orders/${encodeURIComponent(created.id)}/payment`;
      setPhase("paying");
      let checkout;
      try {
        checkout = await openRazorpayCheckout({
          keyId: razorpay.keyId, orderId: razorpay.orderId, amount: razorpay.amount, currency: razorpay.currency,
          description: `Order #${orderReference(created.id)}`,
          prefill: { name: customer.name, email: customer.email, contact: `+91${customer.phone}` },
          notes: { reference: orderReference(created.id) },
        });
      } catch (cause) {
        // Checkout couldn't open (e.g. the script was blocked): release the order so its stock isn't held.
        await postJson(paymentUrl, { action: "cancel", razorpayOrderId: razorpay.orderId }).catch(() => null);
        throw cause;
      }

      setPhase("confirming");
      if (checkout.status === "paid") {
        const result = await postJson(paymentUrl, {
          action: "verify",
          razorpayOrderId: checkout.response.razorpay_order_id,
          razorpayPaymentId: checkout.response.razorpay_payment_id,
          razorpaySignature: checkout.response.razorpay_signature,
        });
        return finish(result.order as PlacedOrder);
      }

      // Closed without paying. The server double-checks with Razorpay in case a payment went through anyway.
      const result = await postJson(paymentUrl, { action: "cancel", razorpayOrderId: razorpay.orderId });
      if (result.paid) return finish(result.order as PlacedOrder);
      setError(checkout.failure ? `Payment failed: ${checkout.failure} ${NOT_PLACED}` : `Payment cancelled. ${NOT_PLACED}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : NOT_PLACED); }
    finally { setPhase("idle"); }
  }

  const summaryLines = (lines: Array<{ key: string; name: string; size: string; quantity: number; price: number; mrp?: number | null; image?: string }>) => (
    <ul className="summary-lines">
      {lines.map((line) => (
        <li key={line.key}>
          <div className="summary-thumb"><SafeImage src={line.image} alt="" fallbackLabel="" fill sizes="56px" /><span className="summary-qty">{line.quantity}</span></div>
          <div className="summary-info">
            <p className="summary-name">{line.name}</p>
            <p className="summary-meta">Size {line.size} · {line.quantity} × {formatINR(line.price)}</p>
          </div>
          <Price price={line.price} mrp={line.mrp} quantity={line.quantity} size="sm" />
        </li>
      ))}
    </ul>
  );

  const stepIndex = order ? 2 : step === "payment" ? 1 : 0;
  const stepper = (
    <ol className="checkout-steps" aria-label="Checkout progress">
      {STEPS.map((label, index) => (
        <li key={label} className={index < stepIndex ? "is-done" : index === stepIndex ? "is-current" : ""} aria-current={index === stepIndex ? "step" : undefined}>
          <span className="checkout-step-dot" aria-hidden="true">{index < stepIndex ? "✓" : index + 1}</span>{label}
        </li>
      ))}
    </ol>
  );

  const payLabel = method === "cod" ? <>Place order · {formatINR(totals.total)}<ArrowIcon /></> : <>Pay {formatINR(totals.total)}<ArrowIcon /></>;

  return (
    <div className="modal-backdrop" onClick={() => { if (!busy) onClose(); }}>
      <section className={`checkout-modal ${order || cart.length === 0 ? "is-narrow" : ""}`} role="dialog" aria-modal="true" aria-label={order ? "Order confirmation" : "Checkout"} onClick={(event) => event.stopPropagation()}>
        <button className="close-button" onClick={onClose} disabled={busy} aria-label="Close checkout"><CloseIcon /></button>

        {!order && cart.length === 0 ? (
          <div className="checkout-success">
            <p className="eyebrow">Checkout</p>
            <h2>Your bag is empty</h2>
            <p>Add something you love to your bag, then come back to check out.</p>
            <button className="primary-button" onClick={onClose}>Continue shopping</button>
          </div>
        ) : order ? (
          <div className="checkout-success">
            {stepper}
            <span className="success-mark" aria-hidden="true">✓</span>
            <p className="eyebrow">{order.payment.method === "cod" ? "Order placed" : "Payment successful"}</p>
            <h2>Thank you, {customer.name.split(" ")[0]}!</h2>
            <p>Order <strong>#{orderReference(order.id)}</strong> is confirmed and will be delivered to {customer.city}, {customer.state} {customer.pincode}. Keep this order number to track your delivery.</p>
            <dl className="payment-receipt">
              <div><dt>{order.payment.method === "cod" ? "To pay on delivery" : "Amount paid"}</dt><dd>{formatINR(order.total)}</dd></div>
              <div><dt>Payment method</dt><dd>{describePayment(order.payment)}</dd></div>
              {order.payment.transactionId && <div><dt>Transaction ID</dt><dd><code>{order.payment.transactionId}</code></dd></div>}
            </dl>
            {estimate !== null && Math.abs(estimate - order.total) >= 1 && (
              <p className="price-change-note">Some prices changed since you added items to your bag, so the final total differs from the estimate you saw ({formatINR(estimate)}).</p>
            )}
            <div className="success-summary">
              {summaryLines(order.items.map((line, i) => ({ key: `${i}`, name: line.name, size: line.size, quantity: line.quantity, price: line.unitPrice, mrp: line.unitMrp, image: line.image })))}
              <PriceBreakdown totals={order} totalLabel={order.payment.method === "cod" ? "Order total" : "Amount paid"} delivery={delivery} />
            </div>
            <div className="checkout-success-actions">
              <Link className="secondary-button" href={`/track?order=${orderReference(order.id)}`}>Track your order</Link>
              <button className="primary-button" onClick={onClose}>Continue shopping <ArrowIcon /></button>
            </div>
          </div>
        ) : (
          <>
            {stepper}
            <div className="checkout-heading">
              <p className="eyebrow">Checkout</p>
              <h2>{step === "details" ? "Delivery details" : "Payment"}</h2>
              <p>{step === "details" ? "We deliver to every state and union territory in India." : "Choose how you'd like to pay. Online payments are processed securely by Razorpay."}</p>
            </div>
            <div className="checkout-layout">
              {step === "details" ? (
                <form id="checkout-form" onSubmit={continueToPayment} className="checkout-form">
                  <fieldset>
                    <legend>Contact</legend>
                    <div className="checkout-fields">
                      <label className="wide">Full name<input required maxLength={100} autoComplete="name" {...field("name")} /></label>
                      <label>Email<input required type="email" maxLength={254} autoComplete="email" {...field("email")} /></label>
                      <label>Mobile number
                        <span className="phone-input"><span>+91</span><input required type="tel" inputMode="numeric" pattern="[6-9][0-9]{9}" maxLength={10} placeholder="10-digit mobile" title="Enter a 10-digit Indian mobile number" autoComplete="tel-national" {...field("phone")} /></span>
                      </label>
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>Delivery address</legend>
                    <div className="checkout-fields">
                      <label className="wide">House no., building, street, area<input required maxLength={200} autoComplete="street-address" {...field("address")} /></label>
                      <label>City / Town<input required maxLength={100} autoComplete="address-level2" {...field("city")} /></label>
                      <label>PIN code<input required inputMode="numeric" pattern="[1-9][0-9]{5}" maxLength={6} placeholder="6-digit PIN" title="Enter a 6-digit PIN code" autoComplete="postal-code" {...field("pincode")} /></label>
                      <label className="wide">State / Union territory
                        <select required autoComplete="address-level1" {...field("state")}>
                          <option value="" disabled>Choose state</option>
                          {INDIAN_STATES.map((state) => <option key={state}>{state}</option>)}
                        </select>
                      </label>
                    </div>
                  </fieldset>
                </form>
              ) : (
                <div>
                  <div className="delivery-recap">
                    <div>
                      <p className="delivery-recap-label">Delivering to</p>
                      <p><strong>{customer.name}</strong> · +91 {customer.phone}</p>
                      <p>{customer.address}, {customer.city}, {customer.state} {customer.pincode}</p>
                    </div>
                    <button type="button" className="text-button" onClick={() => { setStep("details"); setError(""); }} disabled={busy}>Change</button>
                  </div>
                  <PaymentStep method={method} onMethodChange={(next) => { setMethod(next); setError(""); }} disabled={busy} onSubmit={pay} />
                </div>
              )}

              <aside className="checkout-summary" aria-label="Order summary">
                <h3>Order summary</h3>
                {summaryLines(cart.map((item) => ({ key: `${item.id}-${item.size}`, name: item.name, size: item.size, quantity: item.quantity, price: item.price, mrp: item.mrp, image: item.image })))}
                <PriceBreakdown totals={totals} showFreeShippingProgress={step === "details"} delivery={delivery} />
                {error && <p className="checkout-error" role="alert">{error}</p>}
                {step === "details" ? (
                  <button type="submit" form="checkout-form" className="primary-button full-width">Continue to payment<ArrowIcon /></button>
                ) : (
                  <button type="submit" form="payment-form" className="primary-button full-width" disabled={busy}>
                    {phase === "idle" ? payLabel : method === "cod" ? "Placing order…" : phase === "starting" ? "Opening secure payment…" : phase === "paying" ? "Waiting for payment…" : "Confirming payment…"}
                  </button>
                )}
                <p className="checkout-disclaimer">
                  {step === "details" ? "You'll choose how to pay on the next step." : method === "razorpay" ? "Payments are processed securely by Razorpay. Prices and stock are confirmed when you pay." : "Prices and stock are confirmed when you place the order."}
                </p>
              </aside>
            </div>

            {phase === "confirming" && (
              <div className="payment-processing" role="status" aria-live="assertive">
                <span className="payment-spinner" aria-hidden="true" />
                <p><strong>Confirming your payment</strong></p>
                <p>Please don&apos;t close or refresh this window.</p>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
