"""Imagens das peças para o varão da página inicial (public/images/cabide/): só a peça, sem margens
nem legendas soltas, e os dados de cada uma em src/data/cabide.json:
  w, h   tamanho da imagem
  hx     onde fica o gancho (fração da largura, no topo da peça)
  kind   top (cabide de ombros), hook (gancho simples) ou bar (cabide de barra, para as meias)
  s      tamanho no varão em relação a uma hoodie
  t      espessura do volume 3D (metade da grossura, em fração da largura)
Correr depois de juntar fotografias novas de produtos:
  python3 scripts/cabide-pecas.py"""
import json, re
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

root = Path(__file__).resolve().parent.parent
src = root / 'public' / 'images' / 'products'
out = root / 'public' / 'images' / 'cabide'
out.mkdir(exist_ok=True)

# prefixo do nome: (tipo de cabide, tamanho, espessura)
KINDS = [
    (r'^tshirt-', ('top', 1.0, 0.06)),
    (r'^(hoodie|sweat)-', ('top', 1.0, 0.085)),
    (r'^socks-', ('bar', 0.6, 0.05)),
    (r'^tote-', ('hook', 0.8, 0.025)),
    (r'^mala-personalizada', ('hook', 0.82, 0.12)),
    (r'^mala-m-', ('hook', 0.7, 0.15)),
    (r'^mala-', ('hook', 0.62, 0.16)),
    (r'^scrunchie-personalizado', ('hook', 0.64, 0.1)),
    (r'^scrunchie-', ('hook', 0.44, 0.14)),
]
SKIP = re.compile(r'medidas|^cap-|^bucket-|personaliz')  # chapéus e personalizados ficam de fora

meta = {}
for f in sorted(src.iterdir()):
    if not f.name.endswith('-1.webp') or SKIP.search(f.name):
        continue
    kind = next((k for p, k in KINDS if re.match(p, f.name)), None)
    if not kind:
        continue
    im = Image.open(f).convert('RGBA')
    arr = np.asarray(im).copy()
    a = arr[..., 3] > 12
    # tira legendas e pedaços soltos (ex.: "MALA S" no canto das fotos das malas)
    lab, n = ndimage.label(ndimage.binary_dilation(a, iterations=6))
    sizes = ndimage.sum(a, lab, range(1, n + 1))
    keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= sizes.max() * 0.03])
    arr[..., 3] = np.where(keep, arr[..., 3], 0)
    im = Image.fromarray(arr)
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox())
    scale = min(560 / im.width, 640 / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    a = np.asarray(im)[..., 3] > 40
    rows = np.where(a.any(axis=1))[0]
    band = a[rows[0]:rows[0] + max(4, im.height // 40)].any(axis=0)
    # pedaços do topo (o capuz, a pega da mala...): o gancho vai no que está mais ao centro
    seg, m = ndimage.label(band)
    spans = [np.where(seg == i)[0] for i in range(1, m + 1)]
    mid = im.width / 2
    best = min(spans, key=lambda c: abs((c.min() + c.max()) / 2 - mid))
    hx = (best.min() + best.max()) / 2 / im.width
    if kind[0] == 'top':  # gola ou capuz: o meio de tudo o que toca no topo
        cols = np.where(band)[0]
        hx = (cols.min() + cols.max()) / 2 / im.width
    if kind[0] == 'bar':
        hx = 0.5
    im.save(out / f.name, quality=86, method=6)
    meta[f.name[:-5]] = {'w': im.width, 'h': im.height, 'hx': round(float(hx), 3), 'kind': kind[0], 's': kind[1], 't': kind[2]}
(root / 'src' / 'data' / 'cabide.json').write_text(json.dumps(meta, indent=1) + '\n')
print(f'{len(meta)} peças em public/images/cabide/')
