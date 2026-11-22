import type { DocumentSnapshot } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { normalizeIndianMobile } from "@/lib/india";
import { PAYMENT_STATUS_LABELS, describePayment } from "@/lib/payment";
import { isOrderStatus, normalizeReference, orderReference, type StatusEvent, type TrackedOrder } from "@/lib/orders";

const NOT_FOUND = "We couldn't find an order with those details. Check the order number and use the mobile number or email you ordered with.";

const iso = (value: unknown) => {
  const date = value instanceof Date ? value : (value as { toDate?: () => Date })?.toDate?.();
  return date && !Number.isNaN(date.getTime()) ? date.toISOString() : null;
};

/**
 * Order tracking for customers. Needs the order number and the mobile number or email used for the order,
 * so nobody can look up someone else's order. Returns only what the customer needs to see.
 */
export async function POST(request: Request) {
  const db = getAdminDb();
  if (!db) return Response.json({ error: "Order tracking is not available right now. Please try again later." }, { status: 503 });
  const body = await request.json().catch(() => null);
  const reference = normalizeReference(typeof body?.reference === "string" ? body.reference : "");
  const contact = typeof body?.contact === "string" ? body.contact.trim() : "";
  if (!reference) return Response.json({ error: "Enter your 8-character order number, for example 7FQ2KD9A." }, { status: 400 });

  const email = contact.includes("@") ? contact.toLowerCase() : null;
  const phone = email ? null : normalizeIndianMobile(contact);
  if (!email && !phone) return Response.json({ error: "Enter the 10-digit mobile number or the email you ordered with." }, { status: 400 });

  try {
    const snapshot = await db.collection("orders").where(email ? "customerEmail" : "phone", "==", email ?? phone).get();
    const match = snapshot.docs.find((doc) => orderReference(doc.id) === reference);
    if (!match) return Response.json({ error: NOT_FOUND }, { status: 404 });
    return Response.json(toTrackedOrder(match));
  } catch (error) {
    console.error("Order tracking failed", error);
    return Response.json({ error: "Could not look up your order. Please try again." }, { status: 503 });
  }
}

function toTrackedOrder(doc: DocumentSnapshot): TrackedOrder {
  const data = doc.data() ?? {};
  const status = isOrderStatus(data.status) ? data.status : "pending";
  const createdAt = iso(data.createdAt);

  // Orders placed before status history was recorded only know when they were placed and where they are now.
  const recorded: StatusEvent[] = Array.isArray(data.statusHistory)
    ? data.statusHistory.filter((event: { status?: unknown }) => isOrderStatus(event?.status)).map((event: { status: StatusEvent["status"]; at?: unknown }) => ({ status: event.status, at: iso(event.at) }))
    : [];
  const history = recorded.length ? recorded : [{ status: "pending" as const, at: createdAt }, ...(status === "pending" ? [] : [{ status, at: null }])];

  const number = (value: unknown) => Number(value) || 0;
  return {
    reference: orderReference(doc.id),
    status,
    createdAt,
    history,
    items: (Array.isArray(data.items) ? data.items : []).map((item: Record<string, unknown>) => ({
      name: String(item.name ?? "Item"),
      size: String(item.size ?? ""),
      quantity: number(item.quantity),
      unitPrice: number(item.unitPrice),
      ...(typeof item.unitMrp === "number" ? { unitMrp: item.unitMrp } : {}),
      ...(typeof item.image === "string" && item.image ? { image: item.image } : {}),
    })),
    totals: { itemCount: number(data.itemCount), mrpTotal: number(data.mrpTotal), discount: number(data.discount), subtotal: number(data.subtotal), shipping: number(data.shipping), total: number(data.total) },
    payment: {
      label: data.payment ? describePayment(data.payment) : "Not recorded",
      status: status === "cancelled" && data.paymentStatus === "paid" ? "Refund due" : PAYMENT_STATUS_LABELS[data.paymentStatus] ?? "Unknown",
    },
    deliverTo: { name: String(data.customerName ?? ""), city: String(data.address?.city ?? ""), state: String(data.address?.state ?? ""), pincode: String(data.address?.pincode ?? data.address?.postalCode ?? "") },
  };
}
