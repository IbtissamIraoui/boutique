"use client";

import * as React from "react";
import * as THREE from "three";
import { useLoader } from "@react-three/fiber";
import { FBXLoader } from "three/examples/jsm/loaders/FBXLoader.js";
import { suspend } from "suspend-react";
import type { GarmentType } from "@/lib/tryon3d/body-config";
import { avatarDir, avatarFbx, FABRIC, FRONT, HOOD_SCALE, POSE, SLEEVE, type Gender, type Sleeve } from "@/lib/tryon3d/avatar-assets";
import { extractPrint, PRINT_OPTIONS, type PrintKind } from "@/lib/tryon3d/print";
import { easeMap, easeOffsets } from "@/lib/tryon3d/ease";
import { prepareGarment, prepareLegs, recolor, recolorLegs, type GarmentMask, type LegsMask } from "@/lib/tryon3d/recolor";

/** Les textures .tga référencées dans les FBX Rocketbox ne sont pas servies : nos matériaux les remplacent. */
const skipTga = (loader: FBXLoader) => {
  loader.manager.setURLModifier((url) => (url.toLowerCase().endsWith(".tga") ? "data:," : url));
};

export const preloadAvatar = (g: Gender) => useLoader.preload(FBXLoader, avatarFbx(g), skipTga);

async function readImage(url: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = url;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  return ctx.getImageData(0, 0, c.width, c.height);
}

const readPixels = async (url: string) => (await readImage(url)).data;

/** Logo et détails de la photo produit, sous forme de toile transparente (null si rien à plaquer). */
function usePrint(image: string | undefined, kind: PrintKind): HTMLCanvasElement | null {
  return suspend(async () => {
    if (!image) return null;
    try {
      const out = extractPrint(await readImage(image), PRINT_OPTIONS[kind]);
      if (!out) return null;
      const c = document.createElement("canvas");
      c.width = out.width;
      c.height = out.height;
      const ctx = c.getContext("2d")!;
      const id = ctx.createImageData(out.width, out.height);
      id.data.set(out.data);
      ctx.putImageData(id, 0, 0);
      return c;
    } catch {
      return null; // photo indisponible : vêtement uni
    }
  }, ["print", image ?? "", kind]);
}

/** Texture du corps + masque du vêtement, préparés une fois par personne et longueur de manche. */
function useGarmentMask(gender: Gender, sleeve: Sleeve): GarmentMask & { size: number } {
  return suspend(async () => {
    const dir = avatarDir(gender);
    const [color, mask] = await Promise.all([readPixels(`${dir}body-${sleeve}.webp`), readPixels(`${dir}mask-${sleeve}.png`)]);
    return { ...prepareGarment(color, mask), size: Math.round(Math.sqrt(color.length / 4)) };
  }, ["garment", gender, sleeve]);
}

/** Pantalon et chaussures peints dans la même texture (masque scripts/avatar/build_leg_masks.py). */
function useLegsMask(gender: Gender, sleeve: Sleeve): LegsMask {
  return suspend(async () => {
    const dir = avatarDir(gender);
    const [color, mask] = await Promise.all([readPixels(`${dir}body-${sleeve}.webp`), readPixels(`${dir}mask-legs-${sleeve}.png`)]);
    return prepareLegs(color, mask);
  }, ["legs", gender, sleeve]);
}

function useStaticTextures(gender: Gender) {
  const dir = avatarDir(gender);
  const [head, headN, opacity, normalShort, normalLong] = useLoader(THREE.TextureLoader, [
    `${dir}head_color.webp`,
    `${dir}head_normal.webp`,
    `${dir}opacity_color.webp`,
    `${dir}normal-short.webp`,
    `${dir}normal-long.webp`,
  ]);
  React.useMemo(() => {
    for (const t of [head, opacity]) t.colorSpace = THREE.SRGBColorSpace;
    for (const t of [head, headN, opacity, normalShort, normalLong]) t.anisotropy = 8;
  }, [head, headN, opacity, normalShort, normalLong]);
  return { head, headN, opacity, normal: { short: normalShort, long: normalLong } as Record<Sleeve, THREE.Texture> };
}

