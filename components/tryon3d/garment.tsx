"use client";

import * as React from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { GARMENTS, foldDepth, sleeveEase, type BodyLayout, type GarmentType } from "@/lib/tryon3d/body-config";
import {
  applyDrape, armPose, depthAt, drapeField, fabricNoise, garmentGeometry, garmentProfile, lathe, limbGeometry, limbRadius,
  radiusAt, ribTexture, shapePoint, sleeveProfile, type Hem,
} from "@/lib/tryon3d/geometry";

/**
 * Vêtement procédural (t-shirt, chemise, pull, hoodie) qui épouse le mannequin.
 * Tout est généré : coque du buste à partir du profil du corps décalé de l'aisance,
 * manches autour des segments de bras, col, côtes, patte de boutonnage, poches, capuche.
 */

export interface GarmentProps {
  b: BodyLayout;
  type: GarmentType;
  color: string;
  /** Distance tissu ↔ corps (m) : plus petite = plus ajusté. */
  ease: number;
  reduced: boolean;
}

type Mats = {
  fabric: THREE.MeshStandardMaterial;
  rib: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  pocket: THREE.MeshStandardMaterial;
  button: THREE.MeshStandardMaterial;
  cord: THREE.MeshStandardMaterial;
};

function makeMaterials(color: string): Mats {
  const base = new THREE.Color(color);
  const hsl = { h: 0, s: 0, l: 0 };
  base.getHSL(hsl);
  const shade = (k: number) => base.clone().multiplyScalar(k);
  const noise = fabricNoise();
  const rib = ribTexture();
  // Les deux faces du tissu sont rendues (l'intérieur n'apparaît jamais noir) ; ombres portées
  // calculées sur une seule face pour éviter l'auto-ombrage. Normales lisses, pas de flat shading.
  const common = { roughness: 0.85, metalness: 0, side: THREE.DoubleSide, shadowSide: THREE.FrontSide, flatShading: false } as const;
  return {
    fabric: new THREE.MeshStandardMaterial({ ...common, color: base, bumpMap: noise, bumpScale: 0.8 }),
    rib: new THREE.MeshStandardMaterial({ ...common, color: shade(0.92), bumpMap: rib, bumpScale: 3 }),
    trim: new THREE.MeshStandardMaterial({ ...common, color: shade(0.95), bumpMap: noise, bumpScale: 0.8 }),
    pocket: new THREE.MeshStandardMaterial({ ...common, color: shade(0.88), bumpMap: noise, bumpScale: 0.8 }),
    button: new THREE.MeshStandardMaterial({ color: hsl.l > 0.55 ? "#7d7568" : "#efe9dc", roughness: 0.35, metalness: 0.05 }),
    cord: new THREE.MeshStandardMaterial({ color: hsl.l > 0.55 ? shade(0.8) : "#efe9dc", roughness: 0.7 }),
  };
}

/** Petit cylindre tendu entre deux points (cordons). */
function rodBetween(a: THREE.Vector3, c: THREE.Vector3, r: number) {
  const dir = c.clone().sub(a);
  const geo = new THREE.CylinderGeometry(r, r, dir.length(), 10);
  geo.translate(0, dir.length() / 2, 0);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  geo.translate(a.x, a.y, a.z);
  return geo;
}

