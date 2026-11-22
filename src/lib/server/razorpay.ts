import { createHmac, timingSafeEqual } from "node:crypto";
import type { PaymentRecord } from "@/lib/payment";

/**
 * Razorpay (server-only). Uses the REST API directly, so no extra package is needed.
 * RAZORPAY_KEY_ID is public (Checkout needs it in the browser); RAZORPAY_KEY_SECRET must stay on the server.
 * Use test keys (rzp_test_…) while developing: no real money moves.
 */
const API = "https://api.razorpay.com/v1";

function getConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
  return keyId && keySecret ? { keyId, keySecret } : null;
}

export function isRazorpayConfigured() {
  return getConfig() !== null;
}

export function razorpayKeyId() {
  return getConfig()?.keyId ?? null;
}

async function call<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const config = getConfig();
  if (!config) throw new Error("Razorpay is not configured.");
  const response = await fetch(`${API}${path}`, {
    method: init?.method ?? "GET",
    headers: {
      Authorization: `Basic ${Buffer.from(`${config.keyId}:${config.keySecret}`).toString("base64")}`,
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
    body: init?.body ? JSON.stringify(init.body) : undefined,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`Razorpay ${path} failed (${response.status}): ${result?.error?.description ?? "unknown error"}`);
  return result as T;
}

export type RazorpayOrder = { id: string; amount: number; currency: string; status: string };
export type RazorpayPayment = {
  id: string; order_id: string; amount: number; currency: string; status: string; method: string;
  vpa?: string | null; bank?: string | null; wallet?: string | null; card?: { network?: string; last4?: string } | null;
};

/** Creates the Razorpay order the customer pays. `amountPaise` is in paise (₹1 = 100). */
export function createRazorpayOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  return call<RazorpayOrder>("/orders", { method: "POST", body: { amount: amountPaise, currency: "INR", receipt, notes } });
}

export function fetchRazorpayPayment(paymentId: string) {
  return call<RazorpayPayment>(`/payments/${encodeURIComponent(paymentId)}?expand[]=card`);
}

export async function fetchRazorpayOrderPayments(razorpayOrderId: string) {
  return (await call<{ items: RazorpayPayment[] }>(`/orders/${encodeURIComponent(razorpayOrderId)}/payments`)).items ?? [];
}

/** True when Checkout's signature proves this payment belongs to this Razorpay order. */
export function isValidPaymentSignature(razorpayOrderId: string, paymentId: string, signature: string) {
  const config = getConfig();
  if (!config) return false;
  const expected = createHmac("sha256", config.keySecret).update(`${razorpayOrderId}|${paymentId}`).digest("hex");
  const given = Buffer.from(signature, "utf8");
  const wanted = Buffer.from(expected, "utf8");
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** A payment that has gone through (captured, or authorised and about to be auto-captured). */
export function isSuccessfulPayment(payment: Pick<RazorpayPayment, "status">) {
  return payment.status === "captured" || payment.status === "authorized";
}

/** The safe details we keep on the order. */
export function paymentDetails(payment: RazorpayPayment): PaymentRecord {
  const details: PaymentRecord = { method: "razorpay", instrument: payment.method };
  if (payment.vpa) details.vpa = payment.vpa;
  if (payment.card?.network) details.cardNetwork = payment.card.network;
  if (payment.card?.last4) details.last4 = payment.card.last4;
  if (payment.bank) details.bank = payment.bank;
  if (payment.wallet) details.wallet = payment.wallet;
  return details;
}
