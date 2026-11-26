import { parseDeliverySettings, withDeliveryDefaults } from "@/lib/delivery";
import { requireAdmin } from "@/lib/server/admin-api";
import { deliveryDoc } from "@/lib/server/storefront";

export async function GET(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  return Response.json(withDeliveryDefaults((await deliveryDoc(access.db).get()).data()));
}

/** Updates the delivery charge and the free-delivery amount. New orders use them straight away. */
export async function PUT(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const { delivery, error } = parseDeliverySettings(await request.json().catch(() => null));
  if (!delivery) return Response.json({ error }, { status: 400 });
  await deliveryDoc(access.db).set({ ...delivery, updatedAt: new Date() });
  return Response.json(delivery);
}
