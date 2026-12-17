import { z } from "zod";
import { getProduct } from "@/lib/products";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nom trop court").max(80),
  email: z.string().trim().toLowerCase().email("E-mail invalide"),
  password: z
    .string()
    .min(8, "8 caractères minimum")
    .max(128)
    .regex(/[A-Za-z]/, "Au moins une lettre")
    .regex(/\d/, "Au moins un chiffre"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("E-mail invalide"),
  password: z.string().min(1, "Mot de passe requis"),
});

export const orderSchema = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: z.string().trim().min(1).max(60),
  phone: z.string().trim().regex(/^[+\d][\d\s.-]{7,18}$/, "Téléphone invalide"),
  address: z.string().trim().min(5).max(200),
  city: z.string().trim().min(2).max(80),
  postalCode: z.string().trim().max(10).optional().or(z.literal("")),
  items: z
    .array(
      z.object({
        id: z.string().min(1),
        size: z.string().trim().min(1).max(10),
        qty: z.number().int().min(1).max(20),
      }).refine((it) => getProduct(it.id)?.sizes.includes(it.size) ?? false, "Taille indisponible pour cet article"),
    )
    .min(1, "Panier vide")
    .max(50),
});

export type OrderInput = z.infer<typeof orderSchema>;

/** Premier message d'erreur lisible, pour l'afficher dans le formulaire. */
export const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Données invalides";
