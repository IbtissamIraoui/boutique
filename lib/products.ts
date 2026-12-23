import type { GarmentType } from "@/lib/tryon3d/body-config";
import type { CollarStyle } from "@/lib/tryon3d/collar";
import type { Weave } from "@/lib/tryon3d/surface";

export type Product = {
  id: string;
  name: string;
  price: number; // en MAD
  color: string;
  colorName: string;
  category: Category;
  description: string;
  details: string[];
  sizes: string[];
  image: string;
  /** Vue de dos ; absente, la photo principale sert pour les deux vues. */
  backImage?: string;
  /** Point de cadrage des photos (CSS object-position), quand l'article n'est pas centré. */
  focus?: string;
  /** Photo de profil (portant de la page d'accueil). */
  sideImage?: string;
  /** Silhouette utilisée par le portant. */
  kind?: "tee" | "knit" | "hoodie" | "shirt";
  /** Modèle de vêtement utilisé par l'essayage 3D (voir lib/tryon3d/body-config.ts). Absent : pas d'essayage. */
  garment?: GarmentType;
  /** Tissu montré en cabine, s'il diffère de l'habituel pour ce vêtement (ex. un cardigan en maille). */
  weave?: Weave;
  /** Col modélisé en 3D dans la cabine. */
  collar?: CollarStyle;
};

/** Rayons de la boutique, chacun regroupant une ou plusieurs catégories. */
export const DEPARTMENTS = [
  { id: "hauts", label: "Hauts", categories: ["T-shirts", "Chemises", "Mailles", "Sweats"] },
  { id: "pantalons", label: "Pantalons", categories: ["Pantalons"] },
  { id: "casquettes", label: "Casquettes", categories: ["Casquettes"] },
  { id: "chaussures", label: "Chaussures", categories: ["Chaussures"] },
] as const;

export type Department = (typeof DEPARTMENTS)[number];
export type DepartmentId = Department["id"];
export type Category = Department["categories"][number];

export const getDepartment = (id: string | undefined) => DEPARTMENTS.find((d) => d.id === id);
export const departmentOf = (category: Category) =>
  DEPARTMENTS.find((d) => (d.categories as readonly string[]).includes(category))!;

/** Libellé du choix de taille selon le type d'article. */
export const sizeLabel = (p: Product) =>
  p.category === "Chaussures" ? "Pointure" : p.sizes.length === 1 ? "Taille unique" : "Taille";

/** Vraie photo (avec décor) plutôt qu'un détourage sur fond transparent : elle remplit le cadre. */
/** Nom pour l'affichage : en cas de retour à la ligne, le point reste avec le premier mot. */
export const displayName = (p: Product) => p.name.replace(" · ", "\u00a0· ");

export const isPhoto = (p: Product) => p.image.startsWith("https://images.unsplash.com/");

/** Libellés des deux vues de la fiche produit. */
export const viewLabels = (p: Product): [string, string] =>
  p.category === "Chaussures" ? ["Profil", "Arrière"] : ["Face", "Dos"];

