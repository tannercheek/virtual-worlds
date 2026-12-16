import sys
import pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
from harness import open_page, OUT
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b,page,errs,dt=open_page(p)
    page.evaluate("()=>{const c=window.__city;c.pause();c.set({mood:'rain',res:540,exportAA:2});c.setShot(3);c.render(0.3,0)}")
    page.evaluate("()=>{for(const d of document.querySelectorAll('#controls details'))d.open=false;const r=[...document.querySelectorAll('#controls summary')].find(s=>s.textContent==='Render style');r.parentElement.open=true;r.scrollIntoView()}")
    page.wait_for_timeout(1200); page.screenshot(path=str(OUT / 'ui.png'))
    page.evaluate("()=>document.getElementById('stylePS3').click()"); page.wait_for_timeout(500)
    print('after PS3:', page.evaluate("window.__cityStats()"))
    page.evaluate("()=>document.getElementById('stylePS4').click()"); page.wait_for_timeout(500)
    print('after PS4:', page.evaluate("window.__cityStats()"))
    print('errors:', [e for e in errs if 'GPU stall' not in e][:5])
