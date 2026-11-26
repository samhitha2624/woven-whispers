import { checkAdminRequest, getAdminDb } from "@/lib/firebase/admin";
import { isCategory } from "@/lib/catalog/taxonomy";
import { MAX_PRODUCT_IMAGES, PRODUCT_LIMITS, isDepartment, type Product } from "@/lib/catalog/types";

export async function requireAdmin(request: Request) {
  const check = await checkAdminRequest(request);
  if (!check.ok) return { error: Response.json({ error: check.error, ...(check.code ? { code: check.code } : {}) }, { status: check.status }) };
  const db = getAdminDb();
  if (!db) return { error: Response.json({ error: "Firebase Admin is not configured." }, { status: 503 }) };
  return { db };
}

export type ParsedProduct = { product: Omit<Product, "id">; error?: undefined } | { product?: undefined; error: string };

/** Validates admin product input. Returns the clean product, or a message naming the field to fix. */
export function parseProduct(value: unknown): ParsedProduct {
  if (!value || typeof value !== "object") return { error: "Please enter the product details." };
  const input = value as Record<string, unknown>;
  const string = (key: string) => typeof input[key] === "string" ? (input[key] as string).trim() : "";
  const name = string("name");
  const color = string("color");
  const description = string("description");
  const category = string("category");
  const department = input.department;
  const sizes = Array.isArray(input.sizes) ? input.sizes.filter((size): size is string => typeof size === "string" && Boolean(size.trim())).map((size) => size.trim()) : [];
  const price = Number(input.price);
  const stock = Number(input.stock);
  // Optional discount: an empty, zero or missing MRP means "no discount".
  const rawMrp = input.mrp;
  const hasMrp = rawMrp !== undefined && rawMrp !== null && rawMrp !== "" && Number(rawMrp) !== 0;
  const mrp = Number(rawMrp);
  const tag = string("tag");

  if (!name) return { error: "Please enter a product name." };
  if (name.length > PRODUCT_LIMITS.name) return { error: `Product name is too long (maximum ${PRODUCT_LIMITS.name} characters).` };
  if (!isDepartment(department)) return { error: "Please choose a department." };
  if (!isCategory(department, category)) return { error: "Please choose a category." };
  if (!Number.isInteger(price) || price <= 0) return { error: "Price must be a whole number of rupees above 0." };
  if (!Number.isInteger(stock) || stock < 0) return { error: "Stock must be a whole number (0 or more)." };
  if (hasMrp && (!Number.isInteger(mrp) || mrp <= price)) return { error: "Original price (MRP) must be a whole number higher than the selling price, or left empty for no discount." };
  if (tag.length > PRODUCT_LIMITS.tag) return { error: `Tag is too long (maximum ${PRODUCT_LIMITS.tag} characters).` };
  if (!color) return { error: "Please enter a colour." };
  if (color.length > PRODUCT_LIMITS.color) return { error: `Colour is too long (maximum ${PRODUCT_LIMITS.color} characters).` };
  if (!sizes.length) return { error: "Please add at least one size." };
  if (!description) return { error: "Please enter a description." };
  if (description.length > PRODUCT_LIMITS.description) return { error: `Description is too long (${description.length} characters; maximum ${PRODUCT_LIMITS.description}).` };

  // Accept a gallery (`images`) or, from older clients, a single `image`. The first photo is the main one.
  const rawImages = Array.isArray(input.images) ? input.images : [input.image];
  const images = [...new Set(rawImages.filter((url): url is string => typeof url === "string").map((url) => url.trim()).filter(Boolean))];
  if (!images.length) return { error: "Please add at least one photo." };
  if (images.length > MAX_PRODUCT_IMAGES) return { error: `A product can have up to ${MAX_PRODUCT_IMAGES} photos.` };
  for (const image of images) {
    try {
      if (new URL(image).protocol !== "https:") throw new Error();
    } catch { return { error: "Every photo must be an https:// link." }; }
  }
  // Firestore rejects undefined, so optional fields are only included when set.
  return { product: { name, department, category, color, image: images[0], images, description, sizes, price, ...(hasMrp ? { mrp } : {}), ...(tag ? { tag } : {}), stock, active: input.active === true, featured: input.featured === true } };
}
