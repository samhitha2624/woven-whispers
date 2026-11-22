import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/storefront/SiteChrome";
import TrackOrder from "@/components/storefront/TrackOrder";
import "@/components/storefront/storefront.css";

export const metadata: Metadata = { title: "Track your order | Woven Whispers", description: "Check the delivery status of your Woven Whispers order." };

export default async function TrackPage({ searchParams }: PageProps<"/track">) {
  const { order } = await searchParams;
  return (
    <main className="store">
      <SiteHeader />
      <TrackOrder initialReference={typeof order === "string" ? order : ""} />
      <SiteFooter />
    </main>
  );
}
