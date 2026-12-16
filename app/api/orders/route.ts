import { NextResponse } from "next/server";
import { db } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { instrument, metrics } from "@/lib/server/metrics";
import { OrderError, orderReference, priceOrder } from "@/lib/pricing";
import { firstError, orderSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Commandes de l'utilisateur connecté. */
export const GET = instrument("/api/orders", async () => {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });
  const orders = await db.order.findMany({
    where: { userId: user.id },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json({ orders });
});

/** Crée une commande : prix recalculés côté serveur, stock décrémenté dans une transaction. */
export const POST = instrument("/api/orders", async (req: Request) => {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Connexion requise" }, { status: 401 });

  const parsed = orderSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: firstError(parsed.error) }, { status: 400 });
  const input = parsed.data;

  try {
    const order = await db.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: input.items.map((i) => i.id) } } });
      const priced = priceOrder(input.items, new Map(products.map((p) => [p.id, p])));

      for (const l of priced.lines) {
        const { count } = await tx.product.updateMany({
          where: { id: l.productId, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        });
        if (count === 0) throw new OrderError(`Stock insuffisant pour ${l.name}`);
      }

      return tx.order.create({
        data: {
          reference: orderReference(),
          userId: user.id,
          firstName: input.firstName,
          lastName: input.lastName,
          phone: input.phone,
          address: input.address,
          city: input.city,
          postalCode: input.postalCode || null,
          subtotal: priced.subtotal,
          shipping: priced.shipping,
          total: priced.total,
          items: { create: priced.lines },
        },
        include: { items: true },
      });
    });

    metrics.ordersCreated.inc();
    metrics.orderRevenue.inc(order.total);
    return NextResponse.json({ order }, { status: 201 });
  } catch (e) {
    if (e instanceof OrderError) return NextResponse.json({ error: e.message }, { status: 409 });
    throw e;
  }
});
