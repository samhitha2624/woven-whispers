import { requireAdmin, parseProduct } from "@/lib/server/admin-api";
import { normalizeProduct } from "@/lib/catalog/types";
import { removeImageIfUnused } from "@/lib/server/storefront";

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Context) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const { id } = await params;
  const ref = access.db.collection("products").doc(id);
  const existing = await ref.get();
  if (!existing.exists) return Response.json({ error: "Product not found." }, { status: 404 });
  const { product, error } = parseProduct(await request.json().catch(() => null));
  if (!product) return Response.json({ error }, { status: 400 });
  await ref.set(product);
  const previous = normalizeProduct(id, existing.data() ?? {}).images;
  await Promise.all(previous.filter((url) => !product.images.includes(url)).map((url) => removeImageIfUnused(access.db, url)));
  return Response.json({ id, ...product });
}

/** Quick toggles from the admin Storefront tab (currently only `featured`). */
export async function PATCH(request: Request, { params }: Context) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const { id } = await params;
  const body = await request.json().catch(() => null);
  if (typeof body?.featured !== "boolean") return Response.json({ error: "Nothing to update." }, { status: 400 });
  const ref = access.db.collection("products").doc(id);
  if (!(await ref.get()).exists) return Response.json({ error: "Product not found." }, { status: 404 });
  await ref.update({ featured: body.featured });
  return Response.json({ id, featured: body.featured });
}

export async function DELETE(request: Request, { params }: Context) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const { id } = await params;
  const ref = access.db.collection("products").doc(id);
  const images = normalizeProduct(id, (await ref.get()).data() ?? {}).images;
  await ref.delete();
  await Promise.all(images.map((url) => removeImageIfUnused(access.db, url)));
  return new Response(null, { status: 204 });
}
