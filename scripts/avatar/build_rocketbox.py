"""Prépare les avatars de la cabine d'essayage à partir de la bibliothèque Microsoft Rocketbox (licence MIT).

Source : https://github.com/microsoft/Microsoft-Rocketbox (Assets/Avatars/Adults)

Pour chaque personne on produit deux versions de la texture du corps :
  - "short" : t-shirt à manches courtes ;
  - "long"  : manches longues, empruntées à un autre avatar qui partage la même disposition UV.
et un masque (PNG en niveaux de gris) qui indique quels pixels appartiennent au vêtement :
  0 = autre (peau, jean, chaussures), 128 = tissu, 255 = bordures (col, ourlets).
Dans le navigateur, lib/tryon3d/recolor.ts remplace la teinte de ces pixels par la couleur
du produit en gardant leur luminosité : les plis et coutures d'origine restent visibles.

Usage :
  python3 scripts/avatar/build_rocketbox.py <dossier_téléchargements> public/models/rocketbox

Le dossier de téléchargements doit contenir (fichiers d'origine Rocketbox) :
  femme : Female_Adult_17 (base, t-shirt)  -> f006_*   + Female_Adult_15 (manches longues) -> f018_body_*
  homme : Male_Adult_06   (base, manches longues) -> m011_* + Male_Adult_16 (t-shirt)        -> m019_body_*
"""
import os
import shutil
import sys

import numpy as np
from PIL import Image

SRC, OUT = sys.argv[1], sys.argv[2]
N = 2048


def load(path):
    return np.asarray(Image.open(os.path.join(SRC, path)).convert("RGB").resize((N, N)), dtype=np.float32)


def grid():
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    return x, y


def box(x, y, x0, x1, y0, y1):
    return (x >= x0) & (x < x1) & (y >= y0) & (y < y1)


def save_rgb(a, name, out_dir, q=88):
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(os.path.join(out_dir, name), quality=q, method=6)


def save_mask(fabric, trim, name, out_dir):
    m = np.zeros((N, N), np.uint8)
    m[fabric] = 128
    m[trim & ~fabric] = 255
    Image.fromarray(m, "L").save(os.path.join(out_dir, name), optimize=True)


def copy_common(out_dir, fbx, head_c, head_n, opacity):
    os.makedirs(out_dir, exist_ok=True)
    shutil.copy(os.path.join(SRC, fbx), os.path.join(out_dir, "avatar.fbx"))
    Image.open(os.path.join(SRC, head_c)).convert("RGB").save(os.path.join(out_dir, "head_color.webp"), quality=88, method=6)
    Image.open(os.path.join(SRC, head_n)).convert("RGB").save(os.path.join(out_dir, "head_normal.webp"), quality=90, method=6)
    Image.open(os.path.join(SRC, opacity)).save(os.path.join(out_dir, "opacity_color.webp"), quality=90, method=6)


def sat(c):
    mx, mn = c.max(-1), c.min(-1)
    return np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)


def lum(c):
    return 0.2126 * c[..., 0] + 0.7152 * c[..., 1] + 0.0722 * c[..., 2]


def match_brightness(color, region, reference):
    """Aligne la luminosité moyenne de `region` sur celle de `reference` (manches empruntées vs buste)."""
    gain = lum(color[reference]).mean() / max(lum(color[region]).mean(), 1)
    color[region] = np.clip(color[region] * gain, 0, 255)
    return gain


