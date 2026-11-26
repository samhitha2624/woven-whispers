import type { Metadata } from "next";
import Storefront from "@/components/storefront/Storefront";
import { CATEGORIES } from "@/lib/catalog/taxonomy";
import { isDepartment } from "@/lib/catalog/types";
import { getCatalog, getDeliverySettings } from "@/lib/server/storefront";

export const metadata: Metadata = { title: "Shop women's & girls' clothing | Woven Whispers", description: "Sarees, kurtas, lehengas, dresses and girls' wear. Filter by category, size and price. Delivered across India." };

export default async function ProductsPage({ searchParams }: PageProps<"/products">) {
  const [params, catalog, delivery] = await Promise.all([searchParams, getCatalog(), getDeliverySettings()]);
  const department = isDepartment(params.department) ? params.department : "All";
  // Ignore unknown or mistyped categories in the URL instead of showing an empty page.
  const known = department === "All" ? Object.values(CATEGORIES).flat() : CATEGORIES[department];
  const category = typeof params.category === "string" && known.includes(params.category) ? params.category : "All";
  // Remount when the query changes so links like "Women" → "Girls" reset the filters.
  return <Storefront key={`${department}:${category}`} mode="catalog" products={catalog.products} catalogStatus={catalog.status} initialDepartment={department} initialCategory={category} delivery={delivery} />;
}
