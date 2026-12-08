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
    id: "oxford-ciel", garment: "shirt", name: "Chemise Oxford · Ciel", price: 740, color: "#A3D3EB", colorName: "Bleu ciel",
    category: "Chemises", description: "Oxford bleu pâle, col boutonné et petite broderie discrète.",
    details: ["Coton Oxford", "Col boutonné", "Poche poitrine"], sizes: SIZES,
    image: cdn("47/470a7723cef068f81e8a4c09d1ab3f8630c61b734c2168b10f3858e45efbf31f"),
    backImage: cdn("9b/9be14e5dce879756775677e2d82dadc2ad9a1690b7df2f82de360cb3600d0ee5"),
    sideImage: cdn("59/5984d5ca60fd1aeee7e688ec33c2219a1c537fcde90d2accab813c13985f8632"), kind: "shirt",
  },
  {
    id: "cardigan-olive", garment: "sweater", name: "Cardigan en maille · Olive", price: 960, color: "#758151", colorName: "Olive",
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
    id: "polo-foret", garment: "tshirt", name: "Polo piqué · Forêt", price: 620, color: "#185B37", colorName: "Vert forêt",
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
];

export const getProduct = (id: string) => PRODUCTS.find((p) => p.id === id);

export const formatPrice = (n: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(n);
