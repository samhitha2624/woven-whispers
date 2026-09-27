import { discountPercent, effectiveMrp, formatINR } from "@/lib/money";

/** Selling price with the original price (MRP) struck through and the discount, when there is one. */
export default function Price({ price, mrp, quantity = 1, size = "md" }: { price: number; mrp?: number | null; quantity?: number; size?: "sm" | "md" | "lg" }) {
  const original = effectiveMrp(price, mrp);
  const percent = discountPercent(price, mrp);
  return (
    <span className={`price price-${size}`}>
      <span className="price-now">{formatINR(price * quantity)}</span>
      {original && (
        <>
          <s className="price-was" aria-label={`Original price ${formatINR(original * quantity)}`}>{formatINR(original * quantity)}</s>
          <span className="price-off">{percent}% off</span>
        </>
      )}
    </span>
  );
}
