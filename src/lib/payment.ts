/**
 * Payment methods. Shared by the checkout (browser) and the orders API (server).
 *
 * Online payments go through Razorpay Checkout: the customer enters card, UPI or bank details in
 * Razorpay's own secure window, never on this site. Cash on delivery is collected by the courier.
 */

export const PAYMENT_METHODS = ["razorpay", "cod"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  razorpay: "Pay online",
  cod: "Cash on delivery",
};

export const PAYMENT_HINTS: Record<PaymentMethod, string> = {
  razorpay: "UPI, credit & debit cards, netbanking and wallets",
  cod: "Pay in cash or UPI when your order arrives",
};

/** What the browser sends with an order. */
export type PaymentInput = { method: PaymentMethod };

/**
 * Payment status of an order:
 * - awaiting_payment: Razorpay checkout opened, not paid yet (stock is held)
 * - paid: paid online, or cash collected on delivery
 * - cod_pending: cash on delivery, not collected yet
 * - abandoned: the customer closed Razorpay without paying (order cancelled, stock returned)
 * - not_collected: older sample orders from before payments existed
 */
export const PAYMENT_STATUS_LABELS: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  paid: "Paid",
  cod_pending: "Pay on delivery",
  abandoned: "Payment not completed",
  not_collected: "Not collected",
};

/** Details recorded on an order. Online payments keep only what Razorpay reports, never full card numbers. */
export type PaymentRecord = Partial<{
  method: string;
  /** For Razorpay: upi, card, netbanking, wallet, emi or paylater. */
  instrument: string;
  vpa: string;
  cardNetwork: string;
  last4: string;
  bank: string;
  wallet: string;
  // Older demo orders.
  upiId: string;
  brand: string;
}>;

const INSTRUMENTS: Record<string, string> = { upi: "UPI", card: "Card", netbanking: "Netbanking", wallet: "Wallet", emi: "EMI", paylater: "Pay later" };

/** One line for receipts, tracking and the admin, e.g. "UPI · name@okaxis" or "Visa card •••• 1111". */
export function describePayment(payment: PaymentRecord) {
  switch (payment.method) {
    case "razorpay": {
      switch (payment.instrument) {
        case "upi": return payment.vpa ? `UPI · ${payment.vpa}` : "UPI";
        case "card": return `${payment.cardNetwork ? `${payment.cardNetwork} card` : "Card"}${payment.last4 ? ` •••• ${payment.last4}` : ""}`;
        case "netbanking": return payment.bank ? `Netbanking · ${payment.bank}` : "Netbanking";
        case "wallet": return payment.wallet ? `Wallet · ${payment.wallet}` : "Wallet";
        default: return payment.instrument ? `${INSTRUMENTS[payment.instrument] ?? payment.instrument} (Razorpay)` : "Online (Razorpay)";
      }
    }
    case "cod": return "Cash on delivery";
    // Demo payments recorded before Razorpay was added.
    case "upi": return `UPI · ${payment.upiId}`;
    case "card": return `${payment.brand ?? "Card"} •••• ${payment.last4}`;
    case "netbanking": return `Netbanking · ${payment.bank}`;
    default: return "Unknown";
  }
}

export type ParsedPayment = { payment: PaymentInput; error?: undefined } | { payment?: undefined; error: string };

/** Server-side check of the payment choice sent with an order. */
export function parsePayment(value: unknown): ParsedPayment {
  const method = (value as { method?: unknown } | null)?.method;
  return method === "razorpay" || method === "cod" ? { payment: { method } } : { error: "Please choose a payment method." };
}
