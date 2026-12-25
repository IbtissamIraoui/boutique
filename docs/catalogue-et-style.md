# Catalogue et identité visuelle

Pour modifier les articles, les photos ou les couleurs de la boutique. Cabine 3D : [`essayage-3d.md`](essayage-3d.md).

## Catalogue

- `lib/products.ts` — vos produits (nom, prix en MAD, images). **Modifiez-les ici.**
  - Rayons (`DEPARTMENTS`) : Hauts (T-shirts, Chemises, Mailles, Sweats), Pantalons, Casquettes, Chaussures. Lien direct : `/catalogue?rayon=pantalons`.
  - Tailles : `S`–`XL` pour les hauts, `38`–`46` pour les pantalons, pointures `39`–`45`, `Unique` pour les casquettes. La commande refuse une taille qui n'existe pas pour l'article.
  - Tous les articles s'essaient dans la cabine 3D. Pour un haut, le champ `garment` choisit la coupe du vêtement.
  - Après avoir ajouté un article, lancez `npm run db:seed` pour le créer en base : sinon la commande le refuse (« Article indisponible »).
- Photos des pantalons, casquettes et chaussures : [Unsplash](https://unsplash.com/fr/licence) (licence gratuite, usage commercial autorisé), chargées depuis `images.unsplash.com` (helper `photo()` dans `lib/products.ts`). Remplacez-les par vos propres photos quand vous les aurez.

## Où trouver le code

- `components/ui/product-rail.tsx` — portant interactif de la page d'accueil
- `components/cart-provider.tsx` — panier (sauvegardé dans le navigateur)
- `app/` — pages : accueil, catalogue, fiche produit, panier, commande, compte
- `app/api/` — API (auth, produits, commandes, santé, métriques)
- `lib/server/` — base de données (Prisma), authentification, métriques
- `prisma/` — schéma, migrations et données de départ
- `tests/` — tests Vitest

## Identité visuelle

- Couleurs, titres, boutons (`btn-achat`, `btn-second`, `btn-laiton`), champs (`champ`), mur (`mur`) et zellige : `app/globals.css`. Changer une couleur dans `@theme` la change sur tout le site.
- Niche en arc : `components/ui/niche.tsx`. Avatars détourés de l'accueil et de la connexion : `public/images/`.

## À faire ensuite

- Remplacer les images de démo par vos photos (fond transparent, format portrait 200×310 idéal pour le portant).
- Brancher un paiement par carte.
