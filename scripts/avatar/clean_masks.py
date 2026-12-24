"""Retire des masques de vêtement (mask-*.png) les petites taches isolées.

Quelques pixels du jean ou de la ceinture étaient marqués « tissu du haut » : ils prenaient
la couleur de l'article choisi (trait coloré sur la jambe). On ne garde que les grandes zones.

Usage : python scripts/avatar/clean_masks.py   (idempotent, depuis la racine du projet)
"""
import glob
from collections import deque

import numpy as np
from PIL import Image

MIN_PIXELS = 6400  # sur 2048 x 2048 ; un vrai morceau de vêtement en compte plus de 100 000

for path in sorted(glob.glob("public/models/rocketbox/*/mask-long.png") + glob.glob("public/models/rocketbox/*/mask-short.png")):
    mask = np.asarray(Image.open(path).convert("L")).copy()
    on = mask > 64
    seen = np.zeros_like(on)
    removed = 0
    h, w = on.shape
    for y, x in zip(*np.nonzero(on)):
        if seen[y, x]:
            continue
        seen[y, x] = True
        queue, pixels = deque([(y, x)]), []
        while queue:
            a, b = queue.popleft()
            pixels.append((a, b))
            for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= c < h and 0 <= d < w and on[c, d] and not seen[c, d]:
                    seen[c, d] = True
                    queue.append((c, d))
        if len(pixels) < MIN_PIXELS:
            ys, xs = zip(*pixels)
            mask[list(ys), list(xs)] = 0
            removed += len(pixels)
    if removed:
        Image.fromarray(mask).save(path, optimize=True)
    print(path, "pixels retirés :", removed)
