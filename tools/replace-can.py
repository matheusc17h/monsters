"""
Troca a foto de uma lata do carrossel da coleção.

uso:  python tools/replace-can.py <slug> <caminho-da-foto.png>
ex.:  python tools/replace-can.py ultra-fiesta "C:/Users/voce/Downloads/fiesta.png"

slugs: original, ultra-paradise, pipeline-punch, khaotic, absolutely-zero,
       ultra-fiesta, pacific-punch, mango-loco, ultra-white, watermelon

A foto deve estar SEM FUNDO (PNG transparente). O script corta as bordas vazias,
padroniza a altura (640 px) e salva em public/assets/collection/<slug>.webp.
"""
import sys
from pathlib import Path
from PIL import Image

SLUGS = {'original', 'ultra-paradise', 'pipeline-punch', 'khaotic', 'absolutely-zero', 'watermelon',
         'ultra-fiesta', 'pacific-punch', 'mango-loco', 'ultra-white'}

slug, src = sys.argv[1], sys.argv[2]
if slug not in SLUGS:
    sys.exit(f'slug desconhecido: {slug}\nválidos: {", ".join(sorted(SLUGS))}')
im = Image.open(src).convert('RGBA')
if im.getextrema()[3][0] == 255:
    print('aviso: a imagem não tem transparência (fundo não foi removido?)')
im = im.crop(im.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox())
h = 640
im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
out = Path(__file__).resolve().parent.parent / 'public' / 'assets' / 'collection' / f'{slug}.webp'
im.save(out, 'WEBP', quality=88, method=6)
print(f'ok -> {out} ({im.width}x{im.height})')
