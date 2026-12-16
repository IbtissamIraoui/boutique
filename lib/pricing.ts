/** Règles de prix partagées par le panier (navigateur) et l'API commandes (serveur). */
export const FREE_SHIPPING_FROM = 800; // MAD
export const SHIPPING_FEE = 40; // MAD

export const shippingFor = (subtotal: number) => (subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE);

export type PricedLine = { productId: string; name: string; size: string; quantity: number; unitPrice: number };

export class OrderError extends Error {}

/**
 * Calcule une commande à partir des prix du catalogue côté serveur :
 * le prix envoyé par le navigateur n'est jamais utilisé.
 */
export function priceOrder(
  items: { id: string; size: string; qty: number }[],
  catalog: Map<string, { name: string; price: number; active: boolean; stock: number }>,
) {
  const merged = new Map<string, { id: string; size: string; qty: number }>();
  for (const it of items) {
    const key = `${it.id}|${it.size}`;
    const prev = merged.get(key);
    merged.set(key, prev ? { ...prev, qty: prev.qty + it.qty } : { ...it });
  }

  const lines: PricedLine[] = [];
  for (const it of merged.values()) {
    const p = catalog.get(it.id);
    if (!p || !p.active) throw new OrderError(`Article indisponible : ${it.id}`);
    if (p.stock < it.qty) throw new OrderError(`Stock insuffisant pour ${p.name}`);
    lines.push({ productId: it.id, name: p.name, size: it.size, quantity: it.qty, unitPrice: p.price });
  }

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0);
  const shipping = shippingFor(subtotal);
  return { lines, subtotal, shipping, total: subtotal + shipping };
}

/** Référence lisible : CMD-AAAAMMJJ-XXXX. */
export function orderReference(date = new Date(), rand = Math.random) {
  const d = date.toISOString().slice(0, 10).replace(/-/g, "");
  const s = Math.floor(rand() * 36 ** 4).toString(36).toUpperCase().padStart(4, "0");
  return `CMD-${d}-${s}`;
}
