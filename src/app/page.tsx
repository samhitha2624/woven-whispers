import Storefront from "@/components/storefront/Storefront";
import { getCatalog, getDeliverySettings, getStorefrontSettings } from "@/lib/server/storefront";

// Render on every request so admin changes to products, home page photos and delivery charges show up immediately.
export const dynamic = "force-dynamic";

export default async function Home() {
  const [catalog, settings, delivery] = await Promise.all([getCatalog(), getStorefrontSettings(), getDeliverySettings()]);
  return <Storefront products={catalog.products} catalogStatus={catalog.status} settings={settings} delivery={delivery} />;
}