/** Capuche baissée : un bourrelet autour du cou, plus ample et tombant dans le dos. */
function hoodGeometry(collarR: number, depth: number) {
  const gap = 0.9;
  const R = collarR + 0.03;
  const geo = new THREE.TorusGeometry(R, 0.036, 18, 72, Math.PI * 2 - gap);
  geo.rotateZ(Math.PI / 2 + gap / 2);
  geo.rotateX(Math.PI / 2);
  const p = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const back = Math.max(0, -z) / R;
    p.setXYZ(i, x * (1 + 0.22 * back), y * (1 + 0.6 * back) - 0.065 * back ** 1.3 + 0.01, z * depth * (1 + 0.75 * back));
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Col de chemise : pied de col ajusté au cou (ouvert au centre devant) et col rabattu
 * dont les deux pointes descendent sur la poitrine de part et d'autre de la patte.
 */
function shirtCollar(b: BodyLayout, pts: THREE.Vector2[], top: THREE.Vector2) {
  const rN = top.x;
  const yN = top.y;
  const standGap = 0.06;
  const stand = lathe([
    new THREE.Vector2(rN - 0.0005, yN - 0.012),
    new THREE.Vector2(rN, yN),
    new THREE.Vector2(rN + 0.0008, yN + 0.016),
    new THREE.Vector2(rN + 0.0012, yN + 0.03),
  ], 64, standGap, Math.PI * 2 - standGap * 2);
  stand.computeVertexNormals();

  const foldTop = yN + 0.031;
  const foldBottom = yN - 0.006;
  const foldGap = 0.085;
  const fold = lathe([
    new THREE.Vector2(rN + 0.0022, foldTop),
    new THREE.Vector2(rN + 0.008, yN + 0.027),
    new THREE.Vector2(rN + 0.015, yN + 0.013),
    new THREE.Vector2(rN + 0.021, foldBottom),
  ], 96, foldGap, Math.PI * 2 - foldGap * 2);
  const p = fold.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x0 = p.getX(i);
    const y0 = p.getY(i);
    const z0 = p.getZ(i);
    const r0 = Math.hypot(x0, z0);
    const phi = Math.atan2(x0, z0);
    const d = Math.abs(phi);
    const t = Math.min(1, Math.max(0, (foldTop - y0) / (foldTop - foldBottom)));
    // pointes : près de l'ouverture avant, le bord du col descend et s'écarte
    const w = Math.exp(-(((d - foldGap) / 0.55) ** 2)) * t ** 1.3;
    const y = y0 - 0.052 * w;
    const r = r0 + 0.012 * w;
    const a = Math.sign(phi) * Math.max(0.035, d - 0.05 * w);
    let x = r * Math.sin(a);
    let z = r * Math.cos(a);
    if (z > 0 && y < yN - 0.002) {
      // la pointe se pose sur le devant de la chemise au lieu de flotter
      const rs = radiusAt(pts, y) + 0.0035;
      x = Math.max(-rs * 0.98, Math.min(rs * 0.98, x));
      const zs = shapePoint(b, x, y, Math.sqrt(Math.max(0, rs * rs - x * x)), true, pts);
      const k = Math.min(1, (yN - 0.002 - y) / 0.012);
      z = z + (zs - z) * k;
    }
    p.setXYZ(i, x, y, z);
  }
  fold.computeVertexNormals();
  return { stand, fold };
}

type Piece = {
  geo: THREE.BufferGeometry; mat: keyof Mats; position?: THREE.Vector3; rotation?: THREE.Euler; scale?: THREE.Vector3;
  /** Révolution complète : nombre de rangées, pour lisser la couture après le tombé. */
  seam?: number;
  /** Pièce rigide (bouton) : suit le tissu sans se déformer. */
  rigid?: boolean;
};

