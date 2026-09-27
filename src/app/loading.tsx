import { SiteFooter, SiteHeader } from "@/components/storefront/SiteChrome";
import { ProductGridSkeleton } from "@/components/storefront/StatusPage";
import "@/components/storefront/storefront.css";

/** Shown instantly while the home page loads products and settings on the server. */
export default function Loading() {
  return (
    <main className="store" aria-busy="true" aria-label="Loading">
      <SiteHeader />
      <section className="hero">
        <div className="hero-copy">
          <div className="skeleton skeleton-line short" />
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-title" />
          <div className="skeleton skeleton-line" />
        </div>
        <div className="hero-media skeleton" />
      </section>
      <section className="section">
        <div className="skeleton skeleton-heading" />
        <ProductGridSkeleton />
      </section>
      <SiteFooter />
    </main>
  );
}
