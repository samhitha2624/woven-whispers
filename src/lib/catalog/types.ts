export const DEPARTMENTS = ["Women", "Girls"] as const;
export type Department = (typeof DEPARTMENTS)[number];

export const MAX_PRODUCT_IMAGES = 8;

/** Character limits for product text fields, enforced in the admin form and on the server. */
export const PRODUCT_LIMITS = { name: 120, color: 60, description: 1000, tag: 24 } as const;

/** Suggested tags for the admin form; any short custom text is allowed too. */
export const TAG_SUGGESTIONS = ["Sale", "Festive Offer", "New Arrival", "Bestseller", "Limited Edition", "Clearance"];

export type Product = {
  id: string;
  name: string;
  department: Department;
  category: string;
  /** Selling price in whole Indian rupees. */
  price: number;
  /** Optional original price (MRP) in rupees; only shown when higher than `price`. */
  mrp?: number;
  /** Optional short label shown on the product, e.g. "Festive Offer". */
  tag?: string;
  color: string;
  /** Main photo; always equal to images[0]. Kept for cards, orders and older data. */
  image: string;
  /** All photos in display order, shown in the product carousel. */
  images: string[];
  description: string;
  sizes: string[];
  featured?: boolean;
  active?: boolean;
  stock?: number;
};

export function isDepartment(value: unknown): value is Department {
  return typeof value === "string" && (DEPARTMENTS as readonly string[]).includes(value);
}

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const isHttpsUrl = (value: unknown): value is string => {
  if (typeof value !== "string") return false;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
};

/**
 * Turns any Firestore document into a well-typed Product, so hand-edited or partially written data
 * can never crash the UI. Also upgrades older documents: a missing department becomes "Women" and a
 * single `image` becomes a one-photo gallery. Use `isDisplayable` before showing it to customers.
 */
export function normalizeProduct(id: string, data: Record<string, unknown>): Product {
  const gallery = Array.isArray(data.images) ? data.images.filter(isHttpsUrl) : [];
  const images = gallery.length ? [...new Set(gallery)] : isHttpsUrl(data.image) ? [data.image] : [];
  const price = Number(data.price);
  const stock = Number(data.stock);
  const mrp = Number(data.mrp);
  const safePrice = Number.isFinite(price) && price > 0 ? price : 0;
  return {
    id,
    name: text(data.name),
    department: isDepartment(data.department) ? data.department : "Women",
    category: text(data.category) || "Other",
    price: safePrice,
    mrp: Number.isFinite(mrp) && mrp > safePrice && safePrice > 0 ? mrp : undefined,
    tag: text(data.tag).slice(0, PRODUCT_LIMITS.tag) || undefined,
    color: text(data.color),
    image: images[0] ?? "",
    images,
    description: text(data.description),
    sizes: Array.isArray(data.sizes) ? data.sizes.map(text).filter(Boolean) : [],
    featured: data.featured === true,
    active: data.active === true,
    // Missing or invalid stock counts as sold out, matching the checks checkout does on the server.
    stock: Number.isInteger(stock) && stock >= 0 ? stock : 0,
  };
}

/** A product customers can see: it needs at least a name, a price and one photo. */
export function isDisplayable(product: Product) {
  return Boolean(product.name) && product.price > 0 && product.images.length > 0;
}
