"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, useProgress } from "@react-three/drei";
import type { GarmentType } from "@/lib/tryon3d/body-config";
import type { CollarStyle } from "@/lib/tryon3d/collar";
import type { Weave } from "@/lib/tryon3d/surface";
import { GENDERS, type Gender } from "@/lib/tryon3d/avatar-assets";
import { Avatar, preloadAvatar } from "./avatar";

/** Orientation de la personne, partagée avec les boutons Face / Profil / Dos et le clavier. */
export type Yaw = { target: number; current: number };

export interface TryOnSceneProps {
  gender: Gender;
  garment: GarmentType;
  /** Identifiant du produit : un changement déclenche le balayage lumineux. */
  productKey: string;
  color: string;
  /** Photo de face du produit (logo, détails). */
  image?: string;
  kind?: "tee" | "knit" | "hoodie" | "shirt";
  /** Tissu, s'il diffère de l'habituel pour ce vêtement. */
  weave?: Weave;
  collar?: CollarStyle;
  /** Couleurs du pantalon, des chaussures et de la casquette de la tenue (absents : tenue d'origine). */
  pants?: string;
  shoes?: string;
  cap?: string;
  framing?: Framing;
  /** Place prise par l'interface en haut et en bas (px) : la personne est cadrée entre les deux. */
  insets?: { top: number; bottom: number };
  yaw: React.RefObject<Yaw>;
  autoRotate: boolean;
  reduced: boolean;
  onInteract?: () => void;
  onError?: () => void;
}

function Turntable({ yaw, autoRotate, reduced, children }: { yaw: React.RefObject<Yaw>; autoRotate: boolean; reduced: boolean; children: React.ReactNode }) {
  const group = React.useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const y = yaw.current;
    if (!y || !group.current) return;
    if (autoRotate && !reduced) y.target += dt * 0.35;
    y.current = reduced ? y.target : THREE.MathUtils.damp(y.current, y.target, 6, dt);
    group.current.rotation.y = y.current;
  });
  return <group ref={group}>{children}</group>;
}

/** Indicateur de chargement des modèles 3D (quelques Mo au premier affichage). */
function LoadingVeil() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-1/2 z-20 flex justify-center">
      <span className="rounded-full bg-[#f4ecdf] px-4 py-2 text-[13px] text-[#1f2a25]">
        Préparation de la cabine… {Math.round(progress)} %
      </span>
    </div>
  );
}

/** Cadrage : toute la personne, ou plus près de la tête (casquette) ou des pieds (chaussures). */
export type Framing = "full" | "head" | "feet";
const FRAMES: Record<Framing, { y: number; h: number; w: number }> = {
  // du bas de l'estrade jusqu'au-dessus de la tête, bras compris
  full: { y: 0.87, h: 2.08, w: 0.95 },
  head: { y: 1.6, h: 0.85, w: 0.6 },
  feet: { y: 0.12, h: 0.85, w: 0.7 },
};

/**
 * Cadre la zone voulue quel que soit le format de l'écran : on recule la caméra
 * jusqu'à ce que la hauteur et la largeur utiles tiennent dans l'image, avec une transition douce.
 */
function FitCamera({ framing, top, bottom, reduced }: { framing: Framing; top: number; bottom: number; reduced: boolean }) {
  const { camera, size } = useThree();
  const goal = React.useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const f = FRAMES[framing];
    const vfov = THREE.MathUtils.degToRad(cam.fov);
    const aspect = size.width / Math.max(1, size.height);
    // La personne doit tenir entre l'interface du haut et celle du bas : on voit donc plus large que `f.h`.
    const seen = f.h * (size.height / Math.max(120, size.height - top - bottom));
    const dH = seen / 2 / Math.tan(vfov / 2);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dW = f.w / 2 / Math.tan(hfov / 2);
    const dist = Math.max(dH, dW);
    const perPixel = (2 * dist * Math.tan(vfov / 2)) / Math.max(1, size.height);
    return { y: f.y - ((bottom - top) / 2) * perPixel, dist };
  }, [camera, size.width, size.height, framing, top, bottom]);
  const first = React.useRef(true);
  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera;
    const k = first.current || reduced ? 1 : 1 - Math.exp(-4 * dt);
    first.current = false;
    cam.position.set(0, THREE.MathUtils.lerp(cam.position.y, goal.y, k), THREE.MathUtils.lerp(cam.position.z, goal.dist, k));
    cam.lookAt(0, cam.position.y, 0);
  });
  return null;
}

