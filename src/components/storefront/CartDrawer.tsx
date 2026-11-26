"use client";

import SafeImage from "@/components/SafeImage";
import type { Product } from "@/lib/catalog/types";
import type { DeliverySettings } from "@/lib/delivery";
import { calculateTotals } from "@/lib/money";
import { ArrowIcon, CloseIcon } from "./icons";
import Price from "./Price";
import PriceBreakdown from "./PriceBreakdown";

export type CartItem = Product & {
  quantity: number;
  size: string;
  /** Latest stock for this product, used to cap the + button. */
  maxQuantity?: number;
  /** Why this item can't be ordered right now (sold out, removed, size gone…). */
  issue?: string;
};

type CartDrawerProps = {
  cart: CartItem[];
  notice?: string;
  onClose: () => void;
  onQuantity: (id: string, size: string, change: number) => void;
  onRemove: (id: string, size: string) => void;
  onCheckout: () => void;
  delivery: DeliverySettings;
};

export default function CartDrawer({ cart, notice, onClose, onQuantity, onRemove, onCheckout, delivery }: CartDrawerProps) {
  const orderable = cart.filter((item) => !item.issue);
  const blocked = cart.length - orderable.length;
  const totals = calculateTotals(orderable.map((item) => ({ price: item.price, mrp: item.mrp, quantity: item.quantity })), delivery);
  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Your bag" onClick={(event) => event.stopPropagation()}>
        <div className="drawer-heading">
          <h2>Your bag <span>({count})</span></h2>
          <button className="close-button" onClick={onClose} aria-label="Close bag"><CloseIcon /></button>
        </div>
        {notice && <p className="cart-notice" role="status">{notice}</p>}
        {cart.length === 0 ? (
          <div className="empty-cart"><p>Your bag is empty.</p><button className="text-link" onClick={onClose}>Continue shopping</button></div>
        ) : (
          <>
            <div className="cart-items">
              {cart.map((item) => {
                const atLimit = typeof item.maxQuantity === "number" && item.quantity >= item.maxQuantity;
                return (
                  <div className={`cart-item ${item.issue ? "has-issue" : ""}`} key={`${item.id}-${item.size}`}>
                    <div className="cart-thumb"><SafeImage src={item.image} alt="" fallbackLabel="" fill sizes="80px" /></div>
                    <div>
                      <h3>{item.name || "Unnamed item"}</h3>
                      <p>Size {item.size}</p>
                      {item.issue ? (
                        <>
                          <p className="cart-issue" role="alert">{item.issue}</p>
                          <div className="cart-item-actions">
                            {item.issue.startsWith("Only") && <button onClick={() => onQuantity(item.id, item.size, (item.maxQuantity ?? 0) - item.quantity)}>Reduce to {item.maxQuantity}</button>}
                            <button onClick={() => onRemove(item.id, item.size)}>Remove</button>
                          </div>
                        </>
                      ) : (
                        <div className="quantity">
                          <button onClick={() => onQuantity(item.id, item.size, -1)} aria-label={`Remove one ${item.name}`}>−</button>
                          <span>{item.quantity}</span>
                          <button onClick={() => onQuantity(item.id, item.size, 1)} disabled={atLimit} aria-label={atLimit ? `No more ${item.name} in stock` : `Add one ${item.name}`}>+</button>
                        </div>
                      )}
                    </div>
                    <strong>{!item.issue && <Price price={item.price} mrp={item.mrp} quantity={item.quantity} size="sm" />}</strong>
                  </div>
                );
              })}
            </div>
            <div className="cart-summary">
              {blocked > 0 && <p className="cart-issue">{blocked === 1 ? "1 item needs" : `${blocked} items need`} your attention before checkout.</p>}
              {orderable.length > 0 && <PriceBreakdown totals={totals} showFreeShippingProgress delivery={delivery} />}
              <button className="primary-button full-width" onClick={onCheckout} disabled={blocked > 0 || orderable.length === 0}>Checkout<ArrowIcon /></button>
              <p className="checkout-disclaimer">Pay securely with UPI, cards, netbanking or wallets via Razorpay, or cash on delivery.</p>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
