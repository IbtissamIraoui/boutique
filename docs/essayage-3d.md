# Cabine d'essayage 3D (`/essayage`)

Avatars réalistes femme et homme issus de la bibliothèque **Microsoft Rocketbox** (licence MIT, voir `public/models/rocketbox/LICENSE.md`).
Le vêtement est peint dans la texture de l'avatar : pour chaque produit, sa couleur remplace celle du haut d'origine
en gardant les plis, les coutures et les ombres photographiées.
Lien direct vers un article : `/essayage?product=<id>`.

**Tenue complète** : tous les articles s'essaient (`slotOf` dans `lib/products.ts`) et se combinent dans la colonne « Tenue » de la cabine,
avec « Tout ajouter » pour mettre la tenue entière au panier.
- Haut : modèle selon `garment` (ci-dessous).
- Pantalon et chaussures : le jean et les chaussures peints sur l'avatar prennent la couleur du produit (`recolorLegs`, masques `mask-legs-*.png`).
  Sans pantalon ni chaussures choisis, l'avatar garde sa tenue d'origine.
- Casquette : modélisée en 3D (`Cap` dans `avatar.tsx`) et ajustée à la tête de chaque avatar.
- La caméra se rapproche de la tête pour une casquette et des pieds pour des chaussures (`Framing` dans `scene.tsx`).
- La forme reste celle de l'avatar : un cargo ou un jogger s'affiche avec la coupe du jean, une derby avec celle de la chaussure d'origine.

- `components/tryon3d/avatar.tsx` : chargement de l'avatar (FBX), pose des bras, matériaux, recoloration du haut.
- `lib/tryon3d/recolor.ts` : recoloration pixel par pixel (testée dans `tests/recolor.test.ts`).
- `lib/tryon3d/print.ts` : extrait de la photo produit le logo et les détails (boutons, poche, cordons) puis les plaque sur le devant du vêtement (zone `FRONT` de `avatar-assets.ts`, testé dans `tests/print.test.ts`).
- `lib/tryon3d/surface.ts` : matières (shaders) — peau, denim et motif du tissu selon le vêtement (jersey, oxford, maille, molleton ; champ `weave` d'un article pour en imposer un).
- Cols : `lib/tryon3d/collar.ts` mesure le cou de l'avatar et construit le col de chemise ou de polo (`collar: "chemise" | "polo"` sur un article), avec son ombre et ses boutons. `closeNeck` et `buildYoke` referment le décolleté de l'avatar femme sous un col (testés dans `tests/collar.test.ts` et `tests/recolor.test.ts`).
- Décor : `components/tryon3d/decor.tsx` (mur en tadelakt, niche en arc outrepassé bordée de zellige, rideau, sol) ; l'estrade gravée est dans `scene.tsx` (`Podium`). La personne est cadrée entre les filtres et la barre d'achat (`insets`).
- `scripts/avatar/clean_masks.py` : retire des masques les petites taches qui coloraient le jean. À relancer après `build_rocketbox.py`.
- Ampleur : le vêtement est décollé du corps selon son type (`ease` dans `FABRIC`, en cm — t-shirt près du corps, sweat ample). `lib/tryon3d/ease.ts` calcule le décalage de chaque sommet à partir du masque du vêtement, identique des deux côtés d'une couture (testé dans `tests/ease.test.ts`).
- Hoodie : la capuche rabattue et les cordons sont modélisés en 3D (`Hood` dans `avatar.tsx`), à la taille de chaque avatar (`HOOD_SCALE`).
- `lib/tryon3d/avatar-assets.ts` : longueur de manche par type de vêtement, pose, rendu du tissu.
- `components/tryon3d/scene.tsx` (lumière, ombre, rotation) et `studio.tsx` (interface, repli sans WebGL).
- `public/models/rocketbox/<femme|homme>/` : modèle, textures, et pour chaque longueur de manche
  (`short`, `long`) la texture du corps et son masque (`mask-*.png` : 0 autre, 128 tissu, 255 bordures).

## Régénérer les avatars

`scripts/avatar/build_rocketbox.py` (Python 3, Pillow, NumPy) prépare ces fichiers à partir des originaux Rocketbox :
Female_Adult_17 (base femme, t-shirt) + manches longues de Female_Adult_15 ; Male_Adult_06 (base homme, manches longues)
+ bras en t-shirt de Male_Adult_16. Les manches empruntées sont étirées sur la forme UV du bras de base,
leur luminosité est alignée sur le buste et les grandes ombres peintes sont atténuées.

```bash
python3 scripts/avatar/build_rocketbox.py <dossier_rocketbox_téléchargé> public/models/rocketbox
```

## Masques du pantalon et des chaussures

`scripts/avatar/build_leg_masks.py` (Pillow, NumPy) lit les textures déjà préparées et écrit `mask-legs-<short|long>.png`
(0 autre, 85 pantalon, 170 chaussures) à côté d'elles. À relancer après `build_rocketbox.py` :

```bash
python3 scripts/avatar/build_leg_masks.py public/models/rocketbox
```

## Ajouter un type de vêtement

Ajoutez le nom à `GarmentType` (`lib/tryon3d/body-config.ts`), sa longueur de manche dans `SLEEVE`
et son rendu de tissu dans `FABRIC` (`lib/tryon3d/avatar-assets.ts`), puis donnez ce type au champ `garment` des produits.