/** Nom de la maison gravé sur le tour de l'estrade. */
function engraving() {
  const c = document.createElement("canvas");
  c.width = 4096;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#e9dcc6";
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.font = `600 74px ${getComputedStyle(document.body).getPropertyValue("--font-cormorant") || "Georgia"}, serif`;
  ctx.letterSpacing = "26px";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  // La face du cylindre tournée vers la caméra (+z) est au début de la texture.
  for (const x of [13, c.width + 13]) {
    ctx.fillStyle = "#fffaf0";
    ctx.fillText("MAISON ATLAS", x, 71);
    ctx.fillStyle = "#8a6430";
    ctx.fillText("MAISON ATLAS", x, 68);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}

/** Estrade ronde en chaux, cerclée de laiton, sur laquelle se tient la personne. */
function Podium() {
  const [side, setSide] = React.useState<THREE.Texture | null>(null);
  React.useEffect(() => {
    let texture: THREE.Texture | null = null, gone = false;
    document.fonts.ready.then(() => { if (!gone) setSide((texture = engraving())); });
    return () => { gone = true; texture?.dispose(); };
  }, []);
  return (
    <group>
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <cylinderGeometry args={[0.56, 0.58, 0.1, 96]} />
        <meshStandardMaterial key={side ? "grave" : "uni"} attach="material-0" map={side} color={side ? "#ffffff" : "#e9dcc6"} roughness={0.9} />
        <meshStandardMaterial attach="material-1" color="#e9dcc6" roughness={0.9} />
        <meshStandardMaterial attach="material-2" color="#e9dcc6" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.012, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.563, 0.006, 10, 96]} />
        <meshStandardMaterial color="#c79a4b" metalness={0.9} roughness={0.3} />
      </mesh>
    </group>
  );
}

let preloaded = false;

export default function TryOnScene({ gender, garment, color, image, kind, weave, collar, pants, shoes, cap, framing = "full", insets = { top: 0, bottom: 0 }, yaw, autoRotate, reduced, onInteract, onError }: TryOnSceneProps) {
  const drag = React.useRef<{ id: number; x: number } | null>(null);

  // Les autres modèles se chargent en arrière-plan pour que les changements soient instantanés.
  React.useEffect(() => {
    if (preloaded) return;
    preloaded = true;
    const t = window.setTimeout(() => GENDERS.forEach(preloadAvatar), 1500);
    return () => window.clearTimeout(t);
  }, []);

  // Glisser horizontalement fait tourner la personne.
  const onPointerDown = (e: React.PointerEvent) => {
    if (!e.isPrimary) return;
    drag.current = { id: e.pointerId, x: e.clientX };
    onInteract?.();
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId || !yaw.current) return;
    yaw.current.target += (e.clientX - d.x) * 0.01;
    d.x = e.clientX;
  };
  const end = (e: React.PointerEvent) => { if (drag.current?.id === e.pointerId) drag.current = null; };

  return (
    <div className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={end} onPointerCancel={end} onPointerLeave={end}>
      <LoadingVeil />
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0.98, 5.4], fov: 23, near: 0.1, far: 40 }}
        gl={{ antialias: true, alpha: true }}
        onCreated={({ gl }) => {
          gl.localClippingEnabled = true;
          gl.toneMapping = THREE.NeutralToneMapping; // conserve la couleur réelle des articles
          gl.toneMappingExposure = 1;
          gl.domElement.addEventListener("webglcontextlost", () => onError?.(), { once: true });
        }}
      >
        {/* Lumière de studio, générée sur place (aucun fichier HDR téléchargé) : une grande source douce
            de face, une de chaque côté, et le reflet du sol qui éclaire le dessous du menton et des bras. */}
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={1.7} color="#ffffff" position={[0, 3.5, 4]} target={[0, 1, 0]} scale={[8, 4, 1]} />
          <Lightformer form="rect" intensity={0.9} color="#fffaf4" position={[-5, 1.5, 1]} target={[0, 1, 0]} scale={[4, 4, 1]} />
          <Lightformer form="rect" intensity={0.9} color="#f6f7ff" position={[5, 1.5, 0]} target={[0, 1, 0]} scale={[4, 4, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#f3e2cb" position={[0, 1, -5]} target={[0, 1, 0]} scale={[8, 4, 1]} />
          <Lightformer form="rect" intensity={0.55} color="#ecd3b0" position={[0, -2, 1]} target={[0, 1, 0]} scale={[8, 8, 1]} />
        </Environment>
        <directionalLight position={[2.2, 3.6, 4.2]} intensity={1.25} color="#fffaf4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.03}>
          <orthographicCamera attach="shadow-camera" args={[-1.1, 1.1, 2.1, -0.2, 0.5, 12]} />
        </directionalLight>
        <directionalLight position={[-3, 2.4, -2.5]} intensity={0.7} color="#ffe3c6" />
        <React.Suspense fallback={null}>
          <Turntable yaw={yaw} autoRotate={autoRotate} reduced={reduced}>
            <Avatar gender={gender} garment={garment} color={color} image={image} kind={kind} weave={weave} collar={collar} pants={pants} shoes={shoes} cap={cap} />
          </Turntable>
        </React.Suspense>
        <Podium />
        <FitCamera framing={framing} top={insets.top} bottom={insets.bottom} reduced={reduced} />
        <ContactShadows position={[0, 0.002, 0]} opacity={0.5} scale={1.05} blur={2.2} far={1.6} resolution={512} color="#4a3524" />
      </Canvas>
    </div>
  );
}
