/** Forme de l'arc, partagée par toutes les niches (repère 0–1). À placer une seule fois dans la page. */
export function ArcheDefs() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <clipPath id="arche" clipPathUnits="objectBoundingBox">
        <path d="M0.0739 1 V0.5645 A0.5 0.371 0 1 1 0.9261 0.5645 V1 Z" />
      </clipPath>
    </svg>
  );
}

/** Niche en arc outrepassé, comme dans la cabine. `border` : bordure de zellige. */
export function Niche({ children, border, className = "", inside = "" }: { children: React.ReactNode; border?: boolean; className?: string; inside?: string }) {
  const light = "bg-[radial-gradient(75%_60%_at_50%_30%,#fbf5ea,#efe4d2_60%,#dccbb1)]";
  return (
    <div className={`arche relative ${border ? "zellige" : ""} ${className}`}>
      <div className={`arche absolute overflow-hidden ${light} ${border ? "inset-x-[4.5%] bottom-0 top-[3.4%] !aspect-auto" : "inset-0 !aspect-auto"} ${inside}`}>{children}</div>
    </div>
  );
}
