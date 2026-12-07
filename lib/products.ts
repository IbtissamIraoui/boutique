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
};

const SIZES = ["S", "M", "L", "XL"];
const cdn = (p: string) => `https://cdn.21st.dev/assets/mirror/${p}.webp`;

export const PRODUCTS: Product[] = [
  {
    id: "tee-bone", name: "T-shirt épais · Os", price: 480, color: "#EFEBE2", colorName: "Os",
    category: "T-shirts", description: "Coton bio 240 g/m² avec broderie ton sur ton sur la poitrine.",
    details: ["240 g/m²", "Coupe regular", "Broderie ton sur ton"], sizes: SIZES,
    image: cdn("14/1485bf44725b18fcdba71bfae54d67d648ab3bff4b24215a042c0cc4c895a2e6"),
    backImage: cdn("69/69937e656430ae33d950303e0d53051273e5b02189750ef1e7429ec4bbf95e20"),
  },
  {
    id: "tee-noir", name: "T-shirt graphique · Noir", price: 520, color: "#101214", colorName: "Noir",
    category: "T-shirts", description: "T-shirt noir avec logo sérigraphié devant et derrière.",
    details: ["240 g/m²", "Coupe regular", "Sérigraphie"], sizes: SIZES,
    image: cdn("d7/d769f183472d0fd98a7aff2a643593748cd36ef9da1497d9bf6f0d87d1025a9b"),
    backImage: cdn("fe/fec6f7e96b198cc5b9aad333ca2c4c10968a746d87f6dc11d9c118607b509058"),
  },
  {
    id: "oxford-ciel", name: "Chemise Oxford · Ciel", price: 740, color: "#A3D3EB", colorName: "Bleu ciel",
    category: "Chemises", description: "Oxford bleu pâle, col boutonné et petite broderie discrète.",
    details: ["Coton Oxford", "Col boutonné", "Poche poitrine"], sizes: SIZES,
    image: cdn("47/470a7723cef068f81e8a4c09d1ab3f8630c61b734c2168b10f3858e45efbf31f"),
    backImage: cdn("9b/9be14e5dce879756775677e2d82dadc2ad9a1690b7df2f82de360cb3600d0ee5"),
  },
  {
    id: "cardigan-olive", name: "Cardigan en maille · Olive", price: 960, color: "#758151", colorName: "Olive",
    category: "Mailles", description: "Cardigan en laine épaisse, boutons en bois et finitions côtelées.",
    details: ["Laine d'agneau", "Boutons en bois", "Col V"], sizes: SIZES,
    image: cdn("58/581b13c5ca241c653dc94d2c8048c92a60f022cfbaaf153261076d3a6655827e"),
    backImage: cdn("d9/d9178d906d37268565cf10af3431aee543aacfc73610f7fa7b0fa4758c498cb3"),
  },
  {
    id: "hoodie-chine", name: "Hoodie · Gris chiné", price: 880, color: "#A0A5AB", colorName: "Gris chiné",
    category: "Sweats", description: "Hoodie en molleton gris chiné avec lettrage sur la poitrine.",
    details: ["Molleton 400 g/m²", "Poche kangourou", "Impression poitrine"], sizes: SIZES,
    image: cdn("51/51750ba098dd622df46695bca781b3f0ec336a36b93b070e638cc04455def6d6"),
    backImage: cdn("e7/e75c4ac8fb7f14caae756338a31f81f1437bb312b78e0d7d906e9f956e7968fa"),
  },
  {
    id: "sweat-lilas", name: "Sweat col rond · Lilas", price: 780, color: "#CCB2E0", colorName: "Lilas",
    category: "Sweats", description: "Sweat lilas doux avec impression en relief.",
    details: ["Molleton 400 g/m²", "Finitions côtelées", "Impression puff"], sizes: SIZES,
    image: cdn("8e/8e38660e2add9637c27846d9b8d620f2abb228a5a153ccfd7b1c808b6845e1f8"),
    backImage: cdn("b9/b9214a6e009ce4b3044595a51ea010c299135bab5b26775c43d7175c86e77898"),
  },
  {
    id: "polo-foret", name: "Polo piqué · Forêt", price: 620, color: "#185B37", colorName: "Vert forêt",
    category: "T-shirts", description: "Polo piqué vert forêt avec broderie couleur os.",
    details: ["Maille piquée", "Patte à 2 boutons", "Brodé"], sizes: SIZES,
    image: cdn("19/19fe43cb681195ae227e3164088d86a07a1b6e33cc54c6e35637374736a16894"),
    backImage: cdn("e0/e095182b1a7f04e600c5662aa871b4c055c294b152586817d84e312c22f744cf"),
  },
  {
    id: "henley-brique", name: "Henley · Brique", price: 560, color: "#B05139", colorName: "Brique",
    category: "Mailles", description: "Henley brique à trois boutons, agréable dès le premier jour.",
    details: ["Coton flammé", "3 boutons", "Manches longues"], sizes: SIZES,
    image: cdn("84/84aa4b0e21ed11fcbc083647a607b94ee3a6c21cb66c114cfb1dad0792c15499"),
    backImage: cdn("01/01c299df56a29afca8dad4a64858bd506667338bfbd0435118e6c3698c7881b3"),
  },
];

export const getProduct = (id: string) => PRODUCTS.find((p) => p.id === id);

export const formatPrice = (n: number) =>
  new Intl.NumberFormat("fr-MA", { style: "currency", currency: "MAD", maximumFractionDigits: 0 }).format(n);
