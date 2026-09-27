import Storefront from "@/components/storefront/Storefront";
import { getCatalog, getStorefrontSettings } from "@/lib/server/storefront";

// Render on every request so admin changes to products and home page photos show up immediately.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [catalog, settings] = await Promise.all([getCatalog(), getStorefrontSettings()]);
  return <Storefront products={catalog.products} catalogStatus={catalog.status} settings={settings} />;
}
