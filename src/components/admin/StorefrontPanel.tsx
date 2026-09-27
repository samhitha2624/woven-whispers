"use client";

import SafeImage from "@/components/SafeImage";
import { useEffect, useState } from "react";
import type { Product } from "@/lib/catalog/types";
import { formatINR } from "@/lib/money";
import type { StorefrontSettings } from "@/lib/storefront-settings";

type Props = {
  api: (path: string, init?: RequestInit) => Promise<unknown>;
  upload: (file: File) => Promise<string>;
  products: Product[];
  onToggleFeatured: (product: Product, featured: boolean) => Promise<void>;
  onMessage: (message: string) => void;
};

type ImageKey = "heroImage" | "storyImage";

/** Home page photos (hero and story) plus the products shown under "Featured styles". */
export default function StorefrontPanel({ api, upload, products, onToggleFeatured, onMessage }: Props) {
  const [settings, setSettings] = useState<StorefrontSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState<ImageKey | null>(null);

  useEffect(() => {
    api("/api/admin/storefront")
      .then((data) => setSettings(data as StorefrontSettings))
      .catch((error) => onMessage(error instanceof Error ? error.message : "Could not load storefront settings."));
  }, [api, onMessage]);

  async function replace(key: ImageKey, file: File | undefined) {
    if (!file || !settings) return;
    setUploading(key);
    try {
      const url = await upload(file);
      setSettings({ ...settings, [key]: url });
      onMessage("Photo uploaded. Click “Save home page” to publish it.");
    } catch (error) { onMessage(error instanceof Error ? error.message : "Image upload failed."); }
    finally { setUploading(null); }
  }

  async function save() {
    if (!settings) return;
    setSaving(true);
    try {
      setSettings(await api("/api/admin/storefront", { method: "PUT", body: JSON.stringify(settings) }) as StorefrontSettings);
      onMessage("Home page updated. Customers will see the new photos right away.");
    } catch (error) { onMessage(error instanceof Error ? error.message : "Could not save the home page."); }
    finally { setSaving(false); }
  }

  const featured = products.filter((item) => item.featured);
  const slots: Array<{ key: ImageKey; altKey: "heroImageAlt" | "storyImageAlt"; title: string; hint: string; wide: boolean }> = [
    { key: "heroImage", altKey: "heroImageAlt", title: "Hero photo", hint: "The large photo at the top of the home page. A portrait or square photo works best.", wide: true },
    { key: "storyImage", altKey: "storyImageAlt", title: "“Our story” photo", hint: "Shown beside the “For every woman, and every girl” section.", wide: false },
  ];

  return (
    <>
      <div className="admin-panel">
        <div className="admin-panel-heading">
          <h2>Home page photos</h2>
          <button type="button" className="primary-button" onClick={() => void save()} disabled={!settings || saving || uploading !== null}>{saving ? "Saving…" : "Save home page"}</button>
        </div>
        {!settings ? <p>Loading…</p> : (
          <div className="storefront-slots">
            {slots.map((slot) => (
              <section key={slot.key} className="storefront-slot">
                <div className={`storefront-preview ${slot.wide ? "wide" : ""}`}>
                  <SafeImage src={settings[slot.key]} alt={settings[slot.altKey]} fallbackLabel="Photo can’t be loaded. Check the link." fill sizes="400px" />
                  {uploading === slot.key && <span>Uploading…</span>}
                </div>
                <h3>{slot.title}</h3>
                <p>{slot.hint}</p>
                <label className="file-button">
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading !== null} onChange={(event) => { void replace(slot.key, event.target.files?.[0]); event.target.value = ""; }} />
                  Upload new photo
                </label>
                <label>Or image link (HTTPS)<input type="url" value={settings[slot.key]} onChange={(event) => setSettings({ ...settings, [slot.key]: event.target.value })} /></label>
                <label>Description for screen readers<input value={settings[slot.altKey]} maxLength={140} onChange={(event) => setSettings({ ...settings, [slot.altKey]: event.target.value })} /></label>
              </section>
            ))}
          </div>
        )}
      </div>

      <div className="admin-panel">
        <div className="admin-panel-heading">
          <h2>Featured styles ({featured.length})</h2>
        </div>
        <p>Featured products appear first under “Featured styles” on the home page (up to 8 are shown). Tick or untick to change them instantly.</p>
        {products.some((item) => item.active) ? (
          <ul className="featured-picker">
            {products.filter((item) => item.active).map((item) => (
              <li key={item.id} className={item.featured ? "is-featured" : ""}>
                <label>
                  <div className="featured-thumb"><SafeImage src={item.image} alt="" fallbackLabel="No photo" fill sizes="120px" /></div>
                  <span className="featured-name">{item.name}</span>
                  <span className="featured-meta">{item.department} · {formatINR(item.price)}</span>
                  <span className="featured-toggle"><input type="checkbox" checked={Boolean(item.featured)} onChange={(event) => void onToggleFeatured(item, event.target.checked)} /> Featured</span>
                </label>
              </li>
            ))}
          </ul>
        ) : <p>No active products yet. Add products in the Products tab and mark them Active to feature them here.</p>}
      </div>
    </>
  );
}
