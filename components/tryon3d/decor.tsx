/**
 * Décor de la cabine : mur en tadelakt vert, niche claire en arc outrepassé bordée de zellige,
 * rideau et sol en terre cuite. Tout est dessiné (SVG / CSS), aucun fichier à charger.
 * `--sol` (hauteur du sol, en px) est posé par la cabine pour s'accorder à la barre d'achat.
 */
const ARCH = "M104 900 V424 A230 230 0 1 1 496 424 V900";

export function Decor() {
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden bg-[#2f473d]">
      {/* Tadelakt : la chaux ferrée au galet garde de larges nuances. */}
      <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_30%,#4d6b5c_0%,transparent_70%),radial-gradient(30%_40%_at_14%_70%,#38544880_0%,transparent_100%),radial-gradient(26%_36%_at_84%_18%,#3f5c4f99_0%,transparent_100%),linear-gradient(180deg,#334d42,#273c33)]" />

      {/* Sol en terre cuite, en perspective */}
      <div className="absolute inset-x-0 bottom-0 overflow-hidden bg-[#a96a4b] [perspective:420px]" style={{ height: "var(--sol)" }}>
        <div className="absolute inset-x-[-60%] top-0 h-[260%] origin-top bg-[linear-gradient(#7d482f55_2px,transparent_2px),linear-gradient(90deg,#7d482f55_2px,transparent_2px)] bg-[size:92px_46px] [transform:rotateX(58deg)]" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,#2a1a1280,transparent_35%),radial-gradient(40%_90%_at_50%_10%,#f0c79a55,transparent)]" />
      </div>

      {/* Niche : posée sur le sol, elle prend toute la hauteur disponible */}
      <svg viewBox="0 54 600 846" preserveAspectRatio="xMidYMax meet" className="absolute inset-x-0 top-14 mx-auto w-full" style={{ height: "calc(100% - var(--sol) - 3.4rem)" }}>
        <defs>
          <radialGradient id="cabine-lumiere" cx="0.5" cy="0.32" r="0.75">
            <stop offset="0" stopColor="#fbf5ea" />
            <stop offset="0.55" stopColor="#efe4d2" />
            <stop offset="1" stopColor="#d6c4aa" />
          </radialGradient>
          <linearGradient id="cabine-creux" x1="0" x2="1">
            <stop offset="0" stopColor="#5b4630" stopOpacity="0.42" />
            <stop offset="0.16" stopColor="#5b4630" stopOpacity="0" />
            <stop offset="0.9" stopColor="#5b4630" stopOpacity="0" />
            <stop offset="1" stopColor="#5b4630" stopOpacity="0.2" />
          </linearGradient>
          {/* Zellige : khatam (étoile à huit branches) */}
          <pattern id="cabine-zellige" width="30" height="30" patternUnits="userSpaceOnUse">
            <rect width="30" height="30" fill="#e9dcc4" />
            <g fill="#a8573b"><rect x="8" y="8" width="14" height="14" /><rect x="8" y="8" width="14" height="14" transform="rotate(45 15 15)" /></g>
            <circle cx="15" cy="15" r="3.4" fill="#d9b266" />
            <path d="M0 0h6L0 6zM30 0h-6l6 6zM0 30h6L0 24zM30 30h-6l6-6z" fill="#2f473d" />
          </pattern>
        </defs>
        <path d={ARCH} fill="url(#cabine-lumiere)" />
        <path d={ARCH} fill="url(#cabine-creux)" />
        <path d={ARCH} fill="none" stroke="#1f3029" strokeWidth="32" />
        <path d={ARCH} fill="none" stroke="url(#cabine-zellige)" strokeWidth="26" />
      </svg>

      {/* Rideau de la cabine */}
      <div className="absolute left-0 top-0 hidden w-[7%] bg-[repeating-linear-gradient(90deg,#7e3a25_0,#b0613f_14px,#a05235_22px,#74331f_34px,#8d4329_38px)] shadow-[10px_0_36px_#0c1612aa] lg:block" style={{ bottom: "calc(var(--sol) - 1.6rem)" }}>
        <div className="absolute inset-x-0 top-0 h-24 bg-[linear-gradient(180deg,#2a120a99,transparent)]" />
      </div>
    </div>
  );
}
