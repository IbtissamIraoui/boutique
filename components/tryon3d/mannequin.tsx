"use client";

import * as React from "react";
import * as THREE from "three";
import { FLOOR, type BodyLayout } from "@/lib/tryon3d/body-config";
import { armPose, lathe, limbGeometry, limbProfile, torsoGeometry, fixLatheSeam } from "@/lib/tryon3d/geometry";

/** Mannequin de vitrine sans visage, entièrement généré : buste, membres en révolution, articulations en sphères. */

const SKIN = "#e9e6df";

function useDisposable<T extends { dispose: () => void }>(make: () => T, deps: React.DependencyList) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const value = React.useMemo(make, deps);
  React.useEffect(() => () => value.dispose(), [value]);
  return value;
}

function Arm({ b, side, material }: { b: BodyLayout; side: 1 | -1; material: THREE.Material }) {
  const pose = armPose(b, side);
  const upper = useDisposable(() => limbGeometry(limbProfile(b.upperArm, b.armTop * 0.92, b.elbow, b.armTop * 0.12, false)), [b]);
  const fore = useDisposable(() => limbGeometry(limbProfile(b.forearm, b.elbow * 1.02, b.wrist, b.elbow * 0.16, false)), [b]);
  const hand = useDisposable(() => new THREE.CapsuleGeometry(b.wrist * 1.12, b.wrist * 2.6, 6, 16), [b]);
  return (
    <group position={pose.shoulder} rotation={pose.shoulderRot}>
      <mesh material={material} castShadow>
        <sphereGeometry args={[b.armTop * 1.0, 32, 24]} />
      </mesh>
      <mesh geometry={upper} material={material} castShadow />
      <group position={pose.elbow} rotation={pose.elbowRot}>
        <mesh material={material} castShadow>
          <sphereGeometry args={[b.elbow * 1.03, 24, 16]} />
        </mesh>
        <mesh geometry={fore} material={material} castShadow />
        <mesh position={[0, -b.forearm, 0]} material={material} castShadow>
          <sphereGeometry args={[b.wrist * 1.02, 20, 14]} />
        </mesh>
        {/* main détendue, paume tournée vers la cuisse */}
        <mesh geometry={hand} position={[0, -b.forearm - b.wrist * 2.4, 0.004]} rotation={[0.08, 0, 0]} scale={[0.62, 1, 1.05]} material={material} castShadow />
      </group>
    </group>
  );
}

function Leg({ b, side, material }: { b: BodyLayout; side: 1 | -1; material: THREE.Material }) {
  const [hx, hy] = b.hipJoint;
  const thigh = useDisposable(() => limbGeometry(limbProfile(b.thigh, b.thighTop, b.knee, b.thighTop * 0.08, false)), [b]);
  const shin = useDisposable(() => limbGeometry(limbProfile(b.shin, b.knee, b.ankle, b.knee * 0.22, false, 0, 1)), [b]);
  const foot = useDisposable(() => new THREE.CapsuleGeometry(b.ankle * 1.15, 0.15, 6, 16), [b]);
  const splay = 0.025 * side;
  return (
    <group position={[hx * side, hy, 0]} rotation={[0, 0, splay]}>
      <mesh material={material} castShadow>
        <sphereGeometry args={[b.thighTop * 0.98, 32, 20]} />
      </mesh>
      <mesh geometry={thigh} material={material} castShadow />
      <group position={[0, -b.thigh, 0]}>
        <mesh material={material} castShadow>
          <sphereGeometry args={[b.knee * 1.02, 24, 16]} />
        </mesh>
        <mesh geometry={shin} material={material} castShadow />
        <group position={[0, -b.shin, 0]} rotation={[0, 0, -splay]}>
          <mesh material={material} castShadow>
            <sphereGeometry args={[b.ankle * 1.05, 20, 14]} />
          </mesh>
          {/* pied orienté vers l'avant, posé sur le socle */}
          <mesh geometry={foot} position={[0, -(b.hipJoint[1] - b.thigh - b.shin) + FLOOR + b.ankle * 1.15 * 0.75, 0.05]} rotation={[Math.PI / 2, 0, 0]} scale={[0.9, 1, 0.75]} material={material} castShadow />
        </group>
      </group>
    </group>
  );
}

export function Mannequin({ b }: { b: BodyLayout }) {
  const material = useDisposable(() => new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.6, metalness: 0 }), []);
  const torso = useDisposable(() => torsoGeometry(b), [b]);
  const neck = useDisposable(() => {
    const pts = [
      // la base du cou reste à l'intérieur du buste (le buste est plus plat que le cou, rond)
      new THREE.Vector2(b.neck * 0.8, b.neckBaseY - 0.02),
      new THREE.Vector2(b.neck * 0.97, b.neckBaseY + 0.004),
      new THREE.Vector2(b.neck, b.neckBaseY + 0.02),
      new THREE.Vector2(b.neck * 0.94, b.neckTopY),
      new THREE.Vector2(b.neck * 0.9, b.neckTopY + 0.03),
    ];
    const g = lathe(pts, 40);
    g.computeVertexNormals();
    fixLatheSeam(g, 40, pts.length);
    return g;
  }, [b]);

  return (
    <group>
      <mesh geometry={torso} material={material} castShadow receiveShadow />
      <mesh geometry={neck} material={material} castShadow />
      {/* tête lisse, sans visage */}
      <mesh position={[0, b.headY, 0.012]} scale={[0.84, 1.12, 0.96]} material={material} castShadow>
        <sphereGeometry args={[b.head, 48, 32]} />
      </mesh>
      <Arm b={b} side={1} material={material} />
      <Arm b={b} side={-1} material={material} />
      <Leg b={b} side={1} material={material} />
      <Leg b={b} side={-1} material={material} />
      {/* socle rond */}
      <mesh position={[0, FLOOR / 2, 0]} receiveShadow castShadow>
        <cylinderGeometry args={[0.3, 0.32, FLOOR, 64]} />
        <meshStandardMaterial color="#2b2826" roughness={0.35} metalness={0.55} />
      </mesh>
    </group>
  );
}
