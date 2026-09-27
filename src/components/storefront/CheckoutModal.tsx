"use client";

import { useEffect, useState } from "react";
import SafeImage from "@/components/SafeImage";
import { INDIAN_STATES } from "@/lib/india";
import { calculateTotals, formatINR, type OrderTotals } from "@/lib/money";
import { ArrowIcon, CloseIcon } from "./icons";
import type { CartItem } from "./CartDrawer";
import Price from "./Price";
import PriceBreakdown from "./PriceBreakdown";

type Customer = { name: string; email: string; phone: string; address: string; city: string; state: string; pincode: string };
type PlacedLine = { name: string; size: string; quantity: number; unitPrice: number; unitMrp?: number; image?: string };
type PlacedOrder = Omit<OrderTotals, "toFreeShipping"> & { id: string; items: PlacedLine[] };

const initial: Customer = { name: "", email: "", phone: "", address: "", city: "", state: "", pincode: "" };

export default function CheckoutModal({ cart, onClose, onPlaced }: { cart: CartItem[]; onClose: () => void; onPlaced: () => void }) {
  const [customer, setCustomer] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<PlacedOrder | null>(null);
  // Snapshot of the estimate at the moment the order was placed, to explain any price change.
  const [estimate, setEstimate] = useState<number | null>(null);
  const totals = calculateTotals(cart.map((item) => ({ price: item.price, mrp: item.mrp, quantity: item.quantity })));
  const field = (key: keyof Customer) => ({ value: customer[key], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setCustomer({ ...customer, [key]: event.target.value }) });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !busy) onClose(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", onKey); };
  }, [busy, onClose]);

  async function placeOrder(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/orders", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ customer, items: cart.map(({ id, size, quantity }) => ({ id, size, quantity })) }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not place your sample order. Please try again.");
      setEstimate(totals.total);
      setOrder(result as PlacedOrder);
      onPlaced();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not place your sample order. Please try again."); }
    finally { setBusy(false); }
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
            <span className="success-mark" aria-hidden="true">✓</span>
            <p className="eyebrow">Sample order placed</p>
            <h2>Thank you, {customer.name.split(" ")[0]}!</h2>
            <p>Order <strong>#{order.id.slice(0, 8).toUpperCase()}</strong> has been recorded and will be delivered to {customer.city}, {customer.state} {customer.pincode}. No payment was taken; this is a sample order.</p>
            {estimate !== null && Math.abs(estimate - order.total) >= 1 && (
              <p className="price-change-note">Some prices changed since you added items to your bag, so the final total differs from the estimate you saw ({formatINR(estimate)}).</p>
            )}
            <div className="success-summary">
              {summaryLines(order.items.map((line, i) => ({ key: `${i}`, name: line.name, size: line.size, quantity: line.quantity, price: line.unitPrice, mrp: line.unitMrp, image: line.image })))}
              <PriceBreakdown totals={order} totalLabel="Order total" />
            </div>
            <button className="primary-button" onClick={onClose}>Continue shopping <ArrowIcon /></button>
          </div>
        ) : (
          <>
            <div className="checkout-heading">
              <p className="eyebrow">Checkout</p>
              <h2>Delivery details</h2>
              <p>We deliver to every state and union territory in India.</p>
            </div>
            <div className="checkout-layout">
              <form id="checkout-form" onSubmit={placeOrder} className="checkout-form">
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

              <aside className="checkout-summary" aria-label="Order summary">
                <h3>Order summary</h3>
                {summaryLines(cart.map((item) => ({ key: `${item.id}-${item.size}`, name: item.name, size: item.size, quantity: item.quantity, price: item.price, mrp: item.mrp, image: item.image })))}
                <PriceBreakdown totals={totals} showFreeShippingProgress />
                {error && <p className="checkout-error" role="alert">{error}</p>}
                <button type="submit" form="checkout-form" className="primary-button full-width" disabled={busy}>
                  {busy ? "Placing order…" : <>Place sample order · {formatINR(totals.total)}<ArrowIcon /></>}
                </button>
                <p className="checkout-disclaimer">This is a sample order. No payment is collected. Prices and stock are confirmed when you place the order.</p>
              </aside>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
