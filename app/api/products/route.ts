import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { instrument } from "@/lib/server/metrics";
import { PRODUCTS } from "@/lib/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Catalogue : fiches (lib/products.ts) + prix et stock à jour (base de données). */
export const GET = instrument("/api/products", async () => {
  const rows = await db.product.findMany({ where: { active: true } });
  const live = new Map(rows.map((r) => [r.id, r]));
  const products = PRODUCTS.filter((p) => live.has(p.id)).map((p) => ({
    ...p,
    price: live.get(p.id)!.price,
    stock: live.get(p.id)!.stock,
  }));
  return NextResponse.json({ products });
});
