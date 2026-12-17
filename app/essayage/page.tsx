import type { Metadata } from "next";
import { TryOnStudio } from "@/components/tryon3d/studio";
import { getProduct, TRY_ON_PRODUCTS } from "@/lib/products";

export const metadata: Metadata = {
  title: "Essayage 3D — Maison Atlas",
  description: "Essayez nos pièces sur un mannequin 3D femme ou homme, dans la taille de votre choix.",
};

export default async function EssayagePage({ searchParams }: { searchParams: Promise<{ product?: string; id?: string }> }) {
  const { product, id } = await searchParams;
  const wanted = product ?? id ?? "";
  const initial = getProduct(wanted)?.id ?? TRY_ON_PRODUCTS[0]!.id;
  return <TryOnStudio initialId={initial} />;
}
