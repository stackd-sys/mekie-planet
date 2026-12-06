"""Gera as versões pequenas das imagens que já têm versão -sm (640 px):
   -xs (240 px) para miniaturas e -md (960 px) para telemóveis com ecrã de alta densidade.
   Corre depois de juntar fotos novas: python3 scripts/variantes.py (só cria as que faltam)."""
from PIL import Image
import glob, os
ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'images')
made = 0
for sm in glob.glob(os.path.join(ROOT, '**', '*-sm.webp'), recursive=True):
  src = sm[:-8] + '.webp'
  if not os.path.exists(src): continue
  im = Image.open(src)
  for suf, w in (('-xs', 240), ('-md', 960)):
    out = src[:-5] + suf + '.webp'
    if os.path.exists(out) or im.width <= w * 1.1: continue
    r = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    r.save(out, 'WEBP', quality=78, method=6)
    made += 1
print(f'{made} imagens criadas')