const SIZES = ["S", "M", "L", "XL"];
const PANTS = ["38", "40", "42", "44", "46"];
const SHOES = ["39", "40", "41", "42", "43", "44", "45"];
const ONE_SIZE = ["Unique"];
/** Photo Unsplash (licence gratuite, usage commercial autorisé : https://unsplash.com/fr/licence). */
const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=900&q=80&auto=format`;
const photo = (id: string) => ({ image: unsplash(id) });
const cdn = (p: string) => `/cdn/assets/mirror/${p}.webp`;

export const PRODUCTS: Product[] = [
  {
    id: "tee-bone", garment: "tshirt", name: "T-shirt épais · Os", price: 480, color: "#EFEBE2", colorName: "Os",
    category: "T-shirts", description: "Coton bio 240 g/m² avec broderie ton sur ton sur la poitrine.",
    details: ["240 g/m²", "Coupe regular", "Broderie ton sur ton"], sizes: SIZES,
    image: cdn("14/1485bf44725b18fcdba71bfae54d67d648ab3bff4b24215a042c0cc4c895a2e6"),
    backImage: cdn("69/69937e656430ae33d950303e0d53051273e5b02189750ef1e7429ec4bbf95e20"),
    sideImage: cdn("83/838468c32f16b4acba62e4601276737411156052444712ff2534fefe994a7bed"), kind: "tee",
  },
  {
    id: "tee-noir", garment: "tshirt", name: "T-shirt graphique · Noir", price: 520, color: "#101214", colorName: "Noir",
    category: "T-shirts", description: "T-shirt noir avec logo sérigraphié devant et derrière.",
    details: ["240 g/m²", "Coupe regular", "Sérigraphie"], sizes: SIZES,
    image: cdn("d7/d769f183472d0fd98a7aff2a643593748cd36ef9da1497d9bf6f0d87d1025a9b"),
    backImage: cdn("fe/fec6f7e96b198cc5b9aad333ca2c4c10968a746d87f6dc11d9c118607b509058"),
    sideImage: cdn("b3/b3b6984ea94b8b8cd19fb15387e89dca457ac0f947115c2a54a33217e4fb4571"), kind: "tee",
  },
  {
    id: "oxford-ciel", garment: "shirt", collar: "chemise", name: "Chemise Oxford · Ciel", price: 740, color: "#A3D3EB", colorName: "Bleu ciel",
    category: "Chemises", description: "Oxford bleu pâle, col boutonné et petite broderie discrète.",
    details: ["Coton Oxford", "Col boutonné", "Poche poitrine"], sizes: SIZES,
    image: cdn("47/470a7723cef068f81e8a4c09d1ab3f8630c61b734c2168b10f3858e45efbf31f"),
    backImage: cdn("9b/9be14e5dce879756775677e2d82dadc2ad9a1690b7df2f82de360cb3600d0ee5"),
    sideImage: cdn("59/5984d5ca60fd1aeee7e688ec33c2219a1c537fcde90d2accab813c13985f8632"), kind: "shirt",
  },
  {
    id: "cardigan-olive", garment: "sweater", weave: "maille", name: "Cardigan en maille · Olive", price: 960, color: "#758151", colorName: "Olive",
    category: "Mailles", description: "Cardigan en laine épaisse, boutons en bois et finitions côtelées.",
    details: ["Laine d'agneau", "Boutons en bois", "Col V"], sizes: SIZES,
    image: cdn("58/581b13c5ca241c653dc94d2c8048c92a60f022cfbaaf153261076d3a6655827e"),
    backImage: cdn("d9/d9178d906d37268565cf10af3431aee543aacfc73610f7fa7b0fa4758c498cb3"),
    sideImage: cdn("de/dee1c529600e0460413f1a9b07a29bedb7ea7dc96181fce5d9d6501231e6e45d"), kind: "knit",
  },
  {
    id: "hoodie-chine", garment: "hoodie", name: "Hoodie · Gris chiné", price: 880, color: "#A0A5AB", colorName: "Gris chiné",
    category: "Sweats", description: "Hoodie en molleton gris chiné avec lettrage sur la poitrine.",
    details: ["Molleton 400 g/m²", "Poche kangourou", "Impression poitrine"], sizes: SIZES,
    image: cdn("51/51750ba098dd622df46695bca781b3f0ec336a36b93b070e638cc04455def6d6"),
    backImage: cdn("e7/e75c4ac8fb7f14caae756338a31f81f1437bb312b78e0d7d906e9f956e7968fa"),
    sideImage: cdn("a2/a2eb2463d52146c341ede6bb9f6067e917a23eb29b7b1d1d4c40ac084a01c7ce"), kind: "hoodie",
  },
  {
    id: "sweat-lilas", garment: "sweater", name: "Sweat col rond · Lilas", price: 780, color: "#CCB2E0", colorName: "Lilas",
    category: "Sweats", description: "Sweat lilas doux avec impression en relief.",
    details: ["Molleton 400 g/m²", "Finitions côtelées", "Impression puff"], sizes: SIZES,
    image: cdn("8e/8e38660e2add9637c27846d9b8d620f2abb228a5a153ccfd7b1c808b6845e1f8"),
    backImage: cdn("b9/b9214a6e009ce4b3044595a51ea010c299135bab5b26775c43d7175c86e77898"),
    sideImage: cdn("59/591872e42b483c43c1cd08a3ac4d7d40c0b5fa2bc585a36096faded2e696e84e"), kind: "knit",
  },
  {
    id: "polo-foret", garment: "tshirt", collar: "polo", name: "Polo piqué · Forêt", price: 620, color: "#185B37", colorName: "Vert forêt",
    category: "T-shirts", description: "Polo piqué vert forêt avec broderie couleur os.",
    details: ["Maille piquée", "Patte à 2 boutons", "Brodé"], sizes: SIZES,
    image: cdn("19/19fe43cb681195ae227e3164088d86a07a1b6e33cc54c6e35637374736a16894"),
    backImage: cdn("e0/e095182b1a7f04e600c5662aa871b4c055c294b152586817d84e312c22f744cf"),
    sideImage: cdn("00/005a8e10be234bc40917f3153208b8196ba1610c53c987e39942da1f4a7cd808"), kind: "tee",
  },
  {
    id: "henley-brique", garment: "sweater", name: "Henley · Brique", price: 560, color: "#B05139", colorName: "Brique",
    category: "Mailles", description: "Henley brique à trois boutons, agréable dès le premier jour.",
    details: ["Coton flammé", "3 boutons", "Manches longues"], sizes: SIZES,
    image: cdn("84/84aa4b0e21ed11fcbc083647a607b94ee3a6c21cb66c114cfb1dad0792c15499"),
    backImage: cdn("01/01c299df56a29afca8dad4a64858bd506667338bfbd0435118e6c3698c7881b3"),
    sideImage: cdn("9c/9ca38eeb156aae7d199d3c1ffb7947e395f77d1f094eea006c1b5fbb22352b4e"), kind: "knit",
  },

  // Pantalons — tailles européennes (tour de taille).
  {
    id: "jean-brut", name: "Jean droit · Brut", price: 690, color: "#2B3F63", colorName: "Indigo brut",
    category: "Pantalons", description: "Denim brut, coupe droite et revers à l'ourlet.",
    details: ["Denim 13 oz", "Coupe droite", "5 poches"], sizes: PANTS,
    ...photo("1714143164072-7646ef5cb24d"), backImage: unsplash("1714143136385-c449be6760f6"),
  },
  {
    id: "jean-noir", name: "Jean slim · Noir", price: 690, color: "#1A1A1C", colorName: "Noir",
    category: "Pantalons", description: "Jean noir délavé, coupe slim et jambe fuselée.",
    details: ["Denim stretch", "Coupe slim", "5 poches"], sizes: PANTS, ...photo("1718252540511-e958742e4165"),
  },
  {
    id: "cargo-creme", name: "Pantalon cargo · Crème", price: 640, color: "#E9DFCB", colorName: "Crème",
    category: "Pantalons", description: "Cargo en toile de coton, poches à rabat et taille haute.",
    details: ["Toile de coton", "Poches cargo", "Taille haute"], sizes: PANTS, ...photo("1789110853502-c92e0bde13d4"),
  },
  {
    id: "jogger-gris", name: "Jogger molleton · Gris chiné", price: 520, color: "#B9BBBD", colorName: "Gris chiné",
    category: "Pantalons", description: "Jogger en molleton gratté, taille élastique et chevilles resserrées.",
    details: ["Molleton 400 g/m²", "Taille élastique", "Bas resserrés"], sizes: PANTS, ...photo("1789110520164-2389992e5d0f"),
  },

  // Casquettes — taille unique réglable.
  {
    id: "casquette-trucker", name: "Casquette trucker · Blanc", price: 260, color: "#F2F2F0", colorName: "Blanc",
    category: "Casquettes", description: "Casquette trucker, devant en mousse et arrière en filet respirant.",
    details: ["Filet respirant", "Visière courbe", "Pression réglable"], sizes: ONE_SIZE, ...photo("1588850561407-ed78c282e89b"),
  },
  {
    id: "casquette-delavee", name: "Casquette délavée · Anthracite", price: 290, color: "#4A4D55", colorName: "Anthracite",
    category: "Casquettes", description: "Casquette en coton délavé pour un aspect patiné, visière souple.",
    details: ["Coton délavé", "6 pans", "Patte réglable"], sizes: ONE_SIZE, ...photo("1521369909029-2afed882baee"),
  },
  {
    id: "casquette-moutarde", name: "Casquette baseball · Moutarde", price: 280, color: "#E9A92B", colorName: "Moutarde",
    category: "Casquettes", description: "Casquette baseball en sergé de coton, couleur soleil.",
    details: ["Sergé de coton", "Œillets brodés", "Patte réglable"], sizes: ONE_SIZE, ...photo("1645266729222-17cd32e06fd0"), focus: "78% 80%",
  },

  // Chaussures — pointures européennes.
  {
    id: "sneaker-blanc", name: "Sneaker cuir · Blanc", price: 890, color: "#F4F1EA", colorName: "Blanc",
    category: "Chaussures", description: "Sneaker basse en cuir lisse, lignes épurées et semelle cousue.",
    details: ["Cuir pleine fleur", "Semelle caoutchouc", "Doublure cuir"], sizes: SHOES, ...photo("1636262900147-fb56689b61c5"),
  },
  {
    id: "sneaker-daim", name: "Sneaker daim · Sable", price: 940, color: "#C9A37E", colorName: "Sable",
    category: "Chaussures", description: "Sneaker en daim sable et cuir blanc, semelle légère.",
    details: ["Daim et cuir", "Semelle légère", "Lacets coton"], sizes: SHOES, ...photo("1603808033176-9d134e6f2c74"), focus: "50% 20%",
  },
  {
    id: "derby-cognac", name: "Derby cuir · Cognac", price: 1290, color: "#8B4A24", colorName: "Cognac",
    category: "Chaussures", description: "Derby en cuir patiné, montage cousu et semelle gomme.",
    details: ["Cuir patiné", "Montage cousu", "Semelle gomme"], sizes: SHOES, ...photo("1625357165350-bdbcb6d7d524"),
  },
  {
    id: "richelieu-brun", name: "Richelieu fleuri · Brun", price: 1390, color: "#7A4320", colorName: "Brun",
    category: "Chaussures", description: "Richelieu à bout fleuri en cuir brun, pour les grandes occasions.",
    details: ["Cuir de veau", "Bout fleuri", "Semelle cuir"], sizes: SHOES, ...photo("1603191659812-ee978eeeef76"),
  },
];

/**
 * Cabine 3D : chaque article occupe un emplacement de la tenue.
 * Les hauts (modèle 3D selon `garment`), le pantalon et les chaussures (recolorés sur l'avatar), la casquette (posée sur la tête).
 */
export type Slot = "top" | "bottom" | "cap" | "shoes";
const SLOTS: Record<DepartmentId, Slot> = { hauts: "top", pantalons: "bottom", casquettes: "cap", chaussures: "shoes" };
export const slotOf = (p: Product): Slot => SLOTS[departmentOf(p.category).id];

/** Hauts essayables : ils fixent la coupe du buste de l'avatar. */
export type TryOnProduct = Product & { garment: GarmentType };
export const TRY_ON_PRODUCTS = PRODUCTS.filter((p): p is TryOnProduct => p.garment !== undefined);

/** Taille proposée par défaut : M, sinon la taille du milieu (42 pour un pantalon ou une chaussure). */
export const defaultSize = (p: Product) => (p.sizes.includes("M") ? "M" : p.sizes[Math.floor(p.sizes.length / 2)]!);

export const getProduct = (id: string) => PRODUCTS.find((p) => p.id === id);

export const formatPrice = (n: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(n);
