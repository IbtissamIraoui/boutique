import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { checkAdmin } from "@/lib/admin-auth";
import { isOrderStatus, ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";
import { readOrders } from "@/lib/orders";
import { formatPrice } from "@/lib/products";
import { StatusSelect } from "./status-select";

export const metadata: Metadata = {
  title: "Commandes — Admin Maison Atlas",
  robots: { index: false, follow: false },
};

const dateFmt = new Intl.DateTimeFormat("fr-MA", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Casablanca" });

const BADGE: Record<OrderStatus, string> = {
  nouvelle: "bg-amber-100 text-amber-900",
  confirmee: "bg-sky-100 text-sky-900",
  expediee: "bg-violet-100 text-violet-900",
  livree: "bg-emerald-100 text-emerald-900",
  annulee: "bg-stone-200 text-stone-600",
};

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  // proxy.ts protège déjà /admin ; on revérifie ici au cas où sa configuration changerait.
  if (checkAdmin((await headers()).get("authorization")) !== "ok") {
    return <p className="mx-auto max-w-xl px-6 py-24 text-center text-sm text-muted">Accès réservé.</p>;
  }

  const { statut } = await searchParams;
  const filter = isOrderStatus(statut) ? statut : null;
  const all = (await readOrders()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const orders = filter ? all.filter((o) => o.status === filter) : all;

  const count = (s: OrderStatus) => all.filter((o) => o.status === s).length;
  const active = all.filter((o) => o.status !== "annulee");
  const revenue = active.reduce((s, o) => s + o.total, 0);

  const tab = (href: string, label: string, n: number, on: boolean) => (
    <Link
      key={href}
      href={href}
      aria-current={on ? "page" : undefined}
      className={`rounded-full border px-4 py-1.5 text-sm transition ${on ? "border-foreground bg-foreground text-background" : "border-border bg-card text-muted hover:text-foreground"}`}
    >
      {label} <span className="opacity-60">{n}</span>
    </Link>
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted">Espace admin</p>
          <h1 className="mt-1 text-3xl font-medium tracking-tight">Commandes</h1>
        </div>
        <dl className="flex gap-8 text-sm">
          <div><dt className="text-muted">À traiter</dt><dd className="text-xl font-medium">{count("nouvelle")}</dd></div>
          <div><dt className="text-muted">Commandes (hors annulées)</dt><dd className="text-xl font-medium">{active.length}</dd></div>
          <div><dt className="text-muted">Montant total</dt><dd className="text-xl font-medium">{formatPrice(revenue)}</dd></div>
        </dl>
      </div>

      <nav className="mt-8 flex flex-wrap gap-2" aria-label="Filtrer par statut">
        {tab("/admin/commandes", "Toutes", all.length, !filter)}
        {(Object.keys(ORDER_STATUSES) as OrderStatus[]).map((s) =>
          tab(`/admin/commandes?statut=${s}`, ORDER_STATUSES[s], count(s), filter === s),
        )}
      </nav>

      {orders.length === 0 ? (
        <p className="mt-16 text-center text-sm text-muted">
          {all.length === 0 ? "Aucune commande pour l'instant." : "Aucune commande avec ce statut."}
        </p>
      ) : (
        <ul className="mt-6 space-y-4">
          {orders.map((o) => {
            const intl = `212${o.customer.tel.slice(1)}`;
            return (
              <li key={o.reference} className="rounded-2xl border border-border bg-card p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-medium">{o.reference}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE[o.status]}`}>{ORDER_STATUSES[o.status]}</span>
                    </div>
                    <p className="mt-1 text-xs text-muted">{dateFmt.format(new Date(o.createdAt))}</p>
                  </div>
                  <StatusSelect reference={o.reference} status={o.status} />
                </div>

                <div className="mt-4 grid gap-6 text-sm md:grid-cols-[1fr_1.4fr]">
                  <div className="space-y-1">
                    <p className="font-medium">{o.customer.prenom} {o.customer.nom}</p>
                    <p className="flex flex-wrap gap-x-3">
                      <a href={`tel:+${intl}`} className="underline">{o.customer.tel}</a>
                      <a href={`https://wa.me/${intl}`} target="_blank" rel="noopener noreferrer" className="text-muted underline hover:text-foreground">WhatsApp</a>
                    </p>
                    {o.customer.email && <p><a href={`mailto:${o.customer.email}`} className="text-muted underline hover:text-foreground">{o.customer.email}</a></p>}
                    <p className="text-muted">{o.customer.adresse}, {o.customer.cp && `${o.customer.cp} `}{o.customer.ville}</p>
                  </div>

                  <div>
                    <ul className="space-y-1">
                      {o.lines.map((l) => (
                        <li key={`${l.id}-${l.size}`} className="flex justify-between gap-3">
                          <span>{l.name} <span className="text-muted">({l.size}) × {l.qty}</span></span>
                          <span>{formatPrice(l.lineTotal)}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-2 flex justify-between border-t border-border pt-2 text-muted">
                      <span>Livraison</span><span>{o.shipping ? formatPrice(o.shipping) : "Offerte"}</span>
                    </div>
                    <div className="flex justify-between font-medium">
                      <span>Total · paiement à la livraison</span><span>{formatPrice(o.total)}</span>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
