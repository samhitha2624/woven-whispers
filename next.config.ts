import type { NextConfig } from "next";

// Allow product images served from the R2 bucket's public URL (r2.dev or a custom domain).
const r2Host = (() => {
  try { return process.env.R2_PUBLIC_URL ? new URL(process.env.R2_PUBLIC_URL).hostname : null; } catch { return null; }
})();

const nextConfig: NextConfig = {
  // Pin the project root: a stray package-lock.json in the home folder otherwise confuses Turbopack.
  turbopack: { root: __dirname },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "**.r2.dev" },
      ...(r2Host ? [{ protocol: "https" as const, hostname: r2Host }] : []),
    ],
  },
};

export default nextConfig;
