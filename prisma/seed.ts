/** Données de départ : copie le catalogue (lib/products.ts) dans la table Product. Idempotent. */
import { PrismaClient } from "@prisma/client";
import { PRODUCTS } from "../lib/products";

const db = new PrismaClient();

async function main() {
  for (const p of PRODUCTS) {
    await db.product.upsert({
      where: { id: p.id },
      update: { name: p.name, price: p.price, category: p.category },
      create: { id: p.id, name: p.name, price: p.price, category: p.category, stock: 50 },
    });
  }
  console.log(`${PRODUCTS.length} produits synchronisés`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
