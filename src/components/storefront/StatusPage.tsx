import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "./SiteChrome";
import "./storefront.css";

/** Site header + footer around a message, for 404, error and loading screens. */
export default function StatusPage({ children }: { children: ReactNode }) {
  return (
    <main className="store">
      <SiteHeader />
      <section className="status-page">{children}</section>
      <SiteFooter />
    </main>
  );
}

/** Shimmering placeholder cards shown while products load. */
export function ProductGridSkeleton({ count = 8, columns = 4 }: { count?: number; columns?: 3 | 4 }) {
  return (
    <div className={`product-grid ${columns === 3 ? "is-three" : ""}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton-card">
          <div className="skeleton skeleton-image" />
          <div className="skeleton skeleton-line short" />
          <div className="skeleton skeleton-line" />
          <div className="skeleton skeleton-line tiny" />
        </div>
      ))}
    </div>
  );
}
