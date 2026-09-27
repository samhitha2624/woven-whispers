"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";

type Props = Omit<ImageProps, "src"> & {
  src: string | null | undefined;
  /** Text shown in the placeholder when the image is missing or fails to load. Empty string for none. */
  fallbackLabel?: string;
};

/**
 * next/image with a graceful fallback: an empty or broken URL renders a soft placeholder instead of a
 * broken-image icon or a runtime error. Remounts per `src`, so a new URL gets a fresh attempt.
 */
export default function SafeImage({ src, fallbackLabel = "Photo unavailable", ...props }: Props) {
  return <SafeImageInner key={src ?? ""} src={src} fallbackLabel={fallbackLabel} {...props} />;
}

function SafeImageInner({ src, fallbackLabel, alt, className, ...props }: Props) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span className={`image-fallback ${className ?? ""}`.trim()} role={alt ? "img" : undefined} aria-label={alt || undefined}>
        {fallbackLabel && <span>{fallbackLabel}</span>}
      </span>
    );
  }
  return <Image src={src} alt={alt} className={className} unoptimized onError={() => setFailed(true)} {...props} />;
}
