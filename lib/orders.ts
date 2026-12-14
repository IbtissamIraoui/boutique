// Commandes : validation et enregistrement. Code serveur uniquement (utilise le disque).
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { type OrderStatus } from "@/lib/order-status";
import { getProduct, MAX_QTY, shippingFor } from "@/lib/products";

export { isOrderStatus, ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";

const MAX_LINES = 50;

export type OrderLine = {
  id: string;
  name: string;
  size: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
};

export type Customer = {
  prenom: string;
  nom: string;
  tel: string;
  email: string;
  adresse: string;
  ville: string;
  cp: string;
};

export type Order = {
  reference: string;
  createdAt: string;
  status: OrderStatus;
  updatedAt?: string;
  payment: "livraison";
  customer: Customer;
  lines: OrderLine[];
  subtotal: number;
  shipping: number;
  total: number;
};

export type ValidationResult =
  | { ok: true; customer: Customer; lines: OrderLine[] }
  | { ok: false; errors: Record<string, string> };

/** Numéro marocain : 06/07/05 + 8 chiffres, ou +212 / 00212 suivi de 5, 6 ou 7. Renvoie la forme 0XXXXXXXXX. */
export function normalizePhone(raw: string): string | null {
  const s = raw.replace(/[\s.\-()]/g, "");
  const m = s.match(/^(?:\+212|00212|0)([5-7]\d{8})$/);
  return m ? `0${m[1]}` : null;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/**
 * Vérifie tout ce qui vient du navigateur. Les prix sont relus dans le catalogue :
 * ceux envoyés par le client sont ignorés.
 */
export function validateOrder(body: unknown): ValidationResult {
  const errors: Record<string, string> = {};
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const c = (b.customer && typeof b.customer === "object" ? b.customer : {}) as Record<string, unknown>;

  const customer: Customer = {
    prenom: text(c.prenom, 60),
    nom: text(c.nom, 60),
    tel: text(c.tel, 30),
    email: text(c.email, 120),
    adresse: text(c.adresse, 200),
    ville: text(c.ville, 80),
    cp: text(c.cp, 10),
  };

  if (!customer.prenom) errors.prenom = "Indiquez votre prénom.";
  if (!customer.nom) errors.nom = "Indiquez votre nom.";
  if (!customer.adresse) errors.adresse = "Indiquez votre adresse.";
  if (!customer.ville) errors.ville = "Indiquez votre ville.";
  const tel = normalizePhone(customer.tel);
  if (!tel) errors.tel = "Numéro marocain invalide (ex. 06 12 34 56 78).";
  else customer.tel = tel;
  if (customer.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) errors.email = "Adresse e-mail invalide.";
  if (customer.cp && !/^\d{5}$/.test(customer.cp)) errors.cp = "Le code postal a 5 chiffres.";

  const lines: OrderLine[] = [];
  const rawLines = Array.isArray(b.lines) ? b.lines.slice(0, MAX_LINES) : [];
  for (const item of rawLines) {
    if (!item || typeof item !== "object") continue;
    const { id, size, qty } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof size !== "string" || typeof qty !== "number") continue;
    const product = getProduct(id);
    if (!product || !product.sizes.includes(size) || !Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
      errors.lines = "Un article du panier n'est plus disponible. Vérifiez votre panier.";
      continue;
    }
    lines.push({ id, name: product.name, size, qty, unitPrice: product.price, lineTotal: product.price * qty });
  }
  if (lines.length === 0) errors.lines ??= "Votre panier est vide.";

  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, customer, lines };
}

// --- Stockage -------------------------------------------------------------
// Fichier JSON local, suffisant pour démarrer sur un serveur classique.
// Sur un hébergement sans disque persistant (Vercel…), remplacez readOrders
// et saveOrders par une base de données : le reste du code ne change pas.

const DATA_DIR = path.join(process.cwd(), "data");
const FILE = path.join(DATA_DIR, "commandes.json");
let queue: Promise<unknown> = Promise.resolve();

export async function readOrders(): Promise<Order[]> {
  try {
    return JSON.parse(await readFile(FILE, "utf-8")) as Order[];
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw e;
  }
}

async function saveOrders(orders: Order[]) {
  await mkdir(DATA_DIR, { recursive: true });
  // Écriture dans un fichier temporaire puis renommage : le fichier n'est jamais à moitié écrit.
  const tmp = `${FILE}.tmp`;
  await writeFile(tmp, JSON.stringify(orders, null, 2), "utf-8");
  await rename(tmp, FILE);
}

/** Les écritures passent une par une pour que deux modifications simultanées ne s'écrasent pas. */
function serialized<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

function newReference(now: Date) {
  const day = now.toISOString().slice(0, 10).replace(/-/g, "");
  return `CMD-${day}-${randomBytes(3).toString("hex").toUpperCase()}`;
}

export async function createOrder(customer: Customer, lines: OrderLine[]): Promise<Order> {
  const now = new Date();
  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const shipping = shippingFor(subtotal);
  const order: Order = {
    reference: newReference(now),
    createdAt: now.toISOString(),
    status: "nouvelle",
    payment: "livraison",
    customer,
    lines,
    subtotal,
    shipping,
    total: subtotal + shipping,
  };
  await serialized(async () => saveOrders([...(await readOrders()), order]));
  return order;
}

/** Change le statut d'une commande. Renvoie null si la référence est inconnue. */
export function updateOrderStatus(reference: string, status: OrderStatus): Promise<Order | null> {
  return serialized(async () => {
    const orders = await readOrders();
    const order = orders.find((o) => o.reference === reference);
    if (!order) return null;
    order.status = status;
    order.updatedAt = new Date().toISOString();
    await saveOrders(orders);
    return order;
  });
}
