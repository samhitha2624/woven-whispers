"use client";

import SafeImage from "@/components/SafeImage";
import { useState } from "react";
import { MAX_PRODUCT_IMAGES } from "@/lib/catalog/types";

type Props = {
  images: string[];
  onChange: (images: string[]) => void;
  /** Uploads one file and resolves to its public URL. */
  upload: (file: File) => Promise<string>;
  onMessage: (message: string) => void;
  disabled?: boolean;
};

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

/** Manage a product's photos: upload several at once, add by URL, reorder, choose the main photo, remove. */
export default function ImageGalleryEditor({ images, onChange, upload, onMessage, disabled }: Props) {
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(0);
  const room = MAX_PRODUCT_IMAGES - images.length;

  async function addFiles(files: FileList | null) {
    const chosen = Array.from(files ?? []);
    if (!chosen.length) return;
    const valid = chosen.filter((file) => ACCEPTED.includes(file.type) && file.size <= 5 * 1024 * 1024).slice(0, room);
    if (valid.length < chosen.length) onMessage(`Some files were skipped. Use JPG, PNG or WebP under 5 MB, up to ${MAX_PRODUCT_IMAGES} photos per product.`);
    let next = images;
    let uploaded = 0;
    setUploading(valid.length);
    try {
      for (const file of valid) {
        next = [...next, await upload(file)];
        onChange(next);
        uploaded++;
        setUploading((count) => count - 1);
      }
      if (uploaded) onMessage("Photos uploaded. Save the product to publish them.");
    } catch (error) {
      // Stop at the first failure: problems like missing setup or an expired session affect every file.
      const reason = error instanceof Error ? error.message : "Image upload failed.";
      onMessage(uploaded ? `${uploaded} of ${valid.length} photos uploaded, then an upload failed: ${reason}` : reason);
    } finally {
      setUploading(0);
    }
  }

  function addUrl() {
    const value = url.trim();
    try {
      if (new URL(value).protocol !== "https:") throw new Error();
    } catch { onMessage("Enter a full image link starting with https://"); return; }
    if (images.includes(value)) { onMessage("That photo is already in the gallery."); return; }
    if (room <= 0) { onMessage(`A product can have up to ${MAX_PRODUCT_IMAGES} photos.`); return; }
    onChange([...images, value]);
    setUrl("");
  }

  function move(from: number, to: number) {
    const next = [...images];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange(next);
  }

  return (
    <div className="gallery-editor">
      <div className="gallery-editor-head">
        <span>Photos <small>({images.length}/{MAX_PRODUCT_IMAGES}) · the first photo is the main one</small></span>
      </div>
      <ul className="gallery-editor-list">
        {images.map((src, i) => (
          <li key={src} className={i === 0 ? "is-main" : ""}>
            <div className="gallery-editor-thumb"><SafeImage src={src} alt={`Photo ${i + 1}`} fallbackLabel="Broken link" fill sizes="110px" /></div>
            {i === 0 && <span className="main-badge">Main</span>}
            <div className="gallery-editor-actions">
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move photo ${i + 1} left`}>←</button>
              {i !== 0 && <button type="button" onClick={() => move(i, 0)} aria-label={`Make photo ${i + 1} the main photo`}>Main</button>}
              <button type="button" onClick={() => move(i, i + 1)} disabled={i === images.length - 1} aria-label={`Move photo ${i + 1} right`}>→</button>
              <button type="button" className="danger" onClick={() => onChange(images.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}>✕</button>
            </div>
          </li>
        ))}
        {Array.from({ length: uploading }, (_, i) => <li key={`uploading-${i}`} className="is-uploading"><div className="gallery-editor-thumb" /><span>Uploading…</span></li>)}
        {room > 0 && (
          <li className="gallery-editor-add">
            <label>
              <input type="file" accept={ACCEPTED.join(",")} multiple disabled={disabled || uploading > 0} onChange={(event) => { void addFiles(event.target.files); event.target.value = ""; }} />
              <span className="plus">+</span>
              <span>Upload photos</span>
            </label>
          </li>
        )}
      </ul>
      <div className="gallery-editor-url">
        <input type="url" placeholder="Or paste an image link (https://…)" value={url} onChange={(event) => setUrl(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); addUrl(); } }} disabled={room <= 0} />
        <button type="button" onClick={addUrl} disabled={!url.trim() || room <= 0}>Add link</button>
      </div>
    </div>
  );
}