/** Une toile (canvas) par personne et longueur de manche, recolorée à chaque changement de produit. */
function useBodyTexture(gender: Gender, sleeve: Sleeve, color: string, print: HTMLCanvasElement | null, pants?: string, shoes?: string) {
  const mask = useGarmentMask(gender, sleeve);
  const legs = useLegsMask(gender, sleeve);
  const target = React.useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = mask.size;
    const ctx = canvas.getContext("2d")!;
    const image = ctx.createImageData(mask.size, mask.size);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
    texture.flipY = true;
    return { ctx, image, texture };
  }, [mask]);

  React.useLayoutEffect(() => {
    recolor(mask, color, target.image.data);
    recolorLegs(legs, target.image.data, pants, shoes);
    target.ctx.putImageData(target.image, 0, 0);
    if (print) {
      const f = FRONT[gender], n = mask.size;
      target.ctx.drawImage(print, f.x0 * n, f.y0 * n, (f.x1 - f.x0) * n, (f.y1 - f.y0) * n);
    }
    target.texture.needsUpdate = true;
  }, [mask, legs, color, pants, shoes, target, print, gender]);

  React.useEffect(() => () => target.texture.dispose(), [target]);
  return target.texture;
}

/** La personne habillée avec le produit : corps, visage, cheveux et vêtement recoloré. */
const EASE_SIZE = 128;

/**
 * Décalage « ampleur » de chaque sommet du corps (où et dans quelle direction décoller le tissu),
 * posé comme attribut `aEase` sur la géométrie. Recalculé quand la longueur de manche change.
 */
function useEase(fbx: THREE.Group, gender: Gender, sleeve: Sleeve, body: THREE.Material) {
  const mask = useGarmentMask(gender, sleeve);
  React.useLayoutEffect(() => {
    // Pixels du corps : tout ce qui n'est pas le noir des vides entre morceaux de texture.
    const used = new Uint8Array(mask.kind.length);
    for (let i = 0; i < used.length; i++) used[i] = mask.base[i * 4] + mask.base[i * 4 + 1] + mask.base[i * 4 + 2] > 12 ? 1 : 0;
    const map = easeMap(mask.kind, used, mask.size, EASE_SIZE);
    fbx.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      if (!mesh.isSkinnedMesh) return;
      const g = mesh.geometry;
      // Seuls les sommets du corps (pas la tête ni les cheveux, qui ont leurs propres UV).
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const include = new Uint8Array(g.attributes.position.count);
      const index = g.index?.array;
      for (const grp of g.groups.length ? g.groups : [{ start: 0, count: index?.length ?? include.length, materialIndex: 0 }]) {
        if (mats[grp.materialIndex ?? 0] !== body) continue;
        for (let k = grp.start; k < grp.start + grp.count; k++) include[index ? index[k] : k] = 1;
      }
      const off = easeOffsets(g.attributes.position.array, g.attributes.normal.array, g.attributes.uv.array, map, EASE_SIZE, include);
      g.setAttribute("aEase", new THREE.BufferAttribute(off, 3));
    });
  }, [fbx, mask, body]);
}

/**
 * Décolle le vêtement du corps : avant le squelette, chaque sommet est poussé de `aEase` × `uEase` cm.
 * La tête et les cheveux n'ont pas d'ampleur (attribut nul).
 */
function addEase(material: THREE.MeshPhysicalMaterial) {
  const uniforms = { uEase: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "uniform float uEase;\nattribute vec3 aEase;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  transformed += aEase * uEase;",
    );
  };
  material.customProgramCacheKey = () => "body-ease";
  return uniforms;
}

