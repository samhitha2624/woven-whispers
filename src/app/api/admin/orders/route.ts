import { requireAdmin } from "@/lib/server/admin-api";

export async function GET(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const snapshot = await access.db.collection("orders").get();
  const orders = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data(), createdAt: doc.get("createdAt")?.toDate?.()?.toISOString?.() ?? null }));
  return Response.json(orders.sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? ""))));
}
