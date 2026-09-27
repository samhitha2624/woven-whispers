import type { Metadata } from "next";
import Link from "next/link";
import StatusPage from "@/components/storefront/StatusPage";

export const metadata: Metadata = { title: "Page not found | Woven Whispers" };

export default function NotFound() {
  return (
    <StatusPage>
      <div className="empty-state">
        <span className="empty-state-mark" aria-hidden="true">✦</span>
        <h2>We couldn&apos;t find that page</h2>
        <p>The link may be old or mistyped. Let&apos;s get you back to something beautiful.</p>
        <div className="empty-state-actions">
          <Link className="primary-button" href="/products">Shop the collection</Link>
          <Link className="secondary-button" href="/">Back to home</Link>
        </div>
      </div>
    </StatusPage>
  );
}
