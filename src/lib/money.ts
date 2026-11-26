import type { DeliverySettings } from "./delivery";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

export const CURRENCY = "INR";

/** Formats whole rupees in Indian digit grouping, e.g. ₹12,499. */
export function formatINR(rupees: number) {
  return inr.format(rupees);
}

/** Delivery charge for an order subtotal (after discounts), using the admin's delivery settings. */
export function deliveryFeeFor(subtotal: number, delivery: DeliverySettings) {
  if (delivery.fee === 0) return 0;
  return delivery.freeAbove !== null && subtotal >= delivery.freeAbove ? 0 : delivery.fee;
}

/** The original price (MRP) to show struck through, or null when the item isn't discounted. */
export function effectiveMrp(price: number, mrp?: number | null) {
  return typeof mrp === "number" && Number.isFinite(mrp) && mrp > price ? mrp : null;
}

/** Whole-number discount percentage, e.g. 20 for ₹1,599 against an MRP of ₹1,999. */
export function discountPercent(price: number, mrp?: number | null) {
  const original = effectiveMrp(price, mrp);
  return original ? Math.round((1 - price / original) * 100) : 0;
}

export type PricedLine = { price: number; mrp?: number | null; quantity: number };
export type OrderTotals = {
  /** Sum of MRPs (original prices) × quantity. */
  mrpTotal: number;
  /** Savings from discounted items. */
  discount: number;
  /** What the items cost after discounts. */
  subtotal: number;
  shipping: number;
  total: number;
  itemCount: number;
  /** How much more to spend for free delivery (0 once qualified). */
  toFreeShipping: number;
};

/**
 * One source of truth for order maths, used by the bag, the checkout and the server. Works in paise
 * internally so fractional legacy prices can never cause rounding drift.
 */
export function calculateTotals(lines: PricedLine[], delivery: DeliverySettings): OrderTotals {
  let mrpPaise = 0;
  let subtotalPaise = 0;
  let itemCount = 0;
  for (const line of lines) {
    const price = Math.round(line.price * 100);
    const mrp = Math.round((effectiveMrp(line.price, line.mrp) ?? line.price) * 100);
    subtotalPaise += price * line.quantity;
    mrpPaise += mrp * line.quantity;
    itemCount += line.quantity;
  }
  const subtotal = subtotalPaise / 100;
  const shipping = itemCount ? deliveryFeeFor(subtotal, delivery) : 0;
  return {
    mrpTotal: mrpPaise / 100,
    discount: (mrpPaise - subtotalPaise) / 100,
    subtotal,
    shipping,
    total: (subtotalPaise + shipping * 100) / 100,
    itemCount,
    toFreeShipping: itemCount && shipping > 0 && delivery.freeAbove !== null ? delivery.freeAbove - subtotal : 0,
  };
}
