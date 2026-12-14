import { createOrder, validateOrder } from "@/lib/orders";

const MAX_BODY = 20_000; // octets : une commande normale en fait moins de 2 000

/** Reçoit une commande du formulaire, la vérifie puis l'enregistre. */
export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BODY) {
    return Response.json({ error: "Requête trop volumineuse." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Requête invalide." }, { status: 400 });
  }

  const result = validateOrder(body);
  if (!result.ok) {
    return Response.json({ error: "Certaines informations sont à corriger.", fields: result.errors }, { status: 422 });
  }

  try {
    const order = await createOrder(result.customer, result.lines);
    return Response.json({ reference: order.reference, total: order.total }, { status: 201 });
  } catch (e) {
    console.error("Échec de l'enregistrement de la commande", e);
    return Response.json({ error: "La commande n'a pas pu être enregistrée. Réessayez dans un instant." }, { status: 500 });
  }
}
