"use client";

import { useRouter } from "next/navigation";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/");
        router.refresh();
      }}
      className="rounded-full border border-border px-5 py-2.5 text-sm font-medium transition hover:bg-foreground hover:text-background"
    >
      Se déconnecter
    </button>
  );
}
