"use client";

import { useEffect, useState } from "react";
import type { Product } from "@/lib/catalog/types";
import { deliveryPromise, type DeliverySettings } from "@/lib/delivery";
import { ArrowIcon, CloseIcon, TruckIcon } from "./icons";
import ProductGallery from "./ProductGallery";
import Price from "./Price";

/** Descriptions longer than this (or with several paragraphs) start collapsed with a "Read more" toggle. */
const COLLAPSE_AFTER_CHARS = 240;

export default function ProductModal({ product, delivery, onClose, onAdd }: { product: Product; delivery: DeliverySettings; onClose: () => void; onAdd: (product: Product, size: string) => void }) {
  const [size, setSize] = useState(product.sizes[0] ?? "");
  const [expanded, setExpanded] = useState(false);
  const soldOut = product.stock === 0;
  const collapsible = product.description.length > COLLAPSE_AFTER_CHARS || product.description.split("\n").length > 4;

  // Close on Escape, and stop the page behind the popup from scrolling while it is open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="product-modal" role="dialog" aria-modal="true" aria-label={product.name} onClick={(event) => event.stopPropagation()}>
        <button className="close-button" onClick={onClose} aria-label="Close product"><CloseIcon /></button>
        <div className="modal-image"><ProductGallery images={product.images.length ? product.images : [product.image]} alt={product.name} /></div>
        <div className="modal-content">
          {/* Scrolls on its own so the size picker and button below always stay visible. */}
          <div className="modal-info">
            <p className="eyebrow">{product.department} · {product.category}</p>
            <h2>{product.name}</h2>
            <div className="modal-price">
              <Price price={product.price} mrp={product.mrp} size="lg" />
              {product.tag && <span className="modal-tag">{product.tag}</span>}
            </div>
            {product.description && (
              <div className="modal-description-wrap">
                <p id="product-description" className={`modal-description ${collapsible && !expanded ? "is-collapsed" : ""}`}>{product.description}</p>
                {collapsible && (
                  <button className="read-more" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded} aria-controls="product-description">
                    {expanded ? "Show less" : "Read more"}
                  </button>
                )}
              </div>
            )}
            <dl className="modal-details">
              <div><dt>Colour</dt><dd>{product.color || "—"}</dd></div>
              {typeof product.stock === "number" && product.stock > 0 && product.stock <= 5 && <div><dt>Availability</dt><dd>Only {product.stock} left</dd></div>}
            </dl>
          </div>
          <div className="modal-purchase">
            {product.sizes.length > 0 ? (
              <>
                <p className="size-label">Select size{size && <span> · {size}</span>}</p>
                <div className="size-list">
                  {product.sizes.map((option) => <button className={size === option ? "selected" : ""} onClick={() => setSize(option)} key={option} aria-pressed={size === option}>{option}</button>)}
                </div>
              </>
            ) : (
              <p className="modal-unavailable">Sizes for this piece aren&apos;t available right now. Please check back soon.</p>
            )}
            <button className="primary-button full-width" disabled={!size || soldOut} onClick={() => onAdd(product, size)}>
              {soldOut ? "Sold out" : !size ? "Currently unavailable" : "Add to bag"} {!soldOut && size && <ArrowIcon />}
            </button>
            <p className="modal-note"><TruckIcon size={18} /> {deliveryPromise(delivery)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
