import type { DeliverySettings } from "@/lib/delivery";
import { formatINR, type OrderTotals } from "@/lib/money";

type Props = {
  totals: Pick<OrderTotals, "mrpTotal" | "discount" | "subtotal" | "shipping" | "total" | "itemCount"> & { toFreeShipping?: number };
  /** Label for the final row, e.g. "Total" or "Amount paid". */
  totalLabel?: string;
  showFreeShippingProgress?: boolean;
  /** Current delivery settings, to show what free delivery saved and how far the bag is from it. */
  delivery?: DeliverySettings;
};

/** Itemised order maths: MRP, discount, subtotal, delivery and total, plus savings. Same layout everywhere. */
export default function PriceBreakdown({ totals, totalLabel = "Total", showFreeShippingProgress = false, delivery }: Props) {
  const { mrpTotal, discount, subtotal, shipping, total, itemCount } = totals;
  const toFree = totals.toFreeShipping ?? 0;
  // A struck-through charge only makes sense when delivery normally costs something.
  const waivedFee = shipping === 0 && itemCount > 0 && delivery && delivery.fee > 0 ? delivery.fee : 0;
  const freeAbove = delivery && delivery.fee > 0 ? delivery.freeAbove : null;
  const progress = freeAbove ? Math.min(100, Math.round((subtotal / freeAbove) * 100)) : 100;
  return (
    <div className="price-breakdown">
      <dl>
        {discount > 0 && (
          <>
            <div><dt>Total MRP ({itemCount} {itemCount === 1 ? "item" : "items"})</dt><dd>{formatINR(mrpTotal)}</dd></div>
            <div className="is-saving"><dt>Discount on MRP</dt><dd>−{formatINR(discount)}</dd></div>
          </>
        )}
        <div><dt>{discount > 0 ? "Subtotal" : `Subtotal (${itemCount} ${itemCount === 1 ? "item" : "items"})`}</dt><dd>{formatINR(subtotal)}</dd></div>
        <div className={shipping === 0 ? "is-saving" : ""}>
          <dt>Delivery</dt>
          <dd>{shipping === 0 ? (waivedFee ? <><s>{formatINR(waivedFee)}</s> Free</> : "Free") : formatINR(shipping)}</dd>
        </div>
        <div className="is-total"><dt>{totalLabel}</dt><dd>{formatINR(total)}</dd></div>
      </dl>
      {discount + waivedFee > 0 && (
        <p className="savings-banner">You save {formatINR(discount + waivedFee)} on this order</p>
      )}
      {showFreeShippingProgress && itemCount > 0 && freeAbove !== null && (
        <div className="shipping-progress" aria-live="polite">
          <p>{toFree > 0 ? <>Add <strong>{formatINR(toFree)}</strong> more for free delivery</> : <>You&apos;ve unlocked <strong>free delivery</strong></>}</p>
          <div className="shipping-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /></div>
        </div>
      )}
    </div>
  );
}