function buildTorso(b: BodyLayout, type: GarmentType, ease: number): Piece[] {
  const spec = GARMENTS[type];
  const pieces: Piece[] = [];
  const hemY = b.hipY - spec.hemDrop;
  const hem: Hem = { hipY: b.hipY, drop: spec.hemDrop, curve: spec.hemCurve };
  const ribH = spec.ribbed ? 0.05 : 0;
  const fitted = spec.collar === "shirt";
  const collarR = b.neck * (spec.collar === "hood" ? 1.5 : 1.42) + ease;
  const profile = (extra: number) => garmentProfile(b, {
    ease: ease + extra, hemY: hemY + ribH * 0.75, collarR: collarR + extra, fitted,
    flare: spec.ribbed ? 0.04 : 0.05, straight: spec.straight,
  });
  const pts = profile(0);
  pieces.push({ geo: garmentGeometry(b, pts, hem), mat: "fabric", seam: pts.length });

  const top = pts[pts.length - 1]!;
  const neckDepth = depthAt(b, top.y, pts);
  // hauteur du bas devant (ourlet arrondi) et correspondance hauteur réelle → hauteur du profil
  const frontHem = b.hipY - (spec.hemDrop - Math.min(spec.hemDrop * 0.9, spec.hemCurve));
  const profileY = (y: number) => (y >= b.hipY || spec.hemCurve <= 0 ? y : b.hipY - (b.hipY - y) * spec.hemDrop / (spec.hemDrop - Math.min(spec.hemDrop * 0.9, spec.hemCurve)));
  const onFront = (x: number, y: number, lift: number) => {
    const r = radiusAt(pts, profileY(y)) + lift;
    return new THREE.Vector3(x, y, shapePoint(b, x, y, Math.sqrt(Math.max(0, r * r - x * x)), true, pts));
  };

  if (spec.ribbed) {
    const r = b.hips + ease + 0.002;
    const band = [new THREE.Vector2(r - 0.004, hemY), new THREE.Vector2(r, hemY + 0.006), new THREE.Vector2(r, hemY + ribH)];
    pieces.push({ geo: garmentGeometry(b, band), mat: "rib", seam: band.length });
  }

  if (spec.collar === "crew") {
    const tube = spec.ribbed ? 0.011 : 0.0065;
    const ring = new THREE.TorusGeometry(top.x, tube, 12, 72);
    ring.rotateX(Math.PI / 2);
    pieces.push({ geo: ring, mat: spec.ribbed ? "rib" : "trim", position: new THREE.Vector3(0, top.y + tube * 0.4, 0), scale: new THREE.Vector3(1, 1, neckDepth) });
  }

  if (spec.collar === "shirt") {
    const { stand, fold } = shirtCollar(b, pts, top);
    pieces.push({ geo: stand, mat: "fabric" }, { geo: fold, mat: "fabric" });
  }

  if (spec.buttons) {
    // patte de boutonnage centrée, de l'ourlet avant jusqu'au pied de col
    const placket = profile(0.0016).filter((p) => p.y < top.y - 0.004);
    pieces.push({ geo: garmentGeometry(b, placket, hem, 0, 0.13, pts), mat: "trim" });
    const count = 7;
    const y0 = frontHem + 0.06;
    const y1 = top.y - 0.03;
    const button = (pos: THREE.Vector3) => {
      const g = new THREE.CylinderGeometry(0.0048, 0.0048, 0.0024, 20);
      g.rotateX(Math.PI / 2);
      g.translate(pos.x, pos.y, pos.z);
      pieces.push({ geo: g, mat: "button", rigid: true });
    };
    for (let i = 0; i < count; i++) button(onFront(0, y0 + ((y1 - y0) * i) / (count - 1), 0.0035));
    button(new THREE.Vector3(0, top.y + 0.012, top.x + 0.003)); // bouton du pied de col
  }

  if (spec.chestPocket) {
    // poche poitrine sur le côté gauche du porteur (+X), au-dessus de la poitrine
    const yc = b.chestY + (b.type === "femme" ? 0.06 : 0.045);
    const h = 0.085;
    const rc = radiusAt(pts, yc);
    const xc = b.bustOffsetX + 0.004;
    const pocketPts = profile(0.003).filter((p) => p.y > yc - h / 2 && p.y < yc + h / 2);
    if (pocketPts.length > 2) {
      pieces.push({ geo: garmentGeometry(b, pocketPts, undefined, Math.asin(Math.min(0.95, xc / rc)), 0.088 / rc, pts), mat: "pocket" });
    }
  }

  if (spec.collar === "hood") {
    pieces.push({ geo: hoodGeometry(top.x, Math.max(neckDepth, 0.8)), mat: "fabric", position: new THREE.Vector3(0, top.y, 0) });
    // cordons : ils suivent la surface du devant (un segment droit traverserait la poitrine)
    for (const x of [-0.034, 0.034]) {
      const n = 10;
      for (let i = 0; i < n; i++) {
        const at = (k: number) => onFront(x * (1 + 0.15 * (k / n)), top.y - 0.02 - (0.19 * k) / n, 0.01 - (0.004 * k) / n);
        pieces.push({ geo: rodBetween(at(i), at(i + 1), 0.0028), mat: "cord" });
      }
    }
  }

  if (spec.pocket) {
    const pocket = profile(0.004).filter((p) => p.y > hemY + ribH + 0.012 && p.y < b.waistY - 0.035);
    if (pocket.length > 2) pieces.push({ geo: garmentGeometry(b, pocket, undefined, 0, 1.45, pts), mat: "trim" });
  }

  // Tombé : la même déformation s'applique à toutes les pièces posées sur le buste (patte, boutons,
  // poches, cordons), qui suivent donc les plis. Le col et la capuche, au-dessus des épaules, ne bougent pas.
  const field = drapeField(b, {
    depth: foldDepth(type, ease),
    seed: [...type].reduce((h, ch) => h * 31 + ch.charCodeAt(0), 7),
    bandTop: spec.ribbed ? hemY + ribH : undefined,
    placket: spec.buttons,
  });
  for (const p of pieces) {
    if (p.position || p.scale) continue;
    applyDrape(p.geo, field, p.seam, p.rigid);
  }

  return pieces;
}

