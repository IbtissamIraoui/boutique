import type { Metadata } from "next";
import { getDepartment } from "@/lib/products";
import { CatalogueView } from "./catalogue-view";

export const metadata: Metadata = {
  title: "Catalogue — Maison Atlas",
  description: "Hauts, pantalons, casquettes et chaussures : toute la collection Maison Atlas.",
};

export default async function CataloguePage({ searchParams }: { searchParams: Promise<{ rayon?: string; categorie?: string }> }) {
  const { rayon, categorie } = await searchParams;
  const dept = getDepartment(rayon);
  const cat = dept?.categories.find((c) => c === categorie);
  return <CatalogueView initialDepartment={dept?.id ?? null} initialCategory={cat ?? null} />;
}
