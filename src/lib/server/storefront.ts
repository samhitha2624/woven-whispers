import type { Firestore } from "firebase-admin/firestore";
import { isDisplayable, normalizeProduct, type Product } from "@/lib/catalog/types";
import { getAdminDb } from "@/lib/firebase/admin";
import { withStorefrontDefaults, type StorefrontSettings } from "@/lib/storefront-settings";
import { withDeliveryDefaults, type DeliverySettings } from "@/lib/delivery";
import { deleteFromR2 } from "./r2";

export const settingsDoc = (db: Firestore) => db.collection("settings").doc("storefront");
export const deliveryDoc = (db: Firestore) => db.collection("settings").doc("delivery");

/** "error" means the catalog could not be loaded; an empty "ok" list means no products have been added yet. */
export type CatalogStatus = "ok" | "error";
export type Catalog = { status: CatalogStatus; products: Product[] };

let warnedNotConfigured = false;

/**
 * Active, displayable products from Firestore. Resolves to an empty list when Firebase Admin is not
 * configured yet (so the store shows "no products" rather than failing) and throws on real database errors.
 */
export async function loadActiveProducts(): Promise<Product[]> {
  const db = getAdminDb();
  if (!db) {
    if (!warnedNotConfigured) {
      console.warn("Firebase Admin is not configured, so the store has no products to show. See FIREBASE_SETUP.md.");
      warnedNotConfigured = true;
    }
    return [];
  }
  const snapshot = await db.collection("products").where("active", "==", true).get();
  return snapshot.docs.map((doc) => normalizeProduct(doc.id, doc.data())).filter(isDisplayable);
}

/** For pages: never throws; reports whether the list is trustworthy so the UI can show the right message. */
export async function getCatalog(): Promise<Catalog> {
  try {
    return { status: "ok", products: await loadActiveProducts() };
  } catch (error) {
    console.error("Loading products failed", error);
    return { status: "error", products: [] };
  }
}

export async function getStorefrontSettings(): Promise<StorefrontSettings> {
  const db = getAdminDb();
  if (!db) return withStorefrontDefaults(null);
  try {
    return withStorefrontDefaults((await settingsDoc(db).get()).data());
  } catch (error) {
    console.error("Loading storefront settings failed", error);
    return withStorefrontDefaults(null);
  }
}

/** Delivery charges for pages. Falls back to the defaults if they can't be loaded. */
export async function getDeliverySettings(): Promise<DeliverySettings> {
  const db = getAdminDb();
  if (!db) return withDeliveryDefaults(null);
  try {
    return withDeliveryDefaults((await deliveryDoc(db).get()).data());
  } catch (error) {
    console.error("Loading delivery settings failed", error);
    return withDeliveryDefaults(null);
  }
}

/** Deletes an uploaded image from R2 once no product or storefront setting uses it. Never throws. */
export async function removeImageIfUnused(db: Firestore, url: unknown) {
  if (typeof url !== "string" || !url) return;
  try {
    const products = db.collection("products");
    const [asMain, inGallery, settings] = await Promise.all([
      products.where("image", "==", url).limit(1).get(),
      products.where("images", "array-contains", url).limit(1).get(),
      settingsDoc(db).get(),
    ]);
    const usedBySettings = Object.values(settings.data() ?? {}).includes(url);
    if (asMain.empty && inGallery.empty && !usedBySettings) await deleteFromR2(url);
  } catch (error) {
    console.error("Could not remove unused image", error);
  }
}