/**
 * Manches : rayon du bras + aisance (≈ 8–12 mm au biceps, 5 mm au poignet), qui suivent l'axe et l'angle du bras.
 * La calotte arrondie recouvre l'épaule et se fond dans le buste ; léger pli au coude ; poignet étroit
 * qui s'arrête avant la main.
 */
function buildSleeve(b: BodyLayout, type: GarmentType, ease: number) {
  const spec = GARMENTS[type];
  const se = sleeveEase(ease, type);
  const upper: Piece[] = [];
  const fore: Piece[] = [];
  const cap = b.armTop * 0.98 + se.top * 0.6;
  const upperArm = { len: b.upperArm, rTop: b.armTop * 0.92, rBottom: b.elbow, bulge: b.armTop * 0.12 };
  const depth = foldDepth(type, ease);
  const front = (theta: number) => Math.max(0, Math.cos(theta)) ** 1.5;
  /** Plis du creux du coude (côté avant du bras, qui se plie) : bourrelets légèrement obliques. */
  const elbowFolds = (theta: number, h: number, count: number) => {
    const env = Math.exp(-((h / (0.022 * count)) ** 2));
    const phase = ((h + 0.012 * Math.sin(theta)) / 0.02) * Math.PI * 2;
    return 0.0034 * depth * front(theta) * env * (0.5 + 0.5 * Math.cos(phase));
  };

  if (spec.sleeve === "short") {
    const from = 1 - (spec.shortSleeve ?? 0.45);
    const open = -upperArm.len * (1 - from);
    // manche courte : elle ne colle pas au bras, elle s'évase vers l'ouverture et pend un peu plus à l'arrière
    const flare = (theta: number, y: number) => {
      const h = Math.max(0, y - open);
      return (0.009 + 0.003 * Math.cos(theta - Math.PI)) * depth * Math.exp(-h / 0.045)
        + 0.0018 * depth * (0.5 + 0.5 * Math.sin(3 * theta + 1.3)) * Math.exp(-h / 0.06);
    };
    upper.push({ geo: limbGeometry(sleeveProfile({ ...upperArm, easeTop: se.top, easeBottom: se.top + 0.004, from, cap }), 48, flare), mat: "fabric" });
    return { upper, fore };
  }

  upper.push({
    geo: limbGeometry(sleeveProfile({ ...upperArm, easeTop: se.top, easeBottom: se.elbow, from: 0, cap }), 48,
      (theta, y) => elbowFolds(theta, y + upperArm.len, 2) + 0.0015 * depth * (0.5 + 0.5 * Math.sin(3 * theta + 9 * y))),
    mat: "fabric",
  });
  fore.push({ geo: new THREE.SphereGeometry(b.elbow * 1.03 + se.elbow, 28, 18), mat: "fabric" });

  const cuffGap = 0.014; // le poignet s'arrête avant l'articulation de la main
  const cuffH = spec.ribbed ? 0.045 : 0.034;
  const forearm = { len: b.forearm, rTop: b.elbow * 1.02, rBottom: b.wrist, bulge: b.elbow * 0.16 };
  const from = (cuffGap + cuffH - 0.008) / b.forearm;
  const cuffTop = -b.forearm + cuffGap + cuffH;
  // La manche est plus longue que l'avant-bras : le surplus se tasse au-dessus du poignet
  // en bourrelets irréguliers, et le creux du coude se plisse.
  const wristBunch = (theta: number, y: number) => {
    const h = y - cuffTop;
    if (h < 0) return 0;
    const env = smoothstep(h / 0.012) * Math.exp(-h / 0.045);
    const phase = (h / 0.023) * Math.PI * 2 + 1.6 * Math.sin(theta) + 0.9 * Math.sin(2 * theta + 0.7);
    return 0.0052 * depth * env * (0.55 + 0.45 * Math.cos(phase));
  };
  fore.push({
    geo: limbGeometry(sleeveProfile({ ...forearm, easeTop: se.elbow, easeBottom: se.wrist, from }), 48,
      (theta, y) => wristBunch(theta, y) + elbowFolds(theta, y, 2)),
    mat: "fabric",
  });

  const tc = (cuffGap + cuffH / 2) / b.forearm;
  const cr = limbRadius(tc, forearm.rTop, forearm.rBottom, forearm.bulge) + se.wrist + (spec.ribbed ? 0.0035 : 0.0028);
  const y0 = -b.forearm + cuffGap;
  const cuff = limbGeometry([
    new THREE.Vector2(cr - 0.0015, y0),
    new THREE.Vector2(cr, y0 + 0.003),
    new THREE.Vector2(cr, y0 + cuffH - 0.003),
    new THREE.Vector2(cr - 0.001, y0 + cuffH),
  ]);
  fore.push({ geo: cuff, mat: spec.ribbed ? "rib" : "trim" });
  return { upper, fore };
}

