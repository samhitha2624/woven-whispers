"use client";

import SafeImage from "@/components/SafeImage";
import { useRef, useState } from "react";
import { ChevronIcon } from "./icons";

/** Swipeable image carousel: native scroll-snap for touch, arrows and thumbnails for mouse, arrow keys for keyboard. */
export default function ProductGallery({ images: provided, alt }: { images: string[]; alt: string }) {
  // A product with no usable photos still gets one placeholder slide.
  const images = provided.length ? provided : [""];
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const many = images.length > 1;

  function goTo(next: number) {
    const el = track.current;
    if (!el) return;
    const target = (next + images.length) % images.length;
    el.scrollTo({ left: target * el.clientWidth, behavior: "smooth" });
    setIndex(target);
  }
  function onScroll() {
    const el = track.current;
    if (el && el.clientWidth) setIndex(Math.round(el.scrollLeft / el.clientWidth));
  }
  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "ArrowRight") { event.preventDefault(); goTo(index + 1); }
    if (event.key === "ArrowLeft") { event.preventDefault(); goTo(index - 1); }
  }

  return (
    <div className="product-gallery" role="region" aria-roledescription="carousel" aria-label={`${alt} photos`}>
      <div className="gallery-stage">
        <div className="gallery-track" ref={track} onScroll={onScroll} onKeyDown={onKeyDown} tabIndex={many ? 0 : -1}>
          {images.map((src, i) => (
            <div className="gallery-slide" key={src || i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${images.length}`}>
              <SafeImage src={src} alt={i === 0 ? alt : `${alt}, photo ${i + 1}`} fill priority={i === 0} sizes="(max-width: 800px) 100vw, 50vw" />
            </div>
          ))}
        </div>
        {many && (
          <>
            <button className="gallery-arrow prev" onClick={() => goTo(index - 1)} aria-label="Previous photo"><ChevronIcon direction="left" /></button>
            <button className="gallery-arrow next" onClick={() => goTo(index + 1)} aria-label="Next photo"><ChevronIcon direction="right" /></button>
            <span className="gallery-count" aria-live="polite">{index + 1} / {images.length}</span>
            <div className="gallery-dots" aria-hidden="true">
              {images.map((src, i) => <span key={src} className={i === index ? "active" : ""} />)}
            </div>
          </>
        )}
      </div>
      {many && (
        <div className="gallery-thumbs">
          {images.map((src, i) => (
            <button key={src} className={i === index ? "active" : ""} onClick={() => goTo(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === index}>
              <SafeImage src={src} alt="" fallbackLabel="" fill sizes="64px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
