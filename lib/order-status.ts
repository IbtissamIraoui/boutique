// Statuts de commande : partagés entre le serveur et l'interface admin (aucun accès disque ici).
export const ORDER_STATUSES = {
  nouvelle: "Nouvelle",
  confirmee: "Confirmée",
  expediee: "Expédiée",
  livree: "Livrée",
  annulee: "Annulée",
} as const;

export type OrderStatus = keyof typeof ORDER_STATUSES;

export const isOrderStatus = (v: unknown): v is OrderStatus =>
  typeof v === "string" && Object.hasOwn(ORDER_STATUSES, v);
