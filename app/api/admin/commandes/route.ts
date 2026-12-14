import { adminDenied, checkAdmin } from "@/lib/admin-auth";
import { isOrderStatus, updateOrderStatus } from "@/lib/orders";

/** Change le statut d'une commande. Réservé à l'admin (vérifié aussi par proxy.ts). */
export async function PATCH(request: Request) {
  const access = checkAdmin(request.headers.get("authorization"));
  if (access !== "ok") return adminDenied(access);

  const body = (await request.json().catch(() => null)) as { reference?: unknown; status?: unknown } | null;
  if (typeof body?.reference !== "string" || !isOrderStatus(body.status)) {
    return Response.json({ error: "Référence ou statut invalide." }, { status: 400 });
  }

  const order = await updateOrderStatus(body.reference, body.status);
  if (!order) return Response.json({ error: "Commande introuvable." }, { status: 404 });
  return Response.json({ reference: order.reference, status: order.status });
}
