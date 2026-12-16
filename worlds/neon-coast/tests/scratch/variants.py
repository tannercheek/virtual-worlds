"""Render one shot under several setting variants and tile them. usage: variants.py shot mood 'json list of extras' out.png"""
import sys, json, io
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from harness import open_page, grab
from playwright.sync_api import sync_playwright
from PIL import Image
shot, mood, vs, outp = int(sys.argv[1]), sys.argv[2], json.loads(sys.argv[3]), sys.argv[4]
with sync_playwright() as p:
    b, page, errs, dt = open_page(p)
    ims = []
    base = {'volQ': 1, 'ssr': 1, 'pbr': 1, 'cascades': 3, 'tonemap': 1, 'localK': 1, 'sunK': 1, 'ao': 0.7, 'taa': 1, 'shadowStr': 0.8}
    for v in vs:
        ims.append(Image.open(io.BytesIO(grab(page, shot, mood, 0.25, 6, dict(base, **v)))).convert('RGB').resize((640, 360)))
    cols = min(3, len(ims)); rows = (len(ims) + cols - 1) // cols
    s = Image.new('RGB', (640 * cols, 360 * rows))
    for k, im in enumerate(ims): s.paste(im, ((k % cols) * 640, (k // cols) * 360))
    s.save(outp)
    print('errors:', [e for e in errs if 'GPU stall' not in e][:8])
