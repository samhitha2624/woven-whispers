/** Razorpay Checkout in the browser: loads checkout.js on demand and opens the payment window. */

const SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

export type RazorpaySuccess = { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string };
type RazorpayInstance = { open: () => void; on: (event: "payment.failed", handler: (response: { error?: { description?: string } }) => void) => void };
type RazorpayConstructor = new (options: Record<string, unknown>) => RazorpayInstance;
declare global { interface Window { Razorpay?: RazorpayConstructor } }

let loading: Promise<RazorpayConstructor> | null = null;

function loadRazorpay() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loading ??= new Promise<RazorpayConstructor>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => window.Razorpay ? resolve(window.Razorpay) : reject(new Error("Razorpay did not load."));
    script.onerror = () => { script.remove(); loading = null; reject(new Error("Couldn't load Razorpay. Check your internet connection and try again.")); };
    document.body.appendChild(script);
  });
  return loading;
}

export type CheckoutResult = { status: "paid"; response: RazorpaySuccess } | { status: "dismissed"; failure?: string };

type Options = {
  keyId: string; orderId: string; amount: number; currency: string; description: string;
  prefill: { name: string; email: string; contact: string };
  notes?: Record<string, string>;
};

/**
 * Opens Razorpay Checkout and resolves when the customer pays or closes it. A failed attempt keeps the
 * window open so the customer can retry; its reason is reported if they then close it.
 */
export async function openRazorpayCheckout(options: Options): Promise<CheckoutResult> {
  const Razorpay = await loadRazorpay();
  return new Promise((resolve) => {
    let failure: string | undefined;
    const checkout = new Razorpay({
      key: options.keyId,
      order_id: options.orderId,
      amount: options.amount,
      currency: options.currency,
      name: "Woven Whispers",
      description: options.description,
      image: `${window.location.origin}/brand/woven-whispers-monogram.png`,
      prefill: options.prefill,
      notes: options.notes,
      theme: { color: "#9d5e4d" },
      retry: { enabled: true },
      handler: (response: RazorpaySuccess) => resolve({ status: "paid", response }),
      modal: { confirm_close: true, ondismiss: () => resolve({ status: "dismissed", failure }) },
    });
    checkout.on("payment.failed", (response) => { failure = response.error?.description; });
    checkout.open();
  });
}
