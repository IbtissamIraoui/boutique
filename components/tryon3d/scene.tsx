"use client";

import * as React from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, useProgress } from "@react-three/drei";
import type { GarmentType } from "@/lib/tryon3d/body-config";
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
  /** Couleurs du pantalon, des chaussures et de la casquette de la tenue (absents : tenue d'origine). */
  pants?: string;
  shoes?: string;
  cap?: string;
  framing?: Framing;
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
      <span className="rounded-full bg-white/60 px-4 py-2 text-xs text-stone-700 backdrop-blur">
        Préparation de la cabine… {Math.round(progress)} %
      </span>
    </div>
  );
}

/** Cadrage : toute la personne, ou plus près de la tête (casquette) ou des pieds (chaussures). */
export type Framing = "full" | "head" | "feet";
const FRAMES: Record<Framing, { y: number; h: number; w: number }> = {
  // de sous les pieds (barre d'achat) jusqu'au-dessus de la tête, bras compris
  full: { y: 0.78, h: 2.45, w: 0.95 },
  head: { y: 1.6, h: 0.85, w: 0.6 },
  feet: { y: 0.12, h: 0.85, w: 0.7 },
};

/**
 * Cadre la zone voulue quel que soit le format de l'écran : on recule la caméra
 * jusqu'à ce que la hauteur et la largeur utiles tiennent dans l'image, avec une transition douce.
 */
function FitCamera({ framing, reduced }: { framing: Framing; reduced: boolean }) {
  const { camera, size } = useThree();
  const goal = React.useMemo(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const f = FRAMES[framing];
    const vfov = THREE.MathUtils.degToRad(cam.fov);
    const aspect = size.width / Math.max(1, size.height);
    const dH = f.h / 2 / Math.tan(vfov / 2);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dW = f.w / 2 / Math.tan(hfov / 2);
    return { y: f.y, dist: Math.max(dH, dW) };
  }, [camera, size.width, size.height, framing]);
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

let preloaded = false;

export default function TryOnScene({ gender, garment, color, image, kind, pants, shoes, cap, framing = "full", yaw, autoRotate, reduced, onInteract, onError }: TryOnSceneProps) {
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
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.05;
          gl.domElement.addEventListener("webglcontextlost", () => onError?.(), { once: true });
        }}
      >
        {/* Lumière chaude de boutique, générée sur place (aucun fichier HDR téléchargé). */}
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={1.5} color="#fff1dc" position={[0, 4, 3]} scale={[8, 3, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#ffd8b0" position={[-5, 1.5, 1]} rotation={[0, Math.PI / 2, 0]} scale={[4, 3, 1]} />
          <Lightformer form="rect" intensity={0.55} color="#fff6ea" position={[5, 1.5, -1]} rotation={[0, -Math.PI / 2, 0]} scale={[4, 3, 1]} />
          <Lightformer form="rect" intensity={0.5} color="#e9d3b4" position={[0, 1, -5]} scale={[6, 2, 1]} />
        </Environment>
        <directionalLight position={[2.4, 4.4, 3.2]} intensity={1.35} color="#fff0db" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0003} shadow-normalBias={0.03}>
          <orthographicCamera attach="shadow-camera" args={[-1.1, 1.1, 2.1, -0.2, 0.5, 12]} />
        </directionalLight>
        <directionalLight position={[-3, 2, -2]} intensity={0.5} color="#ffc89a" />
        <React.Suspense fallback={null}>
          <Turntable yaw={yaw} autoRotate={autoRotate} reduced={reduced}>
            <Avatar gender={gender} garment={garment} color={color} image={image} kind={kind} pants={pants} shoes={shoes} cap={cap} />
          </Turntable>
        </React.Suspense>
        <FitCamera framing={framing} reduced={reduced} />
        <ContactShadows position={[0, 0.001, 0]} opacity={0.5} scale={3} blur={2.2} far={1.6} resolution={512} color="#4a3524" />
      </Canvas>
    </div>
  );
}
