"use client";

import { PAYMENT_HINTS, PAYMENT_LABELS, PAYMENT_METHODS, type PaymentMethod } from "@/lib/payment";

type Props = {
  method: PaymentMethod;
  onMethodChange: (method: PaymentMethod) => void;
  disabled: boolean;
  onSubmit: () => void;
};

/** The Payment step of checkout: pay online with Razorpay, or cash on delivery. */
export default function PaymentStep({ method, onMethodChange, disabled, onSubmit }: Props) {
  return (
    <form id="payment-form" className="checkout-form payment-form" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <fieldset disabled={disabled}>
        <legend>Payment method</legend>
        <div className="payment-methods" role="radiogroup" aria-label="Payment method">
          {PAYMENT_METHODS.map((option) => (
            <label key={option} className={`payment-method ${method === option ? "is-selected" : ""}`}>
              <input type="radio" name="payment-method" value={option} checked={method === option} onChange={() => onMethodChange(option)} />
              <span className="payment-method-text">
                <strong>{PAYMENT_LABELS[option]}</strong>
                <small>{PAYMENT_HINTS[option]}</small>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {method === "razorpay" ? (
        <div className="payment-info">
          <p className="payment-info-title"><LockIcon /> Secure payment by Razorpay</p>
          <p className="payment-note">When you click Pay, Razorpay&apos;s secure window opens. Choose UPI (Google Pay, PhonePe, Paytm or any UPI app), a credit or debit card, netbanking or a wallet. Your card and bank details are entered with Razorpay and never reach our store.</p>
        </div>
      ) : (
        <div className="payment-info">
          <p className="payment-info-title">Pay when it arrives</p>
          <p className="payment-note">Pay the delivery partner in cash, or by UPI on their device, when your order arrives. Please keep the exact amount ready.</p>
        </div>
      )}
    </form>
  );
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}
