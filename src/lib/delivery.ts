/**
 * Delivery charges the admin sets in /admin → Delivery. Stored in Firestore at settings/delivery.
 * Shared by the store (to show charges), the checkout (estimate) and the orders API (the real total).
 */
import { formatINR } from "./money";
export { deliveryFeeFor } from "./money";

export type DeliverySettings = {
  /** Charge per order in whole rupees. 0 means delivery is always free. */
  fee: number;
  /** Orders with a subtotal at or above this get free delivery. null means no free-delivery offer. */
  freeAbove: number | null;
};

export const DEFAULT_DELIVERY: DeliverySettings = { fee: 79, freeAbove: 999 };
export const DELIVERY_LIMITS = { maxFee: 10_000, maxFreeAbove: 10_00_000 };

/** One line for banners, e.g. "Free delivery across India on orders above ₹999". */
export function deliveryPromise(delivery: DeliverySettings) {
  if (delivery.fee === 0) return "Free delivery across India on every order";
  if (delivery.freeAbove === null) return `Delivery across India for ${formatINR(delivery.fee)}`;
  return `Free delivery across India on orders above ${formatINR(delivery.freeAbove)}`;
}

/** Short title + detail, e.g. ["Free delivery", "On orders above ₹999"]. */
export function deliveryHighlight(delivery: DeliverySettings): [string, string] {
  if (delivery.fee === 0) return ["Free delivery", "On every order"];
  if (delivery.freeAbove === null) return ["Delivery", `${formatINR(delivery.fee)} per order`];
  return ["Free delivery", `On orders above ${formatINR(delivery.freeAbove)}`];
}

const wholeRupees = (value: unknown, max: number) => {
  const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof number === "number" && Number.isInteger(number) && number >= 0 && number <= max ? number : null;
};

/** Merges stored values over the defaults, ignoring anything malformed. */
export function withDeliveryDefaults(value: unknown): DeliverySettings {
  const input = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const fee = wholeRupees(input.fee, DELIVERY_LIMITS.maxFee);
  if (fee === null) return DEFAULT_DELIVERY;
  const freeAbove = input.freeAbove === null ? null : wholeRupees(input.freeAbove, DELIVERY_LIMITS.maxFreeAbove);
  return { fee, freeAbove: freeAbove === 0 ? null : freeAbove };
}

export type ParsedDelivery = { delivery: DeliverySettings; error?: undefined } | { delivery?: undefined; error: string };

/** Strict check for admin saves. An empty free-delivery amount means "no free delivery". */
export function parseDeliverySettings(value: unknown): ParsedDelivery {
  const input = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  const fee = wholeRupees(input.fee, DELIVERY_LIMITS.maxFee);
  if (fee === null) return { error: `Delivery charge must be a whole number of rupees from 0 to ${formatINR(DELIVERY_LIMITS.maxFee)}.` };
  const empty = input.freeAbove === null || input.freeAbove === undefined || input.freeAbove === "" || input.freeAbove === 0 || input.freeAbove === "0";
  if (empty) return { delivery: { fee, freeAbove: null } };
  const freeAbove = wholeRupees(input.freeAbove, DELIVERY_LIMITS.maxFreeAbove);
  if (freeAbove === null) return { error: `Free delivery amount must be a whole number of rupees up to ${formatINR(DELIVERY_LIMITS.maxFreeAbove)}, or left empty.` };
  return { delivery: { fee, freeAbove } };
}
