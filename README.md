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
- `lib/orders.ts` + `app/api/commande/route.ts` — validation et enregistrement des commandes
- `app/` — pages : accueil, catalogue, fiche produit, panier, commande

## À faire ensuite
- Remplacer les images de démo par vos photos (fond transparent, format portrait 200×310 idéal pour le portant). Elles sont dans `public/images/products/`, nommées `<id>-face.webp`, `<id>-dos.webp` et `<id>-profil.webp` : remplacez un fichier en gardant le même nom.
- Ajouter un paiement par carte (CMI, Stripe…).

## Commandes

Le formulaire `/commande` envoie la commande à `POST /api/commande`. Le serveur vérifie les champs
(téléphone marocain, e-mail, code postal), relit les prix dans `lib/products.ts` (ceux du navigateur sont ignorés),
calcule la livraison puis enregistre la commande dans **`data/commandes.json`** avec une référence `CMD-AAAAMMJJ-XXXXXX`.

- Ce fichier contient des données clients : il est exclu de git (`.gitignore`). Sauvegardez-le.
- Il convient à un serveur classique (`npm run build && npm start`). Sur un hébergement sans disque
  persistant (Vercel…), remplacez `readOrders` et `saveOrders` dans `lib/orders.ts` par une base de données.

## Espace admin (`/admin/commandes`)

Liste des commandes (les plus récentes en premier), filtres par statut, liens appel / WhatsApp,
et changement de statut : Nouvelle → Confirmée → Expédiée → Livrée (ou Annulée).

1. Copiez `.env.example` en `.env.local` et choisissez un mot de passe dans `ADMIN_PASSWORD` (8 caractères minimum).
2. Relancez le serveur, ouvrez `/admin` : le navigateur demande un identifiant (n'importe lequel) et ce mot de passe.

Sans `ADMIN_PASSWORD`, l'espace admin est désactivé. La protection est faite par `proxy.ts` et revérifiée
dans la page et dans l'API (`lib/admin-auth.ts`). En production, servez le site en **HTTPS** : sinon le mot de passe
circule en clair.

## Essayage 3D (`/essayage`)

Mannequin et vêtements entièrement générés en code avec three.js (aucun modèle 3D téléchargé, donc aucune question de licence).
Lien direct vers un article : `/essayage?product=<id>`.

- `lib/tryon3d/body-config.ts` : proportions et réglages (le seul fichier à modifier pour ajuster le rendu).
- `lib/tryon3d/geometry.ts` : profils du buste et des membres (LatheGeometry), sculpture, textures de tissu.
- `components/tryon3d/` : `mannequin.tsx`, `garment.tsx`, `scene.tsx` (lumière, ombre, contrôles), `controls-panel.tsx`, `studio.tsx` (état de la page, repli sans WebGL).

### Ajuster les proportions du mannequin

Dans `BODIES` (`femme`, `homme`), toutes les valeurs sont en mètres :
- hauteurs : `legLength`, `hipRise`, `hipToWaist`, `waistToChest`, `chestToShoulder`, `neckLength` ;
- demi-largeurs : `hips`, `waist`, `chest`, `shoulderWidth`, `neck`, `head` ;
- `depth` : profondeur du buste en proportion de la largeur ; `bust` et `glutes` : reliefs avant et arrière ;
- bras et jambes : longueurs (`upperArm`, `forearm`), rayons (`armTop`, `elbow`, `wrist`, `thighTop`, `knee`, `ankle`), pose (`armSpread`, `elbowBend`).

`BODY_SIZES` règle la silhouette S/M/L (facteurs de largeur et de hauteur).
`EASE` règle l'aisance des vêtements : une taille au-dessus de la silhouette flotte, une taille en dessous serre.

### Ajouter un type de vêtement

1. Ajoutez le nom à `GarmentType` et une entrée dans `GARMENTS` (`body-config.ts`) : longueur (`hemDrop`), manches `short`/`long`, col `crew`/`shirt`/`hood`, `ribbed`, `extraEase`, `buttons`, `pocket`.
2. Si le modèle a besoin d'une pièce nouvelle (une poche poitrine, par exemple), ajoutez-la dans `buildTorso` ou `buildSleeve` (`components/tryon3d/garment.tsx`). Pour une pièce posée sur le corps, utilisez `garmentProfile` + `garmentGeometry` ; pour un détail placé sur la surface, `surfacePoint`.
3. Donnez ce type au champ `garment` des produits concernés dans `lib/products.ts`.
