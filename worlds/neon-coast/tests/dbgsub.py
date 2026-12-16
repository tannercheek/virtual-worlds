import io, base64
from harness import open_page, OUT
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b,page,errs,dt=open_page(p)
    urls=page.evaluate("""()=>{const c=window.__city;c.pause();c.set({mood:'night',res:720,exportAA:8,motionBlur:0});c.setShot(12);const out=[];
      window.__dbgHook=k=>out.push(window.__cityDbg.png(window.__cityDbg.rtLDR));c.render(0.25,6);window.__dbgHook=null;return out}""")
    ims=[Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((240,135)) for u in urls]
    s=Image.new('RGB',(240*4,135*2))
    for k,im in enumerate(ims): s.paste(im,((k%4)*240,(k//4)*135))
    s.save(OUT / 'check.png'); print(len(ims))
