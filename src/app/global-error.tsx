"use client";

/** Last-resort screen if the root layout itself fails. It renders its own document, so styles are inline. */
export default function GlobalError({ retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ alignItems: "center", background: "#fcf8f4", color: "#2b1d17", display: "flex", fontFamily: "Georgia, serif", justifyContent: "center", margin: 0, minHeight: "100vh", padding: 24, textAlign: "center" }}>
        <title>Something went wrong | Woven Whispers</title>
        <div>
          <p style={{ color: "#9d5e4d", fontFamily: "Arial, sans-serif", fontSize: 12, letterSpacing: "0.2em", textTransform: "uppercase" }}>Woven Whispers</p>
          <h1 style={{ fontSize: 34, fontWeight: 400, margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ color: "#76665d", fontFamily: "Arial, sans-serif", lineHeight: 1.6, margin: "0 0 24px" }}>Please try again in a moment.</p>
          <button onClick={() => retry()} style={{ background: "#2b1d17", border: 0, borderRadius: 4, color: "#fff", cursor: "pointer", fontSize: 14, fontWeight: 600, padding: "14px 24px" }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
