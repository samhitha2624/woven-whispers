"use client";

import { useEffect, useState } from "react";
import { DELIVERY_LIMITS, deliveryPromise, parseDeliverySettings, type DeliverySettings } from "@/lib/delivery";
import { formatINR } from "@/lib/money";

type Props = {
  api: (path: string, init?: RequestInit) => Promise<unknown>;
  onMessage: (message: string) => void;
};

/** Delivery charge and free-delivery amount. Values are kept as text while editing so fields can be emptied. */
export default function DeliveryPanel({ api, onMessage }: Props) {
  const [saved, setSaved] = useState<DeliverySettings | null>(null);
  const [fee, setFee] = useState("");
  const [freeAbove, setFreeAbove] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api("/api/admin/delivery")
      .then((data) => {
        const delivery = data as DeliverySettings;
        setSaved(delivery); setFee(String(delivery.fee)); setFreeAbove(delivery.freeAbove === null ? "" : String(delivery.freeAbove));
      })
      .catch((error) => onMessage(error instanceof Error ? error.message : "Could not load delivery settings."));
  }, [api, onMessage]);

  // Live preview of what customers will see, or the problem to fix.
  const preview = parseDeliverySettings({ fee, freeAbove });

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!preview.delivery) { onMessage(preview.error); return; }
    setSaving(true);
    try {
      const delivery = await api("/api/admin/delivery", { method: "PUT", body: JSON.stringify(preview.delivery) }) as DeliverySettings;
      setSaved(delivery);
      onMessage("Delivery charges updated. New orders use them right away.");
    } catch (error) { onMessage(error instanceof Error ? error.message : "Could not save delivery charges."); }
    finally { setSaving(false); }
  }

  if (!saved) return <div className="admin-panel"><p>Loading delivery settings…</p></div>;
  const unchanged = preview.delivery?.fee === saved.fee && preview.delivery?.freeAbove === saved.freeAbove;

  return (
    <form className="admin-panel" onSubmit={save}>
      <h2>Delivery charges</h2>
      <p>Charged once per order. Changes apply to new orders straight away; orders already placed keep the charge they were placed with.</p>
      <div className="admin-form-grid">
        <label>Delivery charge per order (₹) <small>0 = always free</small>
          <input required type="number" min="0" max={DELIVERY_LIMITS.maxFee} step="1" inputMode="numeric" value={fee} onChange={(event) => setFee(event.target.value)} />
        </label>
        <label>Free delivery on orders from (₹) <small>optional · leave empty for no free delivery</small>
          <input type="number" min="1" max={DELIVERY_LIMITS.maxFreeAbove} step="1" inputMode="numeric" value={freeAbove} onChange={(event) => setFreeAbove(event.target.value)} placeholder="e.g. 999" disabled={fee.trim() === "0"} />
        </label>
      </div>
      <div className="delivery-preview" aria-live="polite">
        {preview.delivery ? (
          <>
            <p><b>Customers will see:</b> “{deliveryPromise(preview.delivery)}”</p>
            <p><b>Examples:</b> {[499, 999, 1999].map((subtotal) => {
              const { fee: charge, freeAbove: threshold } = preview.delivery!;
              const due = charge === 0 || (threshold !== null && subtotal >= threshold) ? 0 : charge;
              return `${formatINR(subtotal)} order → ${due ? `${formatINR(due)} delivery` : "free delivery"}`;
            }).join(" · ")}</p>
          </>
        ) : <p className="admin-error">{preview.error}</p>}
      </div>
      <div className="admin-form-actions">
        <button className="primary-button" disabled={saving || !preview.delivery || unchanged}>{saving ? "Saving…" : "Save delivery charges"}</button>
      </div>
    </form>
  );
}
