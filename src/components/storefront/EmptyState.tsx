"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";

type Action = { label: string; href: string } | { label: string; onClick: () => void };
type Props = {
  title: string;
  message: string;
  tone?: "empty" | "error";
  actions?: Action[];
  /** Adds a "Try again" button that re-fetches the page's server data. */
  retry?: boolean;
  compact?: boolean;
};

/** Friendly message for empty lists and load failures, with clear next steps. */
export default function EmptyState({ title, message, tone = "empty", actions = [], retry = false, compact = false }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <div className={`empty-state ${tone === "error" ? "is-error" : ""} ${compact ? "is-compact" : ""}`.trim()} role={tone === "error" ? "alert" : "status"}>
      <span className="empty-state-mark" aria-hidden="true">{tone === "error" ? "!" : "✦"}</span>
      <h2>{title}</h2>
      <p>{message}</p>
      {(retry || actions.length > 0) && (
        <div className="empty-state-actions">
          {retry && (
            <button className="primary-button" disabled={pending} onClick={() => startTransition(() => router.refresh())}>
              {pending ? "Trying again…" : "Try again"}
            </button>
          )}
          {actions.map((action) => "href" in action
            ? <Link key={action.label} className="secondary-button" href={action.href}>{action.label}</Link>
            : <button key={action.label} className="secondary-button" onClick={action.onClick}>{action.label}</button>)}
        </div>
      )}
    </div>
  );
}
