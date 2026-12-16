"""render a list of [shot, mood, extra, name] to out/<name>.png and tile them into out/check.png"""
import sys, io, json, os
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from harness import open_page, grab, OUT
from playwright.sync_api import sync_playwright
from PIL import Image
jobs=json.loads(sys.argv[1]); tw=int(os.environ.get('TW','480')); cols=int(os.environ.get('COLS','4'))
with sync_playwright() as p:
    b,page,errs,dt=open_page(p)
    ims=[]
    for shot,mood,ex,name in jobs:
        im=Image.open(io.BytesIO(grab(page,shot,mood,0.25,6,ex))).convert('RGB'); im.save(OUT / f'{name}.png'); ims.append(im.resize((tw,tw*9//16)))
    th=tw*9//16; rows=(len(ims)+cols-1)//cols; s=Image.new('RGB',(tw*cols,th*rows))
    for k,im in enumerate(ims): s.paste(im,((k%cols)*tw,(k//cols)*th))
    s.save(OUT / 'check.png'); print([e for e in errs if 'GPU stall' not in e][:5])
