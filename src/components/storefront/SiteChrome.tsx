import Image from "next/image";
import Link from "next/link";
import Brand, { BRAND_NAME } from "@/components/Brand";
import type { Department } from "@/lib/catalog/types";
import { deliveryHighlight, deliveryPromise, type DeliverySettings } from "@/lib/delivery";
import { BagIcon, SearchIcon } from "./icons";

export const catalogHref = (department?: Department, category?: string) => {
  const params = new URLSearchParams();
  if (department) params.set("department", department);
  if (category) params.set("category", category);
  const query = params.toString();
  return query ? `/products?${query}` : "/products";
};

/**
 * Announcement bar + sticky header. The bag button only renders when `onOpenBag` is given.
 * Without `delivery` (loading and error screens) the bar avoids quoting a charge that may be out of date.
 */
export function SiteHeader({ bagCount = 0, onOpenBag, delivery }: { bagCount?: number; onOpenBag?: () => void; delivery?: DeliverySettings }) {
  return (
    <>
      <div className="announcement">{delivery ? deliveryPromise(delivery) : "Delivered to every state and union territory in India"}</div>
      <header className="site-header">
        <div className="site-header-inner">
          <nav className="main-nav" aria-label="Main navigation">
            <Link href={catalogHref("Women")}>Women</Link>
            <Link href={catalogHref("Girls")}>Girls</Link>
            <Link href="/products">Shop all</Link>
          </nav>
          <Brand />
          <div className="header-actions">
            <Link href="/track" className="header-link">Track order</Link>
            <Link href="/products#search" className="icon-button" aria-label="Search products"><SearchIcon /></Link>
            {onOpenBag && (
              <button className="icon-button bag-button" onClick={onOpenBag} aria-label={`Open bag with ${bagCount} items`}>
                <BagIcon />{bagCount > 0 && <span>{bagCount}</span>}
              </button>
            )}
          </div>
        </div>
        <nav className="mobile-nav" aria-label="Mobile navigation">
          <Link href={catalogHref("Women")}>Women</Link>
          <Link href={catalogHref("Girls")}>Girls</Link>
          <Link href={catalogHref("Women", "Sarees")}>Sarees</Link>
          <Link href={catalogHref("Women", "Kurtas & Kurtis")}>Kurtas</Link>
          <Link href="/products">Shop all</Link>
          <Link href="/track">Track order</Link>
        </nav>
      </header>
    </>
  );
}

export function SiteFooter({ delivery }: { delivery?: DeliverySettings }) {
  return (
    <footer className="site-footer">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link href="/" aria-label={`${BRAND_NAME} home`}><Image src="/brand/woven-whispers-logo.png" alt={BRAND_NAME} width={132} height={132} className="footer-logo" /></Link>
          <p>Clothing for women and girls, delivered across India.</p>
        </div>
        <div>
          <h4>Women</h4>
          <Link href={catalogHref("Women", "Sarees")}>Sarees</Link>
          <Link href={catalogHref("Women", "Kurtas & Kurtis")}>Kurtas &amp; Kurtis</Link>
          <Link href={catalogHref("Women", "Lehengas")}>Lehengas</Link>
          <Link href={catalogHref("Women", "Dresses")}>Dresses</Link>
        </div>
        <div>
          <h4>Girls</h4>
          <Link href={catalogHref("Girls", "Frocks & Dresses")}>Frocks &amp; Dresses</Link>
          <Link href={catalogHref("Girls", "Ethnic Wear")}>Ethnic Wear</Link>
          <Link href={catalogHref("Girls", "Party Wear")}>Party Wear</Link>
          <Link href={catalogHref("Girls", "Winterwear")}>Winterwear</Link>
        </div>
        <div>
          <h4>Help</h4>
          {delivery && <p>{deliveryHighlight(delivery).join(" ")}</p>}
          <p>Shipping to all states &amp; UTs</p>
          <Link href="/track">Track your order</Link>
          <Link href="/#story">Our story</Link>
          <Link href="/admin">Store admin</Link>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 {BRAND_NAME}</span>
        <span>All prices in Indian Rupees (₹)</span>
      </div>
    </footer>
  );
}
