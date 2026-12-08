"use client";

import * as React from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type { GarmentType } from "@/lib/tryon3d/body-config";
import { avatarUrl, FABRIC, topUrl, type Gender } from "@/lib/tryon3d/avatar-assets";

/** Pièces qui ont besoin d'une découpe nette (mèches, cils, sourcils) plutôt que de transparence. */
const CUTOUT = /short0|ponytail|bob0|long0|braid|afro|eyebrow|eyelash/i;

/** La personne : corps, visage, cheveux, bas et chaussures. */
export function Person({ gender }: { gender: Gender }) {
  const { scene } = useGLTF(avatarUrl(gender));
  React.useMemo(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats as THREE.MeshStandardMaterial[]) {
        if (CUTOUT.test(mat.name)) {
          mat.transparent = false;
          mat.alphaTest = 0.55;
          mat.side = THREE.DoubleSide;
        }
        if (/body/i.test(mat.name)) mat.roughness = 0.62;
      }
    });
  }, [scene]);
  return <primitive object={scene} />;
}

type TopLayer = { key: string; garment: GarmentType; color: string };

/** Un haut recoloré avec la couleur du produit ; seul le relief du tissu (normal map) est conservé. */
function Top({ gender, layer, plane, onBounds }: {
  gender: Gender;
  layer: TopLayer;
  plane: THREE.Plane | null;
  onBounds?: (min: number, max: number) => void;
}) {
  const { scene } = useGLTF(topUrl(gender, layer.garment));
  const object = React.useMemo(() => {
    const clone = scene.clone(true);
    const fabric = FABRIC[layer.garment];
    clone.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      m.material = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(layer.color),
        roughness: fabric.roughness,
        metalness: 0,
        sheen: fabric.sheen,
        sheenRoughness: 0.8,
        sheenColor: new THREE.Color(layer.color).lerp(new THREE.Color("#ffffff"), 0.35),
        normalMap: src.normalMap ?? null,
        normalScale: new THREE.Vector2(1.15, 1.15),
        side: THREE.DoubleSide,
      });
      m.castShadow = true;
      m.receiveShadow = true;
    });
    return clone;
  }, [scene, layer.garment, layer.color]);

  React.useEffect(() => {
    object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const mat = m.material as THREE.MeshPhysicalMaterial;
      mat.clippingPlanes = plane ? [plane] : [];
      mat.needsUpdate = true;
    });
  }, [object, plane]);

  React.useEffect(() => {
    if (!onBounds) return;
    const box = new THREE.Box3().setFromObject(object);
    onBounds(box.min.y, box.max.y);
  }, [object, onBounds]);

  React.useEffect(() => () => {
    object.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) (m.material as THREE.Material).dispose();
    });
  }, [object]);

  return <primitive object={object} />;
}

const SCAN_SECONDS = 1.05;

/**
 * Change de haut avec un balayage lumineux de haut en bas : le nouveau vêtement apparaît
 * au-dessus de la ligne de lumière, l'ancien reste visible en dessous.
 */
export function Outfit({ gender, garment, color, productKey, reduced }: {
  gender: Gender;
  garment: GarmentType;
  color: string;
  productKey: string;
  reduced: boolean;
}) {
  const next: TopLayer = React.useMemo(() => ({ key: `${gender}-${productKey}`, garment, color }), [gender, productKey, garment, color]);
  const [layers, setLayers] = React.useState<{ current: TopLayer; previous: TopLayer | null }>({ current: next, previous: null });
  const progress = React.useRef(1);
  const bounds = React.useRef({ min: 0.75, max: 1.62 });
  const ring = React.useRef<THREE.Group>(null);
  const showPlane = React.useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hidePlane = React.useMemo(() => new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), []);

  React.useEffect(() => {
    setLayers((old) => {
      if (old.current.key === next.key) return old;
      // Changement de personne : pas de balayage, le corps change aussi.
      const sameBody = old.current.key.split("-")[0] === next.key.split("-")[0];
      progress.current = reduced || !sameBody ? 1 : 0;
      return { current: next, previous: reduced || !sameBody ? null : old.current };
    });
  }, [next, reduced]);

  const onBounds = React.useCallback((min: number, max: number) => {
    bounds.current = { min: min - 0.02, max: max + 0.02 };
  }, []);

  useFrame((_, dt) => {
    const scanning = progress.current < 1;
    if (scanning) progress.current = Math.min(1, progress.current + dt / SCAN_SECONDS);
    const t = progress.current;
    const e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
    const y = THREE.MathUtils.lerp(bounds.current.max, bounds.current.min, e);
    showPlane.constant = -y;
    hidePlane.constant = y;
    if (ring.current) {
      ring.current.visible = t < 1;
      ring.current.position.y = y;
      const fade = Math.sin(Math.PI * t);
      ring.current.children.forEach((c, i) => {
        ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (i === 0 ? 0.95 : 0.22) * fade;
      });
    }
    if (t >= 1 && layers.previous) setLayers((old) => ({ ...old, previous: null }));
  });

  const scanning = layers.previous !== null;
  return (
    <group>
      <Top key={layers.current.key} gender={gender} layer={layers.current} plane={scanning ? showPlane : null} onBounds={onBounds} />
      {layers.previous && <Top key={`prev-${layers.previous.key}`} gender={gender} layer={layers.previous} plane={hidePlane} />}
      <group ref={ring} visible={false}>
        <mesh>
          <cylinderGeometry args={[0.3, 0.3, 0.006, 64, 1, true]} />
          <meshBasicMaterial color="#fff4dc" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.34, 0.34, 0.07, 64, 1, true]} />
          <meshBasicMaterial color="#ffd9a0" transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
