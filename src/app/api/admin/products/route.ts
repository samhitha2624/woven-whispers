import { requireAdmin, parseProduct } from "@/lib/server/admin-api";
import { normalizeProduct } from "@/lib/catalog/types";

export async function GET(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const snapshot = await access.db.collection("products").get();
  return Response.json(snapshot.docs.map((doc) => normalizeProduct(doc.id, doc.data())));
}

export async function POST(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const { product, error } = parseProduct(await request.json().catch(() => null));
  if (!product) return Response.json({ error }, { status: 400 });
  const ref = await access.db.collection("products").add(product);
  return Response.json({ id: ref.id, ...product }, { status: 201 });
}
