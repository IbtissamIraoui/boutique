"""Masques du pantalon et des chaussures des avatars de la cabine d'essayage.

Lit les textures déjà préparées (public/models/rocketbox/<genre>/body-<manche>.webp, voir build_rocketbox.py)
et écrit à côté mask-legs-<manche>.png, en niveaux de gris :
  0 = autre, 85 = pantalon, 170 = chaussures.
Dans le navigateur, lib/tryon3d/recolor.ts recolore ces zones avec la couleur du pantalon
ou des chaussures choisis, en gardant la luminosité d'origine (plis, coutures, semelles).

Usage :
  python scripts/avatar/build_leg_masks.py public/models/rocketbox
"""
import os
import sys

import numpy as np
from PIL import Image

ROOT = sys.argv[1] if len(sys.argv) > 1 else "public/models/rocketbox"
PANTS, SHOES = 85, 170

# Îlots UV (fractions de la texture, origine en haut à gauche) : jambes et chaussures de chaque personne.
ZONES = {
    "homme": {
        "pants": [(0.0, 0.305, 0.03, 0.44), (0.695, 1.0, 0.03, 0.44)],
        # La tige monte le long du bord du t-shirt : en haut, on s'arrête avant le buste (x 0.33 / 0.67).
        "shoes": [(0.215, 0.33, 0.69, 0.87), (0.215, 0.425, 0.87, 1.0), (0.67, 0.785, 0.69, 0.87), (0.575, 0.785, 0.87, 1.0)],
    },
    "femme": {
        "pants": [(0.0, 0.335, 0.55, 1.0), (0.665, 1.0, 0.55, 1.0)],
        "shoes": [(0.115, 0.335, 0.0, 0.3), (0.665, 0.885, 0.0, 0.3)],
    },
}


def boxes(shape, zones):
    h, w = shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    x /= w
    y /= h
    m = np.zeros(shape, bool)
    for x0, x1, y0, y1 in zones:
        m |= (x >= x0) & (x < x1) & (y >= y0) & (y < y1)
    return m


def build(gender, sleeve):
    d = os.path.join(ROOT, gender)
    c = np.asarray(Image.open(os.path.join(d, f"body-{sleeve}.webp")).convert("RGB"), dtype=np.float32)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    mx, mn = c.max(-1), c.min(-1)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
    used = lum > 10  # le noir entre les îlots de texture
    skin = (r > g + 12) & (g > b + 4) & (r > 110) & (sat > 0.18)  # mains, pieds dans les chaussures ouvertes
    z = ZONES[gender]
    pants = boxes(lum.shape, z["pants"]) & used & ~skin
    red = (r > 1.6 * g) & (r > 1.6 * b)  # haut rouge d'origine de l'avatar homme
    shoes = boxes(lum.shape, z["shoes"]) & used & ~skin & ~pants & ~red
    m = np.zeros(lum.shape, np.uint8)
    m[pants] = PANTS
    m[shoes] = SHOES
    Image.fromarray(m, "L").save(os.path.join(d, f"mask-legs-{sleeve}.png"), optimize=True)
    print(f"{gender}/{sleeve} : pantalon {pants.mean():.1%}, chaussures {shoes.mean():.1%} de la texture")


for gender in ZONES:
    for sleeve in ("short", "long"):
        build(gender, sleeve)
