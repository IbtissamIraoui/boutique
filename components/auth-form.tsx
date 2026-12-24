"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { Niche } from "@/components/ui/niche";

type Mode = "login" | "register";

const field = "champ";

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
        <label className="block text-[15px]">
          Nom complet
          <input name="name" required minLength={2} autoComplete="name" className={field} />
        </label>
      )}
      <label className="block text-[15px]">
        E-mail
        <input name="email" type="email" required autoComplete="email" className={field} />
      </label>
      <label className="block text-[15px]">
        Mot de passe
        <input
          name="password"
          type="password"
          required
          minLength={isLogin ? 1 : 8}
          autoComplete={isLogin ? "current-password" : "new-password"}
          className={field}
        />
        {!isLogin && <span className="mt-1.5 block text-sm text-muted">8 caractères minimum, avec au moins une lettre et un chiffre.</span>}
      </label>

      {error && (
        <p role="alert" className="erreur">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="btn-achat w-full"
      >
        {pending ? "Un instant…" : isLogin ? "Se connecter" : "Créer mon compte"}
      </button>

      <p className="pt-2 text-center text-[15px] text-muted">
        {isLogin ? "Pas encore de compte ? " : "Déjà client ? "}
        <Link href={other} className="text-terre-fonce underline underline-offset-4">
          {isLogin ? "Créer un compte" : "Se connecter"}
        </Link>
      </p>
    </form>
  );
}

/** Mise en page commune : la cabine à gauche, le formulaire à droite. */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div className="grid lg:min-h-[calc(100svh-8.5rem)] lg:grid-cols-2">
      <div className="mur hidden items-end justify-center px-10 pt-12 lg:flex">
        <Niche border className="w-[min(22rem,40vh)] !aspect-[23/40]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/cabine-homme.webp" alt="" className="absolute inset-x-0 bottom-0 h-[86%] w-full object-contain object-bottom" />
        </Niche>
      </div>
      <div className="mx-auto flex w-full max-w-md flex-col justify-center px-6 py-16">
        <h1 className="titre">{title}</h1>
        <p className="mb-9 mt-4 text-lg leading-relaxed text-muted">{subtitle}</p>
        {children}
      </div>
    </div>
  );
}
