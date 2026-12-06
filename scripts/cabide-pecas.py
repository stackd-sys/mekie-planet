"""Imagens das peças para o varão da página inicial (public/images/cabide/): só a peça, sem margens,
com 560 px de largura, e o ponto onde fica o gancho do cabide (src/data/cabide.json).
Correr depois de juntar fotografias novas de hoodies, crewnecks ou t-shirts:
  python3 scripts/cabide-pecas.py"""
import json, re
from pathlib import Path
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent.parent
src = root / 'public' / 'images' / 'products'
out = root / 'public' / 'images' / 'cabide'
out.mkdir(exist_ok=True)
pat = re.compile(r'^(hoodie|sweat|tshirt)-.*-1\.webp$')
meta = {}
for f in sorted(src.iterdir()):
    if not pat.match(f.name):
        continue
    im = Image.open(f).convert('RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox())
    im = im.resize((560, round(im.height * 560 / im.width)), Image.LANCZOS)
    a = np.asarray(im)[..., 3] > 40
    rows = np.where(a.any(axis=1))[0]
    top = a[rows[0]:rows[0] + max(4, im.height // 40)]
    cols = np.where(top.any(axis=0))[0]
    hx = (cols.min() + cols.max()) / 2 / im.width  # centro da gola ou do capuz
    im.save(out / f.name, quality=84, method=6)
    meta[f.name[:-5]] = {'w': im.width, 'h': im.height, 'hx': round(float(hx), 3)}
(root / 'src' / 'data' / 'cabide.json').write_text(json.dumps(meta, indent=1) + '\n')
print(f'{len(meta)} peças em public/images/cabide/')
