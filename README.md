# Maison Atlas — site e-commerce (Next.js + Tailwind + TypeScript)

## Lancer en local

Prérequis : Node.js 20+ et PostgreSQL 15+.

```bash
npm install
cp .env.example .env          # puis adapter DATABASE_URL et AUTH_SECRET
npx prisma migrate dev        # crée les tables
npm run db:seed               # copie le catalogue dans la base
npm run dev                   # http://localhost:3000
```

| Commande | Rôle |
|---|---|
| `npm test` | tests unitaires et API (Vitest, rapport JUnit dans `reports/`) |
| `npm run test:coverage` | couverture (`coverage/lcov.info`, pour SonarQube) |
| `npm run typecheck` | vérification TypeScript |
| `npm run lint` | analyse ESLint (règles Next.js + TypeScript) |
| `npm run build` | build de production |
| `npm run db:deploy` | applique les migrations (production / CI) |

## Backend

| Route | Rôle |
|---|---|
| `POST /api/auth/register` · `login` · `logout` · `GET /api/auth/me` | comptes clients (mot de passe haché bcrypt, session JWT en cookie httpOnly) |
| `GET /api/products` | catalogue avec prix et stock de la base |
| `GET /api/orders` · `POST /api/orders` | commandes du client connecté (prix recalculés côté serveur, stock décrémenté) |
| `GET /api/health` | santé de l'app et de la base (`?probe=live` : processus seul) |
| `GET /api/metrics` | métriques Prometheus |

Pages : `/connexion`, `/inscription`, `/compte` (historique des commandes). `/commande` et `/compte` exigent d'être connecté.

## Structure
- `lib/products.ts` — vos produits (nom, prix en MAD, images). **Modifiez-les ici.**
- `components/ui/product-rail.tsx` — portant interactif de la page d'accueil
- `components/cart-provider.tsx` — panier (sauvegardé dans le navigateur)
- `app/` — pages : accueil, catalogue, fiche produit, panier, commande, compte
- `app/api/` — API (auth, produits, commandes, santé, métriques)
- `lib/server/` — base de données (Prisma), authentification, métriques
- `prisma/` — schéma, migrations et données de départ
- `tests/` — tests Vitest

## À faire ensuite
- Remplacer les images de démo par vos photos (fond transparent, format portrait 200×310 idéal pour le portant).
- Brancher un paiement par carte.

## Essayage 3D (`/essayage`)

Avatars réalistes femme et homme issus de la bibliothèque **Microsoft Rocketbox** (licence MIT, voir `public/models/rocketbox/LICENSE.md`).
Le vêtement est peint dans la texture de l'avatar : pour chaque produit, sa couleur remplace celle du haut d'origine
en gardant les plis, les coutures et les ombres photographiées.
Lien direct vers un article : `/essayage?product=<id>`.

- `components/tryon3d/avatar.tsx` : chargement de l'avatar (FBX), pose des bras, matériaux, recoloration du haut.
- `lib/tryon3d/recolor.ts` : recoloration pixel par pixel (testée dans `tests/recolor.test.ts`).
- `lib/tryon3d/print.ts` : extrait de la photo produit le logo et les détails (boutons, poche, cordons) puis les plaque sur le devant du vêtement (zone `FRONT` de `avatar-assets.ts`, testé dans `tests/print.test.ts`).
- Ampleur : le vêtement est décollé du corps selon son type (`ease` dans `FABRIC`, en cm — t-shirt près du corps, sweat ample). `lib/tryon3d/ease.ts` calcule le décalage de chaque sommet à partir du masque du vêtement, identique des deux côtés d'une couture (testé dans `tests/ease.test.ts`).
- Hoodie : la capuche rabattue et les cordons sont modélisés en 3D (`Hood` dans `avatar.tsx`), à la taille de chaque avatar (`HOOD_SCALE`).
- `lib/tryon3d/avatar-assets.ts` : longueur de manche par type de vêtement, pose, rendu du tissu.
- `components/tryon3d/scene.tsx` (lumière, ombre, rotation) et `studio.tsx` (interface, repli sans WebGL).
- `public/models/rocketbox/<femme|homme>/` : modèle, textures, et pour chaque longueur de manche
  (`short`, `long`) la texture du corps et son masque (`mask-*.png` : 0 autre, 128 tissu, 255 bordures).

### Régénérer les avatars

`scripts/avatar/build_rocketbox.py` (Python 3, Pillow, NumPy) prépare ces fichiers à partir des originaux Rocketbox :
Female_Adult_17 (base femme, t-shirt) + manches longues de Female_Adult_15 ; Male_Adult_06 (base homme, manches longues)
+ bras en t-shirt de Male_Adult_16. Les manches empruntées sont étirées sur la forme UV du bras de base,
leur luminosité est alignée sur le buste et les grandes ombres peintes sont atténuées.

```bash
python3 scripts/avatar/build_rocketbox.py <dossier_rocketbox_téléchargé> public/models/rocketbox
```

### Ajouter un type de vêtement

Ajoutez le nom à `GarmentType` (`lib/tryon3d/body-config.ts`), sa longueur de manche dans `SLEEVE`
et son rendu de tissu dans `FABRIC` (`lib/tryon3d/avatar-assets.ts`), puis donnez ce type au champ `garment` des produits.
