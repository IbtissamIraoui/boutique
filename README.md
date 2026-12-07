# Maison Atlas — site e-commerce (Next.js + Tailwind + TypeScript)

## Lancer
```bash
npm install
npm run dev   # http://localhost:3000
```

## Structure
- `lib/products.ts` — vos produits (nom, prix en MAD, images). **Modifiez-les ici.**
- `components/ui/product-rail.tsx` — portant interactif de la page d'accueil
- `components/cart-provider.tsx` — panier (sauvegardé dans le navigateur)
- `app/` — pages : accueil, catalogue, fiche produit, panier, commande

## À faire ensuite
- Remplacer les images de démo par vos photos (fond transparent, format portrait 200×310 idéal pour le portant).
- Brancher la commande à un backend (voir le `TODO` dans `app/commande/page.tsx`) et éventuellement un paiement par carte.
