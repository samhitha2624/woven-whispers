/** Order statuses, order numbers and order tracking. Shared by the browser and the server. */

export const ORDER_STATUSES = ["pending", "processing", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

/** What customers see for each status. */
export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: "Order placed",
  processing: "Packed",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_DESCRIPTIONS: Record<OrderStatus, string> = {
  pending: "We've received your order and will start packing it soon.",
  processing: "Your order is being packed and will be shipped shortly.",
  shipped: "Your order is on its way to you.",
  delivered: "Your order has been delivered. We hope you love it!",
  cancelled: "This order was cancelled. If you paid online, the amount will be refunded.",
};

/** The delivery journey, in order. Cancelled orders leave it. */
export const DELIVERY_STEPS: OrderStatus[] = ["pending", "processing", "shipped", "delivered"];

/** The short order number customers see, e.g. "#7FQ2KD9A" → "7FQ2KD9A". */
export function orderReference(id: string) {
  return id.slice(0, 8).toUpperCase();
}

/** Accepts "#7fq2kd9a", " 7FQ2KD9A " and so on. Returns null when it can't be an order number. */
export function normalizeReference(value: string) {
  const clean = value.trim().replace(/^#/, "").toUpperCase();
  return /^[A-Z0-9]{8}$/.test(clean) ? clean : null;
}

export type StatusEvent = { status: OrderStatus; at: string | null };

/** The safe, customer-facing view of an order returned by the tracking API. */
export type TrackedOrder = {
  reference: string;
  status: OrderStatus;
  createdAt: string | null;
  history: StatusEvent[];
  items: Array<{ name: string; size: string; quantity: number; unitPrice: number; unitMrp?: number; image?: string }>;
  totals: { itemCount: number; mrpTotal: number; discount: number; subtotal: number; shipping: number; total: number };
  payment: { label: string; status: string };
  deliverTo: { name: string; city: string; state: string; pincode: string };
};

/* ---------- Orders remembered on this device ---------- */

const RECENT_KEY = "woven-whispers-orders";
const MAX_RECENT = 10;
export type RecentOrder = { reference: string; contact: string; placedAt: string };

export function loadRecentOrders(): RecentOrder[] {
  try {
    const saved = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter((order): order is RecentOrder => typeof order?.reference === "string" && typeof order?.contact === "string" && typeof order?.placedAt === "string") : [];
  } catch { return []; }
}

export function rememberOrder(order: RecentOrder) {
  try {
    const others = loadRecentOrders().filter((saved) => saved.reference !== order.reference);
    localStorage.setItem(RECENT_KEY, JSON.stringify([order, ...others].slice(0, MAX_RECENT)));
  } catch { /* Storage blocked: the customer can still track with the order number. */ }
}
