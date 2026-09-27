import { SiteFooter, SiteHeader } from "@/components/storefront/SiteChrome";
import { ProductGridSkeleton } from "@/components/storefront/StatusPage";
import "@/components/storefront/storefront.css";

/** Shown instantly while the catalog loads on the server. */
export default function Loading() {
  return (
    <main className="store" aria-busy="true" aria-label="Loading products">
      <SiteHeader />
      <section className="catalog-page">
        <div className="skeleton skeleton-line tiny" />
        <div className="catalog-intro"><div className="skeleton skeleton-heading" /></div>
        <div className="catalog-layout">
          <aside className="catalog-filters">
            {Array.from({ length: 6 }, (_, i) => <div key={i} className="skeleton skeleton-line" />)}
          </aside>
          <div className="catalog-results"><ProductGridSkeleton count={6} columns={3} /></div>
        </div>
      </section>
      <SiteFooter />
    </main>
  );
}
