import * as THREE from "three";
import type { GarmentType } from "./body-config";
import { Kind, LegKind, type GarmentMask, type LegsMask } from "./recolor";

/** Motifs de tissu dessinés par le shader (numéros lus par `uWeave`). */
export const WEAVES = { jersey: 0, oxford: 1, maille: 2, molleton: 3 } as const;
export type Weave = keyof typeof WEAVES;

/** Tissu habituel de chaque vêtement ; un article peut préciser le sien (`weave` dans lib/products.ts). */
export const WEAVE_OF: Record<GarmentType, Weave> = { tshirt: "jersey", shirt: "oxford", sweater: "molleton", hoodie: "molleton" };

const ZONE_SIZE = 1024;

/**
 * Carte des matières du corps : rouge = haut, vert = pantalon, bleu = chaussures, noir = peau.
 * Permet de donner au tissu, au denim et à la peau un rendu différent alors qu'ils partagent une texture.
 */
export function zoneTexture(garment: GarmentMask, legs: LegsMask, size: number) {
  const n = Math.min(ZONE_SIZE, size), step = size / n;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    // Première ligne = bas de la texture (repère WebGL).
    const sy = Math.floor((n - 1 - y) * step) * size;
    for (let x = 0; x < n; x++) {
      const s = sy + Math.floor(x * step), p = (y * n + x) * 4;
      if (garment.kind[s] !== Kind.Other) data[p] = 255;
      else if (legs.kind[s] === LegKind.Pants) data[p + 1] = 255;
      else if (legs.kind[s] === LegKind.Shoes) data[p + 2] = 255;
      data[p + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/**
 * Peau : la lumière traverse légèrement la chair, ce qui rougit le passage de la lumière à l'ombre.
 * Sans cela, la peau ressemble à du plastique.
 */
const SKIN_LIGHT = /* glsl */ `
#if NUM_DIR_LIGHTS > 0
  float skinNdl = dot(normal, directionalLights[0].direction);
  vec3 skinGlow = vec3(0.42, 0.11, 0.05) * exp(-pow((skinNdl - 0.08) / 0.32, 2.0));
  reflectedLight.directDiffuse += skinAmount * skinGlow * diffuseColor.rgb * directionalLights[0].color * 0.22;
#endif
`;

export function skinShader(material: THREE.MeshPhysicalMaterial) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <lights_fragment_end>",
      `#include <lights_fragment_end>\n  float skinAmount = 1.0;\n${SKIN_LIGHT}`,
    );
  };
  material.customProgramCacheKey = () => "skin";
}

/** Relief du tissu, en hauteur (0–1). `p` est en « centimètres » sur le vêtement. */
const FABRIC_PARS = /* glsl */ `
uniform sampler2D uZones;
uniform int uWeave;
float fabHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fabNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fabHash(i), fabHash(i + vec2(1, 0)), f.x), mix(fabHash(i + vec2(0, 1)), fabHash(i + vec2(1, 1)), f.x), f.y);
}
// Le motif s'efface quand il devient plus fin qu'un pixel : pas de moiré de loin.
float fabFade(vec2 q) { return 1.0 - smoothstep(0.12, 0.34, max(length(dFdx(q)), length(dFdy(q)))); }
float topHeight(vec2 p) {
  if (uWeave == 1) { // oxford : damier de fils
    vec2 q = p * 4.0;
    return 0.5 + 0.5 * sin(q.x * 6.2832) * sin(q.y * 6.2832) * fabFade(q);
  }
  if (uWeave == 2) { // maille : colonnes de mailles en V
    vec2 q = vec2(p.x * 1.1, p.y * 1.5 + abs(fract(p.x * 1.1) - 0.5) * 0.9);
    float col = 1.0 - pow(abs(fract(q.x) - 0.5) * 2.0, 2.5);
    float row = 0.5 + 0.5 * sin(q.y * 6.2832);
    return mix(0.5, col * (0.65 + 0.35 * row), fabFade(q));
  }
  if (uWeave == 3) { // molleton chiné
    vec2 q = p * 3.0;
    return mix(0.5, 0.55 * fabNoise(q) + 0.45 * fabNoise(q * vec2(5.0, 1.6)), fabFade(q));
  }
  vec2 q = p * vec2(5.0, 3.2); // jersey : fines côtes verticales
  return 0.5 + (0.28 * sin(q.x * 6.2832) + 0.3 * (fabNoise(q * 0.8) - 0.5)) * fabFade(q);
}
float denimHeight(vec2 p) { // sergé : côtes en diagonale
  vec2 q = vec2((p.x + p.y) * 3.2, (p.x - p.y) * 1.2);
  return 0.5 + (0.38 * sin(q.x * 6.2832) + 0.3 * (fabNoise(q) - 0.5)) * fabFade(q);
}
vec3 fabBump(vec3 pos, vec3 n, float h, float amount) {
  vec3 dx = dFdx(pos), dy = dFdy(pos);
  vec3 r1 = cross(dy, n), r2 = cross(n, dx);
  float det = dot(dx, r1);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * amount;
  return normalize(abs(det) * n - g);
}
`;

export type BodyUniforms = {
  uEase: { value: number };
  uZones: { value: THREE.Texture | null };
  uWeave: { value: number };
};

/**
 * Matière du corps habillé :
 * - ampleur : avant le squelette, chaque sommet est poussé de `aEase` × `uEase` cm (tête et cheveux : 0) ;
 * - relief propre à chaque tissu, denim pour le pantalon, peau satinée pour les bras et les mains.
 */
export function bodyShader(material: THREE.MeshPhysicalMaterial): BodyUniforms {
  const uniforms: BodyUniforms = { uEase: { value: 0 }, uZones: { value: null }, uWeave: { value: 0 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = "uniform float uEase;\nattribute vec3 aEase;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  transformed += aEase * uEase;",
    );
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${FABRIC_PARS}`)
      .replace("#include <map_fragment>", /* glsl */ `#include <map_fragment>
  vec3 zone = texture2D(uZones, vMapUv).rgb;
  float skinAmount = 1.0 - clamp(zone.r + zone.g + zone.b, 0.0, 1.0);
  vec2 cloth = vMapUv * 160.0; // la texture couvre environ 160 cm de tissu
  float hTop = topHeight(cloth), hDenim = denimHeight(cloth);
  float relief = zone.r * (hTop - 0.5) * (uWeave == 2 ? 0.3 : uWeave == 3 ? 0.16 : 0.07) + zone.g * (hDenim - 0.5) * 0.1;
  diffuseColor.rgb *= 1.0 + relief;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.5, skinAmount);")
      .replace("#include <normal_fragment_maps>", /* glsl */ `#include <normal_fragment_maps>
  normal = fabBump(-vViewPosition, normal, zone.r * hTop * (uWeave == 2 ? 0.0018 : 0.0004) + zone.g * hDenim * 0.0003, 1.0);`)
      // Le velouté du tissu ne doit pas teinter la peau ni le pantalon.
      .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n#ifdef USE_SHEEN\n  material.sheenColor *= zone.r;\n#endif")
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>\n${SKIN_LIGHT}`);
  };
  material.customProgramCacheKey = () => "body-fabric";
  return uniforms;
}
