import type { GarmentType } from "@/lib/tryon3d/body-config";

export type Product = {
  id: string;
  name: string;
  price: number; // en MAD
  color: string;
  colorName: string;
  category: "T-shirts" | "Chemises" | "Mailles" | "Sweats";
  description: string;
  details: string[];
  sizes: string[];
  image: string;
  backImage: string;
  /** Photo de profil (portant de la page d'accueil). */
  sideImage?: string;
  /** Silhouette utilisée par le portant. */
  kind?: "tee" | "knit" | "hoodie" | "shirt";
  /** Modèle de vêtement utilisé par l'essayage 3D (voir lib/tryon3d/body-config.ts). */
  garment: GarmentType;
};

const SIZES = ["S", "M", "L", "XL"];
const img = (name: string) => `/images/products/${name}.webp`;

export const PRODUCTS: Product[] = [
  {
    id: "tee-bone", garment: "tshirt", name: "T-shirt épais · Os", price: 480, color: "#EFEBE2", colorName: "Os",
    category: "T-shirts", description: "Coton bio 240 g/m² avec broderie ton sur ton sur la poitrine.",
    details: ["240 g/m²", "Coupe regular", "Broderie ton sur ton"], sizes: SIZES,
    image: img("tee-bone-face"),
    backImage: img("tee-bone-dos"),
    sideImage: img("tee-bone-profil"), kind: "tee",
  },
  {
    id: "tee-noir", garment: "tshirt", name: "T-shirt graphique · Noir", price: 520, color: "#101214", colorName: "Noir",
    category: "T-shirts", description: "T-shirt noir avec logo sérigraphié devant et derrière.",
    details: ["240 g/m²", "Coupe regular", "Sérigraphie"], sizes: SIZES,
    image: img("tee-noir-face"),
    backImage: img("tee-noir-dos"),
    sideImage: img("tee-noir-profil"), kind: "tee",
  },
  {
    id: "oxford-ciel", garment: "shirt", name: "Chemise Oxford · Ciel", price: 740, color: "#A3D3EB", colorName: "Bleu ciel",
    category: "Chemises", description: "Oxford bleu pâle, col boutonné et petite broderie discrète.",
    details: ["Coton Oxford", "Col boutonné", "Poche poitrine"], sizes: SIZES,
    image: img("oxford-ciel-face"),
    backImage: img("oxford-ciel-dos"),
    sideImage: img("oxford-ciel-profil"), kind: "shirt",
  },
  {
    id: "cardigan-olive", garment: "sweater", name: "Cardigan en maille · Olive", price: 960, color: "#758151", colorName: "Olive",
    category: "Mailles", description: "Cardigan en laine épaisse, boutons en bois et finitions côtelées.",
    details: ["Laine d'agneau", "Boutons en bois", "Col V"], sizes: SIZES,
    image: img("cardigan-olive-face"),
    backImage: img("cardigan-olive-dos"),
    sideImage: img("cardigan-olive-profil"), kind: "knit",
  },
  {
    id: "hoodie-chine", garment: "hoodie", name: "Hoodie · Gris chiné", price: 880, color: "#A0A5AB", colorName: "Gris chiné",
    category: "Sweats", description: "Hoodie en molleton gris chiné avec lettrage sur la poitrine.",
    details: ["Molleton 400 g/m²", "Poche kangourou", "Impression poitrine"], sizes: SIZES,
    image: img("hoodie-chine-face"),
    backImage: img("hoodie-chine-dos"),
    sideImage: img("hoodie-chine-profil"), kind: "hoodie",
  },
  {
    id: "sweat-lilas", garment: "sweater", name: "Sweat col rond · Lilas", price: 780, color: "#CCB2E0", colorName: "Lilas",
    category: "Sweats", description: "Sweat lilas doux avec impression en relief.",
    details: ["Molleton 400 g/m²", "Finitions côtelées", "Impression puff"], sizes: SIZES,
    image: img("sweat-lilas-face"),
    backImage: img("sweat-lilas-dos"),
    sideImage: img("sweat-lilas-profil"), kind: "knit",
  },
  {
    id: "polo-foret", garment: "tshirt", name: "Polo piqué · Forêt", price: 620, color: "#185B37", colorName: "Vert forêt",
    category: "T-shirts", description: "Polo piqué vert forêt avec broderie couleur os.",
    details: ["Maille piquée", "Patte à 2 boutons", "Brodé"], sizes: SIZES,
    image: img("polo-foret-face"),
    backImage: img("polo-foret-dos"),
    sideImage: img("polo-foret-profil"), kind: "tee",
  },
  {
    id: "henley-brique", garment: "sweater", name: "Henley · Brique", price: 560, color: "#B05139", colorName: "Brique",
    category: "Mailles", description: "Henley brique à trois boutons, agréable dès le premier jour.",
    details: ["Coton flammé", "3 boutons", "Manches longues"], sizes: SIZES,
    image: img("henley-brique-face"),
    backImage: img("henley-brique-dos"),
    sideImage: img("henley-brique-profil"), kind: "knit",
  },
];

export const getProduct = (id: string) => PRODUCTS.find((p) => p.id === id);

export const formatPrice = (n: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(n);

/** Livraison : offerte à partir de FREE_SHIPPING_FROM, sinon SHIPPING_FEE (en MAD). */
export const FREE_SHIPPING_FROM = 800;
export const SHIPPING_FEE = 40;
export const shippingFor = (subtotal: number) => (subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_FEE);

/** Quantité maximale d'un même article (même taille) par commande. */
export const MAX_QTY = 20;
