import { NextResponse } from "next/server";
import { loadActiveProducts } from "@/lib/server/storefront";

/**
 * Public JSON feed of active products. Always responds with an array: `[]` when no products have been
 * added (or Firebase is not configured yet), and a 503 with an error message if the database fails.
 * The storefront pages load products on the server and don't call this.
 */
export async function GET() {
  try {
    return NextResponse.json(await loadActiveProducts());
  } catch (error) {
    console.error("Loading products failed", error);
    return NextResponse.json({ error: "Could not load products." }, { status: 503 });
  }
}

