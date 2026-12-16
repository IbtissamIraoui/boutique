"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";

type Mode = "login" | "register";

const field =
  "mt-1.5 w-full rounded-xl border border-border bg-white px-4 py-3 text-sm outline-none transition focus:border-foreground focus:ring-4 focus:ring-foreground/5";

/** Ne garde que les chemins internes (évite une redirection ouverte vers un autre site). */
const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : "/compte");

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [error, setError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Une erreur est survenue");
        return;
      }
      router.replace(next);
      router.refresh();
    } catch {
      setError("Serveur injoignable, réessayez.");
    } finally {
      setPending(false);
    }
  };

  const isLogin = mode === "login";
  const other = `${isLogin ? "/inscription" : "/connexion"}${next !== "/compte" ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate={false}>
      {!isLogin && (
        <label className="block text-sm font-medium">
          Nom complet
          <input name="name" required minLength={2} autoComplete="name" className={field} />
        </label>
      )}
      <label className="block text-sm font-medium">
        E-mail
        <input name="email" type="email" required autoComplete="email" className={field} />
      </label>
      <label className="block text-sm font-medium">
        Mot de passe
        <input
          name="password"
          type="password"
          required
          minLength={isLogin ? 1 : 8}
          autoComplete={isLogin ? "current-password" : "new-password"}
          className={field}
        />
        {!isLogin && <span className="mt-1.5 block text-xs font-normal text-muted">8 caractères minimum, avec au moins une lettre et un chiffre.</span>}
      </label>

      {error && (
        <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-foreground py-3.5 text-sm font-medium text-background transition hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Un instant…" : isLogin ? "Se connecter" : "Créer mon compte"}
      </button>

      <p className="text-center text-sm text-muted">
        {isLogin ? "Pas encore de compte ? " : "Déjà client ? "}
        <Link href={other} className="font-medium text-foreground underline underline-offset-4">
          {isLogin ? "Créer un compte" : "Se connecter"}
        </Link>
      </p>
    </form>
  );
}

/** Mise en page commune : photo d'ambiance à gauche, formulaire à droite. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid min-h-[calc(100vh-4rem)] max-w-6xl items-center gap-12 px-6 py-12 lg:grid-cols-2">
      <div className="relative hidden h-[560px] overflow-hidden rounded-[2rem] bg-[#e9dcc7] lg:block">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,#f7ecdc,transparent_60%),radial-gradient(ellipse_at_80%_90%,#d4b892,transparent_55%)]" />
        <p className="absolute left-10 top-10 text-xs uppercase tracking-[0.3em] text-stone-600">Maison Atlas</p>
        <p className="absolute bottom-10 left-10 right-10 font-serif text-4xl leading-tight text-stone-800">
          Des essentiels bien coupés, à essayer avant d'acheter.
        </p>
      </div>
      <div className="mx-auto w-full max-w-sm">
        <h1 className="font-serif text-4xl tracking-tight">{title}</h1>
        <p className="mb-8 mt-2 text-sm text-muted">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}
