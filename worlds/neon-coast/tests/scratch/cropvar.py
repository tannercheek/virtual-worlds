import sys, io, json
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from harness import open_page, grab
from playwright.sync_api import sync_playwright
from PIL import Image
shot,mood,vs,box,outp=int(sys.argv[1]),sys.argv[2],json.loads(sys.argv[3]),json.loads(sys.argv[4]),sys.argv[5]
base={'volQ':1,'ssr':1,'pbr':1,'cascades':3,'tonemap':1,'localK':1,'sunK':1,'ao':0.7,'taa':1,'shadowStr':0.8}
with sync_playwright() as p:
    b,page,errs,dt=open_page(p)
    ims=[Image.open(io.BytesIO(grab(page,shot,mood,0.25,6,dict(base,**v)))).convert('RGB').crop(tuple(box)) for v in vs]
    w,h=ims[0].size; s=Image.new('RGB',(w*len(ims),h))
    for k,im in enumerate(ims): s.paste(im,(k*w,0))
    s.save(outp); print([e for e in errs if 'GPU stall' not in e][:4])
