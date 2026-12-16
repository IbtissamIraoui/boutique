import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { db } from "@/lib/server/db";
import { currentUser } from "@/lib/server/auth";
import { formatPrice } from "@/lib/products";
import { LogoutButton } from "@/components/logout-button";

export const metadata: Metadata = { title: "Mon compte — Maison Atlas" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "En attente", cls: "bg-amber-50 text-amber-800 ring-amber-200" },
  CONFIRMED: { label: "Confirmée", cls: "bg-sky-50 text-sky-800 ring-sky-200" },
  SHIPPED: { label: "Expédiée", cls: "bg-violet-50 text-violet-800 ring-violet-200" },
  DELIVERED: { label: "Livrée", cls: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  CANCELLED: { label: "Annulée", cls: "bg-stone-100 text-stone-600 ring-stone-200" },
};

const dateFmt = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });

export default async function AccountPage() {
  const user = await currentUser();
  if (!user) redirect("/connexion?next=/compte");

  const orders = await db.order.findMany({
    where: { userId: user.id },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto max-w-5xl px-6 py-14">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-8">
        <div>
          <p className="text-xs uppercase tracking-[0.25em] text-muted">Mon compte</p>
          <h1 className="mt-2 font-serif text-4xl tracking-tight">Bonjour, {user.name.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-muted">{user.email}</p>
        </div>
        <LogoutButton />
      </div>

      <h2 className="mt-10 text-lg font-medium">Mes commandes</h2>
      {orders.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
          <p className="text-sm text-muted">Vous n’avez pas encore passé de commande.</p>
          <Link href="/catalogue" className="mt-5 inline-block rounded-full bg-foreground px-6 py-3 text-sm font-medium text-background">
            Découvrir la collection
          </Link>
        </div>
      ) : (
        <ul className="mt-4 space-y-4">
          {orders.map((o) => {
            const s = STATUS[o.status];
            return (
              <li key={o.id} className="rounded-2xl border border-border bg-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{o.reference}</p>
                    <p className="text-xs text-muted">{dateFmt.format(o.createdAt)} · livraison à {o.city}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ring-1 ${s.cls}`}>{s.label}</span>
                </div>
                <ul className="mt-4 space-y-1.5 text-sm">
                  {o.items.map((it) => (
                    <li key={it.id} className="flex justify-between gap-4">
                      <span>
                        {it.name} <span className="text-muted">· {it.size} × {it.quantity}</span>
                      </span>
                      <span className="tabular-nums">{formatPrice(it.unitPrice * it.quantity)}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex justify-between border-t border-border pt-3 text-sm font-medium">
                  <span>Total {o.shipping === 0 ? "(livraison offerte)" : `(dont livraison ${formatPrice(o.shipping)})`}</span>
                  <span className="tabular-nums">{formatPrice(o.total)}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