const smoothstep = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

function Pieces({ pieces, mats }: { pieces: Piece[]; mats: Mats }) {
  return (
    <>
      {pieces.map((p, i) => (
        <mesh key={i} geometry={p.geo} material={mats[p.mat]} position={p.position} rotation={p.rotation} scale={p.scale} castShadow receiveShadow />
      ))}
    </>
  );
}

export function Garment({ b, type, color, ease, reduced }: GarmentProps) {
  const mats = React.useMemo(() => makeMaterials(color), [color]);
  const torso = React.useMemo(() => buildTorso(b, type, ease), [b, type, ease]);
  const sleeve = React.useMemo(() => buildSleeve(b, type, ease), [b, type, ease]);

  React.useEffect(() => () => { for (const m of Object.values(mats)) m.dispose(); }, [mats]);
  React.useEffect(() => () => {
    for (const p of [...torso, ...sleeve.upper, ...sleeve.fore]) p.geo.dispose();
  }, [torso, sleeve]);

  // Apparition douce (fondu + léger agrandissement) à chaque changement de vêtement.
  const group = React.useRef<THREE.Group>(null);
  const progress = React.useRef(reduced ? 1 : 0);
  React.useLayoutEffect(() => {
    const start = reduced ? 1 : 0;
    progress.current = start;
    for (const m of Object.values(mats)) { m.transparent = start < 1; m.opacity = start; }
  }, [mats, reduced]);
  useFrame((_, dt) => {
    if (progress.current >= 1 || !group.current) return;
    progress.current = Math.min(1, progress.current + dt / 0.45);
    const t = 1 - (1 - progress.current) ** 3;
    group.current.scale.setScalar(0.97 + 0.03 * t);
    for (const m of Object.values(mats)) {
      m.opacity = t;
      if (progress.current >= 1) { m.transparent = false; m.needsUpdate = true; }
    }
  });

  return (
    <group ref={group}>
      <Pieces pieces={torso} mats={mats} />
      {([1, -1] as const).map((side) => {
        const pose = armPose(b, side);
        return (
          <group key={side} position={pose.shoulder} rotation={pose.shoulderRot}>
            <Pieces pieces={sleeve.upper} mats={mats} />
            <group position={pose.elbow} rotation={pose.elbowRot}>
              <Pieces pieces={sleeve.fore} mats={mats} />
            </group>
          </group>
        );
      })}
    </group>
  );
}
