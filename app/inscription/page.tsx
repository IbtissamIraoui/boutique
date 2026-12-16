import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm, AuthShell } from "@/components/auth-form";

export const metadata: Metadata = { title: "Créer un compte — Maison Atlas" };

export default function RegisterPage() {
  return (
    <AuthShell title="Créer un compte" subtitle="Un compte suffit pour commander, payer à la livraison et retrouver votre historique.">
      <Suspense>
        <AuthForm mode="register" />
      </Suspense>
    </AuthShell>
  );
}
