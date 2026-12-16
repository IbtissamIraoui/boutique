import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm, AuthShell } from "@/components/auth-form";

export const metadata: Metadata = { title: "Connexion — Maison Atlas" };

export default function LoginPage() {
  return (
    <AuthShell title="Bon retour" subtitle="Connectez-vous pour suivre vos commandes et finaliser vos achats.">
      <Suspense>
        <AuthForm mode="login" />
      </Suspense>
    </AuthShell>
  );
}
