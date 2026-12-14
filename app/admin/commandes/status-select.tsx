"use client";

import { useRouter } from "next/navigation";
import * as React from "react";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/order-status";

export function StatusSelect({ reference, status }: { reference: string; status: OrderStatus }) {
  const router = useRouter();
  const [value, setValue] = React.useState(status);
  const [state, setState] = React.useState<"idle" | "saving" | "error">("idle");

  const onChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const next = e.target.value as OrderStatus;
    const previous = value;
    setValue(next);
    setState("saving");
    try {
      // URL absolue sans identifiants : un fetch relatif échoue si la page a été ouverte via http://user:mdp@…
      const res = await fetch(new URL("/api/admin/commandes", window.location.origin), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference, status: next }),
      });
      if (!res.ok) throw new Error();
      setState("idle");
      router.refresh();
    } catch {
      setValue(previous);
      setState("error");
    }
  };

  return (
    <div className="flex items-center gap-2">
      <select
        aria-label={`Statut de la commande ${reference}`}
        value={value}
        onChange={onChange}
        disabled={state === "saving"}
        className="rounded-lg border border-border bg-card px-2 py-1.5 text-sm"
      >
        {Object.entries(ORDER_STATUSES).map(([k, label]) => (
          <option key={k} value={k}>{label}</option>
        ))}
      </select>
      {state === "error" && <span role="alert" className="text-xs text-red-600">Échec, réessayez</span>}
    </div>
  );
}
