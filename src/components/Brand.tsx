import Image from "next/image";
import Link from "next/link";

export const BRAND_NAME = "Woven Whispers";
export const BRAND_TAGLINE = "Wear the kind of beauty people whisper about.";

/** Monogram + wordmark lockup used in the storefront and admin headers. */
export default function Brand({ className = "" }: { className?: string }) {
  return (
    <Link href="/" className={`brand ${className}`.trim()} aria-label={`${BRAND_NAME} home`}>
      <Image src="/brand/woven-whispers-monogram.png" alt="" width={44} height={44} priority />
      <span>{BRAND_NAME}</span>
    </Link>
  );
}