export function Avatar({ gender, garment, color, image, kind = "tee", pants, shoes, cap }: {
  gender: Gender;
  garment: GarmentType;
  color: string;
  /** Photo de face du produit : son logo et ses détails sont plaqués sur le vêtement. */
  image?: string;
  kind?: PrintKind;
  /** Couleurs du pantalon, des chaussures et de la casquette portés (absents : tenue d'origine, tête nue). */
  pants?: string;
  shoes?: string;
  cap?: string;
}) {
  const fbx = useLoader(FBXLoader, avatarFbx(gender), skipTga);
  const sleeve = SLEEVE[garment];
  const tex = useStaticTextures(gender);
  const print = usePrint(image, kind);
  const body = useBodyTexture(gender, sleeve, color, print, pants, shoes);

  const materials = React.useMemo(() => {
    const m = {
      body: new THREE.MeshPhysicalMaterial({ name: "body", roughness: 0.8, sheenRoughness: 0.8 }),
      head: new THREE.MeshPhysicalMaterial({ name: "head", map: tex.head, normalMap: tex.headN, roughness: 0.55 }),
      hair: new THREE.MeshStandardMaterial({ name: "hair", map: tex.opacity, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.65 }),
    };
    const easeUniforms = addEase(m.body);
    fbx.traverse((o) => {
      const mesh = o as THREE.SkinnedMesh;
      // Uniquement le corps : la capuche (enfant du modèle) garde ses propres matériaux.
      if (!mesh.isSkinnedMesh) return;
      // Le modèle FBX est mis en cache et peut repasser ici (changement de personne) :
      // on reconnaît aussi bien les noms d'origine (m011_opacity…) que les nôtres (hair…).
      const pick = (src: THREE.Material) => {
        const n = src.name.toLowerCase();
        return n.includes("head") ? m.head : n.includes("opacity") || n === "hair" ? m.hair : m.body;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(pick) : pick(mesh.material);
      // Ombre portée au sol uniquement : l'auto-ombrage d'un maillage animé crée des traces sombres.
      mesh.castShadow = true;
      mesh.receiveShadow = false;
      // Les boîtes englobantes ne suivent pas la peau animée : on évite que l'avatar disparaisse.
      mesh.frustumCulled = false;
    });
    return { ...m, easeUniforms };
  }, [fbx, tex]);

  useEase(fbx, gender, sleeve, materials.body);

  React.useLayoutEffect(() => {
    const fabric = FABRIC[garment];
    const mat = materials.body;
    mat.map = body;
    mat.normalMap = tex.normal[sleeve];
    mat.sheen = fabric.sheen;
    mat.sheenColor.set(color).lerp(new THREE.Color("#ffffff"), 0.35);
    materials.easeUniforms.uEase.value = fabric.ease;
    mat.needsUpdate = true;
  }, [materials, body, tex, sleeve, garment, color]);

  React.useLayoutEffect(() => {
    const pose = POSE[gender];
    fbx.traverse((o) => {
      if (o.name === "Bip01_L_UpperArm") o.rotation.y = pose.upperArm;
      else if (o.name === "Bip01_R_UpperArm") o.rotation.y = -pose.upperArm;
      else if (o.name === "Bip01_L_Forearm" || o.name === "Bip01_R_Forearm") o.rotation.z = pose.forearm;
    });
  }, [fbx, gender]);

  // Rocketbox est modélisé en centimètres.
  return (
    <primitive object={fbx} scale={0.01}>
      {garment === "hoodie" && <Hood fbx={fbx} color={color} scale={HOOD_SCALE[gender]} ease={FABRIC.hoodie.ease} />}
      {cap && <Cap fbx={fbx} head={materials.head} hair={materials.hair} color={cap} />}
    </primitive>
  );
}

/** Position d'un os dans le repère du modèle (cm). */
function bone(root: THREE.Object3D, name: string) {
  const o = root.getObjectByName(name);
  root.updateMatrixWorld(true);
  return o ? root.worldToLocal(o.getWorldPosition(new THREE.Vector3())) : new THREE.Vector3();
}

/**
 * Capuche rabattue : un bourrelet de tissu autour de l'encolure, ouvert devant,
 * la capuche posée dans le dos et deux cordons sur la poitrine. Placée à partir des os du cou, elle s'adapte aux deux avatars.
 */
function Hood({ fbx, color, scale, ease }: { fbx: THREE.Group; color: string; scale: number; ease: number }) {
  const parts = React.useMemo(() => {
    const neck = bone(fbx, "Bip01_Neck");
    // Mesures prises sur l'avatar homme (cm), mises à l'échelle pour l'autre silhouette
    // et décalées de l'ampleur du hoodie (le tissu est décollé du corps de `ease` cm).
    const sc = scale;
    const ny = neck.y, nz = neck.z;

    // Bourrelet autour du cou : ouvert devant (angle 0 = dos), qui descend un peu dans le dos.
    const ring: THREE.Vector3[] = [];
    for (let a = -140; a <= 140; a += 10) {
      const t = (a * Math.PI) / 180;
      const back = Math.cos(t * 0.5) ** 2; // 1 au dos, ~0 devant
      ring.push(new THREE.Vector3(Math.sin(t) * (11 * sc + 0.5 * ease), ny + 1.5 - 4 * back, nz + 0.5 - Math.cos(t) * ((10.5 - 0.3 * back) * sc + 0.5 * ease)));
    }
    const curve = new THREE.CatmullRomCurve3(ring);
    const segs = 64, radial = 14;
    const collar = new THREE.TubeGeometry(curve, segs, 2.5 * sc, radial, false);
    // Le bourrelet s'affine vers l'avant, là où la capuche rejoint l'encolure.
    const pos = collar.attributes.position as THREE.BufferAttribute;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      curve.getPointAt(u, c);
      const k = 0.3 + 0.7 * Math.sin(Math.PI * u) ** 1.5;
      for (let j = 0; j <= radial; j++) {
        const idx = i * (radial + 1) + j;
        v.fromBufferAttribute(pos, idx).sub(c).multiplyScalar(k).add(c);
        pos.setXYZ(idx, v.x, v.y, v.z);
      }
    }
    collar.computeVertexNormals();

    // Capuche rabattue : une coque aplatie posée sur le haut du dos, sous le bourrelet.
    const drape = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5);
    // Forme de capuche : large en haut, en pointe vers le bas (z local = vertical une fois tournée).
    const dp = drape.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < dp.count; i++) {
      const z = dp.getZ(i);
      dp.setX(i, dp.getX(i) * (1 - 0.55 * Math.max(0, -z) ** 1.3));
      if (z < 0) dp.setZ(i, z * 1.25);
    }
    drape.computeVertexNormals();
    const drapeAt = new THREE.Vector3(0, ny - 9.5, nz - (11.6 + 0.4 * ease) * sc);
    const drapeScale = new THREE.Vector3(9 * sc, 2.6 * sc, 8 * sc);

    // Cordons.
    const cords = [-1, 1].map((side) => {
      const x = side * 3.6 * sc;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(x, ny - 2.5, nz + 8 * sc + 0.5 * ease),
        new THREE.Vector3(x + side * 0.3, ny - 6, nz + 9.9 * sc + ease),
        new THREE.Vector3(x + side * 0.4, ny - 12, nz + 14.2 * sc + ease),
        new THREE.Vector3(x + side * 0.5, ny - 17, nz + 15.2 * sc + ease),
      ]);
      return new THREE.TubeGeometry(curve, 24, 0.32, 8, false);
    });
    return { collar, drape, drapeAt, drapeScale, cords };
  }, [fbx, scale, ease]);

  React.useEffect(() => () => {
    parts.collar.dispose();
    parts.drape.dispose();
    parts.cords.forEach((c) => c.dispose());
  }, [parts]);

  const fabric = new THREE.Color(color);
  const cord = fabric.clone().multiplyScalar(0.92);
  // Léger auto-éclairage : la texture du corps contient déjà un éclairage doux.
  const glow = fabric.clone().multiplyScalar(0.18);
  return (
    <group>
      <mesh geometry={parts.collar} castShadow>
        <meshPhysicalMaterial color={fabric} emissive={glow} roughness={0.93} sheen={0.4} sheenColor={fabric} />
      </mesh>
      <mesh geometry={parts.drape} position={parts.drapeAt} scale={parts.drapeScale} rotation={[-Math.PI / 2 - 0.15, 0, 0]} castShadow>
        <meshPhysicalMaterial color={fabric} emissive={glow} roughness={0.93} sheen={0.4} sheenColor={fabric} />
      </mesh>
      {parts.cords.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={cord} roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

/** Boîte englobante (repère du modèle, cm) des sommets peints avec l'un des matériaux donnés. */
function boundsOf(root: THREE.Object3D, materials: THREE.Material[]) {
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  root.updateMatrixWorld(true);
  const toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const m = new THREE.Matrix4();
  root.traverse((o) => {
    const mesh = o as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const g = mesh.geometry, pos = g.attributes.position, index = g.index?.array;
    m.multiplyMatrices(toRoot, mesh.matrixWorld);
    const groups = g.groups.length ? g.groups : [{ start: 0, count: index?.length ?? pos.count, materialIndex: 0 }];
    for (const grp of groups) {
      if (!materials.includes(mats[grp.materialIndex ?? 0]!)) continue;
      for (let k = grp.start; k < grp.start + grp.count; k++) box.expandByPoint(v.fromBufferAttribute(pos, index ? index[k]! : k).applyMatrix4(m));
    }
  });
  return box;
}

/**
 * Casquette posée sur la tête : calotte en six pans, bouton et visière courbe.
 * Taille et position mesurées sur la tête (et les cheveux) de l'avatar : elle s'adapte aux deux personnes.
 */
function Cap({ fbx, head, hair, color }: { fbx: THREE.Group; head: THREE.Material; hair: THREE.Material; color: string }) {
  const parts = React.useMemo(() => {
    const hb = boundsOf(fbx, [head]);
    const all = boundsOf(fbx, [head, hair]);
    const size = hb.getSize(new THREE.Vector3());
    const cx = (hb.min.x + hb.max.x) / 2;
    // Le crâne est un peu en arrière du centre de la boîte (qui englobe le nez).
    const cz = hb.min.z + size.z * 0.4;
    const top = Math.max(hb.max.y, Math.min(all.max.y, hb.max.y + 1.5)) + 0.5;
    // La boîte de la tête englobe les oreilles : la calotte est un peu plus étroite.
    const rx = size.x * 0.47, rz = size.z * 0.56;
    const base = hb.max.y - size.y * 0.23; // bord de la casquette, au-dessus des sourcils
    const height = top - base;

    const crown = new THREE.SphereGeometry(1, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
    // Visière : demi-ellipse vers l'avant (+z), légèrement bombée et inclinée vers le bas.
    const reach = size.x * 0.58;
    const shape = new THREE.Shape();
    shape.moveTo(-rx * 0.96, 0);
    shape.absellipse(0, 0, rx * 0.96, reach, Math.PI, 0, true);
    shape.lineTo(-rx * 0.96, 0);
    const brim = new THREE.ExtrudeGeometry(shape, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.2, bevelSegments: 2, curveSegments: 40 });
    brim.rotateX(Math.PI / 2); // forme dans le plan horizontal, la visière vers +z
    const bp = brim.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i++) {
      // Visière bombée sur les côtés et inclinée vers le bas, comme une casquette portée.
      const x = bp.getX(i) / rx, z = Math.max(0, bp.getZ(i));
      bp.setY(i, bp.getY(i) - 2.2 * x * x - z * 0.17);
    }
    brim.computeVertexNormals();
    // Coutures des six pans : arcs du bouton jusqu'au bord.
    const seams = [0, 1, 2, 3, 4, 5].map((k) => {
      const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
      const pts = Array.from({ length: 14 }, (_, i) => {
        const t = (i / 13) * (Math.PI / 2);
        return new THREE.Vector3(Math.sin(t) * Math.sin(a) * (rx + 0.08), Math.cos(t) * (height + 0.08), Math.sin(t) * Math.cos(a) * (rz + 0.08));
      });
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.09, 5, false);
    });
    return { crown, brim, seams, at: new THREE.Vector3(cx, base, cz), scale: new THREE.Vector3(rx, height, rz), front: rz * 0.82 };
  }, [fbx, head, hair]);

  React.useEffect(() => () => {
    parts.crown.dispose();
    parts.brim.dispose();
    parts.seams.forEach((s) => s.dispose());
  }, [parts]);

  const fabric = new THREE.Color(color);
  const glow = fabric.clone().multiplyScalar(0.12);
  const seam = fabric.clone().multiplyScalar(0.8);
  return (
    <group position={parts.at} rotation={[-0.2, 0, 0]}>
      <mesh geometry={parts.crown} scale={parts.scale} castShadow>
        <meshPhysicalMaterial color={fabric} emissive={glow} roughness={0.88} sheen={0.35} sheenColor={fabric} side={THREE.DoubleSide} />
      </mesh>
      {parts.seams.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshStandardMaterial color={seam} roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, parts.scale.y + 0.2, 0]}>
        <sphereGeometry args={[0.7, 16, 10]} />
        <meshPhysicalMaterial color={fabric} emissive={glow} roughness={0.85} />
      </mesh>
      <mesh geometry={parts.brim} position={[0, 0.5, parts.front]} rotation={[0.26, 0, 0]} castShadow>
        <meshPhysicalMaterial color={fabric} emissive={glow} roughness={0.85} sheen={0.3} sheenColor={fabric} />
      </mesh>
    </group>
  );
}
