"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import SafeImage from "@/components/SafeImage";
import { formatINR } from "@/lib/money";
import {
  DELIVERY_STEPS, STATUS_DESCRIPTIONS, STATUS_LABELS, loadRecentOrders, normalizeReference,
  type OrderStatus, type RecentOrder, type TrackedOrder,
} from "@/lib/orders";
import { ArrowIcon } from "./icons";
import Price from "./Price";
import PriceBreakdown from "./PriceBreakdown";

const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
const dateOnly = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });
const formatDate = (iso: string | null, withTime = true) => iso ? (withTime ? dateTime : dateOnly).format(new Date(iso)) : null;

/** Lets customers look up an order by order number + mobile/email, and shows its delivery progress. */
export default function TrackOrder({ initialReference = "" }: { initialReference?: string }) {
  const [reference, setReference] = useState(initialReference);
  const [contact, setContact] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [recent, setRecent] = useState<RecentOrder[]>([]);

  const track = useCallback(async (lookup: { reference: string; contact: string }) => {
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/orders/track", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(lookup) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error ?? "Could not look up your order. Please try again.");
      setOrder(result as TrackedOrder);
    } catch (cause) {
      setOrder(null);
      setError(cause instanceof Error ? cause.message : "Could not look up your order. Please try again.");
    } finally { setBusy(false); }
  }, []);

  // Orders placed on this device are remembered, so a link like /track?order=7FQ2KD9A opens straight away.
  useEffect(() => {
    const saved = loadRecentOrders();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage after mount
    setRecent(saved);
    const wanted = normalizeReference(initialReference);
    const known = wanted && saved.find((item) => item.reference === wanted);
    if (known) { setContact(known.contact); void track(known); }
  }, [initialReference, track]);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    void track({ reference, contact });
  }

  function open(saved: RecentOrder) {
    setReference(saved.reference); setContact(saved.contact);
    void track(saved);
  }

  return (
    <section className="track-page">
      <div className="track-heading">
        <p className="eyebrow">Order tracking</p>
        <h1>Track your order</h1>
        <p>Enter the order number from your confirmation and the mobile number or email you ordered with.</p>
      </div>

      <div className="track-layout">
        <div>
          <form className="track-form" onSubmit={submit}>
            <div className="checkout-fields">
              <label>Order number
                <input required value={reference} onChange={(event) => setReference(event.target.value)} placeholder="e.g. 7FQ2KD9A" maxLength={9} autoCapitalize="characters" autoComplete="off" spellCheck={false} />
              </label>
              <label>Mobile number or email
                <input required value={contact} onChange={(event) => setContact(event.target.value)} placeholder="10-digit mobile or email" maxLength={254} autoComplete="email" />
              </label>
            </div>
            {error && <p className="checkout-error" role="alert">{error}</p>}
            <button type="submit" className="primary-button full-width" disabled={busy}>{busy ? "Looking up your order…" : <>Track order<ArrowIcon /></>}</button>
          </form>

          {recent.length > 0 && (
            <div className="recent-orders">
              <h2>Orders from this device</h2>
              <ul>
                {recent.map((saved) => (
                  <li key={saved.reference}>
                    <button type="button" className={order?.reference === saved.reference ? "is-active" : ""} onClick={() => open(saved)} disabled={busy}>
                      <strong>#{saved.reference}</strong>
                      <span>Placed {formatDate(saved.placedAt, false)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div aria-live="polite">
          {order ? <OrderStatusCard order={order} /> : (
            <div className="track-placeholder">
              <span className="empty-state-mark" aria-hidden="true">✦</span>
              <p>Your order&apos;s delivery progress will appear here.</p>
              <Link href="/products" className="text-button">Continue shopping</Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function OrderStatusCard({ order }: { order: TrackedOrder }) {
  const cancelled = order.status === "cancelled";
  const reached = cancelled ? 0 : DELIVERY_STEPS.indexOf(order.status);
  // The latest time each status was reached (an order can be cancelled and reopened).
  const when = (status: OrderStatus) => [...order.history].reverse().find((event) => event.status === status)?.at ?? null;
  const steps: OrderStatus[] = cancelled ? ["pending", "cancelled"] : DELIVERY_STEPS;

  return (
    <article className="track-card">
      <header className="track-card-header">
        <div>
          <p className="eyebrow">Order #{order.reference}</p>
          <h2>{STATUS_LABELS[order.status]}</h2>
          <p>{STATUS_DESCRIPTIONS[order.status]}</p>
        </div>
        <span className={`track-badge is-${order.status}`}>{STATUS_LABELS[order.status]}</span>
      </header>

      <ol className={`track-timeline ${cancelled ? "is-cancelled" : ""}`}>
        {steps.map((status, index) => {
          const done = cancelled ? true : index <= reached;
          const at = when(status);
          return (
            <li key={status} className={`${done ? "is-done" : ""} ${(cancelled ? status === "cancelled" : index === reached) ? "is-current" : ""}`}>
              <span className="track-dot" aria-hidden="true">{done ? (status === "cancelled" ? "✕" : "✓") : ""}</span>
              <div>
                <p className="track-step-label">{STATUS_LABELS[status]}</p>
                <p className="track-step-date">{done ? formatDate(at) ?? "Done" : "Pending"}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <dl className="payment-receipt track-facts">
        <div><dt>Delivering to</dt><dd>{order.deliverTo.name}, {order.deliverTo.city}, {order.deliverTo.state} {order.deliverTo.pincode}</dd></div>
        <div><dt>Payment</dt><dd>{order.payment.label} · {order.payment.status}</dd></div>
        {order.createdAt && <div><dt>Ordered on</dt><dd>{formatDate(order.createdAt)}</dd></div>}
      </dl>

      <ul className="summary-lines">
        {order.items.map((item, index) => (
          <li key={index}>
            <div className="summary-thumb"><SafeImage src={item.image} alt="" fallbackLabel="" fill sizes="56px" /><span className="summary-qty">{item.quantity}</span></div>
            <div className="summary-info">
              <p className="summary-name">{item.name}</p>
              <p className="summary-meta">Size {item.size} · {item.quantity} × {formatINR(item.unitPrice)}</p>
            </div>
            <Price price={item.unitPrice} mrp={item.unitMrp} quantity={item.quantity} size="sm" />
          </li>
        ))}
      </ul>
      <PriceBreakdown totals={order.totals} totalLabel="Order total" />
    </article>
  );
}
