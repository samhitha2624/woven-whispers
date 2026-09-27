import { requireAdmin } from "@/lib/server/admin-api";
import { removeImageIfUnused, settingsDoc } from "@/lib/server/storefront";
import { parseStorefrontSettings, withStorefrontDefaults } from "@/lib/storefront-settings";

export async function GET(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  return Response.json(withStorefrontDefaults((await settingsDoc(access.db).get()).data()));
}

export async function PUT(request: Request) {
  const access = await requireAdmin(request);
  if (access.error) return access.error;
  const settings = parseStorefrontSettings(await request.json().catch(() => null));
  if (!settings) return Response.json({ error: "Please choose a hero image and a story image (HTTPS)." }, { status: 400 });
  const ref = settingsDoc(access.db);
  const previous = withStorefrontDefaults((await ref.get()).data());
  await ref.set(settings);
  const replaced = [previous.heroImage, previous.storyImage].filter((url) => url !== settings.heroImage && url !== settings.storyImage);
  await Promise.all(replaced.map((url) => removeImageIfUnused(access.db, url)));
  return Response.json(withStorefrontDefaults(settings));
}