def flatten_shading(color, region, radius=48, strength=0.8):
    """Atténue les grandes zones d'ombre peintes dans la texture (garde les petits plis)."""
    L = lum(color) * region
    w = region.astype(np.float32)

    def box_blur(a, r):
        for axis in (0, 1):
            c = np.cumsum(np.pad(a, [(r + 1, r) if i == axis else (0, 0) for i in range(2)]), axis=axis)
            a = (np.take(c, range(2 * r + 1, c.shape[axis]), axis=axis) - np.take(c, range(0, c.shape[axis] - 2 * r - 1), axis=axis)) / (2 * r + 1)
        return a

    blur = lambda a: box_blur(box_blur(a, radius // 2), radius // 2)
    local = blur(L) / np.maximum(blur(w), 1e-3)
    target = L[region].mean()
    gain = (target / np.maximum(local, 1)) ** strength
    color[region] = np.clip(color[region] * gain[region][:, None], 0, 255)


def patch(img, x0, x1, y0, y1, dx, feather=0.006):
    """Recouvre une zone (patte de boutonnage, étiquette…) par le tissu voisin décalé de dx, bords fondus."""
    a0, a1, b0, b1 = (int(v * N) for v in (x0, x1, y0, y1))
    d, f = int(dx * N), max(1, int(feather * N))
    src = img[b0:b1, a0 + d:a1 + d].copy()
    w = np.ones((b1 - b0, a1 - a0))
    ramp = np.minimum(1, (np.arange(a1 - a0) + 1) / f)
    w *= np.minimum(ramp, ramp[::-1])[None, :]
    ramp_y = np.minimum(1, (np.arange(b1 - b0) + 1) / f)
    w *= np.minimum(ramp_y, ramp_y[::-1])[:, None]
    img[b0:b1, a0:a1] = img[b0:b1, a0:a1] * (1 - w[..., None]) + src * w[..., None]


def femme():
    out = os.path.join(OUT, "femme")
    copy_common(out, "f17/Female_Adult_17.fbx", "f17/f006_head_color.tga", "f17/f006_head_normal.tga", "f17/f006_opacity_color.tga")
    base, base_n = load("f17/f006_body_color.tga"), load("f17/f006_body_normal.tga")
    donor, donor_n = load("Female_Adult_15/body_color.tga"), load("Female_Adult_15/body_normal.tga")
    x, y = grid()
    r, g, b = base[..., 0], base[..., 1], base[..., 2]

    torso = box(x, y, 0.26, 0.74, 0.0, 0.86)
    arms = (box(x, y, 0.0, 0.285, 0.26, 0.52) | box(x, y, 0.715, 1.0, 0.26, 0.52))

    # Manches courtes : le t-shirt vert d'origine et ses bordures grises.
    fabric = (g > r + 12) & (g > b + 2) & (torso | arms)
    # Bordures grises du t-shirt ; les semelles de chaussures (en haut de la zone, x < 0.31 ou > 0.69) sont exclues.
    shoes = box(x, y, 0.2, 0.31, 0.0, 0.27) | box(x, y, 0.69, 0.8, 0.0, 0.27)
    trim = torso & ~shoes & ~fabric & (sat(base) < 0.16) & (lum(base) > 60)
    save_rgb(base, "body-short.webp", out)
    save_rgb(base_n, "normal-short.webp", out, 90)
    save_mask(fabric, trim, "mask-short.png", out)

    # Manches longues : les bras viennent de Female_Adult_15 (chemise bleue).
    # Les îlots UV des bras n'ont pas exactement la même forme d'un avatar à l'autre :
    # pour chaque colonne, on étire verticalement la manche du donneur sur l'étendue du bras de base.
    color, normal = base.copy(), base_n.copy()
    dr, dg, db = donor[..., 0], donor[..., 1], donor[..., 2]
    donor_sleeve = (db > dr + 10) & (db > dg + 5)
    sleeve = np.zeros((N, N), bool)
    # Recherche du bras de base sous les chaussures (qui occupent le haut de ces colonnes, jusqu'à y = 0.28).
    y0, y1 = int(0.22 * N), int(0.56 * N)
    yb = int(0.29 * N)
    PAD = 6  # marge remplie autour de l'îlot, contre les bavures du filtrage de texture
    for xc in list(range(0, int(0.285 * N))) + list(range(int(0.715 * N), N)):
        b_rows = np.nonzero(lum(base[yb:y1, xc]) > 8)[0] + (yb - y0)
        d_rows = np.nonzero(donor_sleeve[y0:y1, xc])[0]
        if len(b_rows) < 8 or len(d_rows) < 8:
            continue
        bt, bb = y0 + b_rows[0], y0 + b_rows[-1]
        dt, d_b = y0 + d_rows[0], y0 + d_rows[-1]
        ys = np.arange(max(bt - PAD, 0), min(bb + PAD, N - 1) + 1)
        src = np.clip(np.round(dt + (np.clip(ys, bt, bb) - bt) * (d_b - dt) / max(bb - bt, 1)).astype(int), 0, N - 1)
        color[ys, xc] = donor[src, xc]
        normal[ys, xc] = donor_n[src, xc]
        sleeve[ys, xc] = True
    # Boutons et coutures sombres de la chemise d'origine : remplacés par la teinte moyenne de la manche.
    gaps = sleeve & (lum(color) < 45)
    color[gaps] = color[sleeve & ~gaps].mean(0)
    flatten_shading(color, sleeve)
    # L'ourlet de la manche courte (bande grise sur l'épaule) devient du tissu.
    hem = trim & (box(x, y, 0.25, 0.31, 0, 1) | box(x, y, 0.69, 0.75, 0, 1))
    print("femme : gain de luminosité des manches", round(float(match_brightness(color, sleeve, fabric & torso)), 3))
    save_rgb(color, "body-long.webp", out)
    save_rgb(normal, "normal-long.webp", out, 90)
    save_mask(fabric | sleeve | hem, trim & ~hem, "mask-long.png", out)


def homme():
    out = os.path.join(OUT, "homme")
    copy_common(out, "m06/Male_Adult_06.fbx", "m06/m011_head_color.tga", "m06/m011_head_normal.tga", "m06/m011_opacity_color.tga")
    base, base_n = load("Male_Adult_06/body_color.tga"), load("m06/m011_body_normal.tga")
    # Haut uni : on efface la patte de boutonnage (henley) et la petite étiquette ;
    # les détails du produit (boutons, logo…) viennent ensuite de sa photo.
    for img in (base, base_n):
        patch(img, 0.475, 0.525, 0.49, 0.635, 0.06)
        patch(img, 0.585, 0.625, 0.785, 0.835, -0.06)
    donor, donor_n = load("Male_Adult_16/body_color.tga"), load("Male_Adult_16/body_normal.tga")
    x, y = grid()
    r, g, b = base[..., 0], base[..., 1], base[..., 2]

    torso = box(x, y, 0.31, 0.69, 0.0, 0.93)
    arms = box(x, y, 0.0, 0.31, 0.43, 1.0) | box(x, y, 0.69, 1.0, 0.43, 1.0)
    sleeves_zone = box(x, y, 0.0, 0.31, 0.43, 0.92) | box(x, y, 0.69, 1.0, 0.43, 0.92)

    # Manches longues : le haut rouge d'origine.
    red = (r > 1.8 * g) & (r > 1.8 * b) & (r > 25)
    fabric_long = red & (torso | sleeves_zone)
    none = np.zeros((N, N), bool)
    save_rgb(base, "body-long.webp", out)
    save_rgb(base_n, "normal-long.webp", out, 90)
    save_mask(fabric_long, none, "mask-long.png", out)

    # Manches courtes : bras et mains de Male_Adult_16, teinte de peau alignée sur la personne de base.
    hands = box(x, y, 0.0, 0.31, 0.93, 1.0) | box(x, y, 0.69, 1.0, 0.93, 1.0)
    skin_b = hands & (sat(base) > 0.15) & (lum(base) > 90)
    skin_d = hands & (sat(donor) > 0.15) & (lum(donor) > 90)
    gain = base[skin_b].mean(0) / np.maximum(donor[skin_d].mean(0), 1)
    tuned = np.clip(donor * gain, 0, 255)
    dr, dg, db = donor[..., 0], donor[..., 1], donor[..., 2]
    blue = arms & (db > dr + 20) & (db > dg + 8)
    color, normal = base.copy(), base_n.copy()
    color[arms] = np.where(blue[arms][:, None], donor[arms], tuned[arms])
    normal[arms] = donor_n[arms]
    print("homme : gain de luminosité des manches", round(float(match_brightness(color, blue, red & torso)), 3))
    save_rgb(color, "body-short.webp", out)
    save_rgb(normal, "normal-short.webp", out, 90)
    save_mask((red & torso) | blue, none, "mask-short.png", out)
    print("homme : gain de teinte de peau", np.round(gain, 3))


femme()
homme()
print("Avatars écrits dans", OUT)
