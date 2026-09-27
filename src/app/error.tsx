"use client";

import Link from "next/link";
import { useEffect } from "react";
import StatusPage from "@/components/storefront/StatusPage";

/** Catches unexpected errors in any page and offers a way back. */
export default function Error({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage>
      <div className="empty-state is-error" role="alert">
        <span className="empty-state-mark" aria-hidden="true">!</span>
        <h2>Something went wrong</h2>
        <p>We&apos;re sorry, this page couldn&apos;t be loaded. Please try again, or head back to the home page.</p>
        {error.digest && <p className="status-ref">Reference: {error.digest}</p>}
        <div className="empty-state-actions">
          <button className="primary-button" onClick={() => retry()}>Try again</button>
          <Link className="secondary-button" href="/">Back to home</Link>
        </div>
      </div>
    </StatusPage>
  );
}
