"""Imagens das peças para o provador (public/provador/): só a peça, sem margens nem etiquetas
(ex.: o texto "MALA S"), com no máximo 800 px de largura.
Correr depois de juntar fotografias novas de caps, bucket hats, malas ou tote bags:
  python3 scripts/provador-pecas.py"""
import re
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

root = Path(__file__).resolve().parent.parent
src = root / 'public' / 'images' / 'products'
out = root / 'public' / 'provador'
out.mkdir(exist_ok=True)
pat = re.compile(r'^(cap|bucket|tote|mala)-.*-1\.webp$')
n = 0
for f in sorted(src.iterdir()):
    if not pat.match(f.name) or 'medidas' in f.name or 'personalizad' in f.name:
        continue
    im = Image.open(f).convert('RGBA')
    a = np.asarray(im)[..., 3]
    lab, k = ndimage.label(a > 20)
    if not k:
        continue
    sizes = ndimage.sum(np.ones_like(a), lab, range(1, k + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.05])
    arr = np.asarray(im).copy()
    arr[..., 3] = np.where(ndimage.binary_dilation(keep, iterations=2), arr[..., 3], 0)
    piece = Image.fromarray(arr)
    piece = piece.crop(piece.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
    if piece.width > 800:
        piece = piece.resize((800, round(piece.height * 800 / piece.width)), Image.LANCZOS)
    piece.save(out / f.name, quality=86, method=6)
    n += 1
print(f'{n} peças em public/provador/')
