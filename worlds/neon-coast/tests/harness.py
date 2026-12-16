"""Headless Chromium harness for Neon Coast. Usage: python3 harness.py <mode> [args]
modes: load | shots <moods,comma> [indices] | extras | seam | rain | export | perf

Setup (from the world folder):
  python3 -m venv .venv && source .venv/bin/activate
  pip install -r tests/requirements.txt && playwright install chromium

By default it serves the Vite build in dist/ itself (run `npm run build` first).
Environment variables (all optional):
  NC_URL          load this URL instead (e.g. a running `vite preview` or dev server)
  NC_HTML         load an HTML file from disk instead (e.g. reference/prototype.html)
  NC_SWIFTSHADER  1 = render on the CPU with SwiftShader instead of the real GPU
  NC_OFFLINE      1 = serve three.js from a local copy instead of jsdelivr
  NC_THREE        that copy (default: node_modules/three/build/three.module.min.js)
  NC_AA           export samples per frame for screenshots (default 4)
Output goes to tests/out/.
"""
import sys, json, base64, time, os, pathlib, functools, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

ROOT = pathlib.Path(__file__).resolve().parents[1]
DIST = ROOT / 'dist'
# The site's world kit. On the site it sits at ../../shared/ from the world; here it's routed in.
WORLD_KIT = ROOT.parents[1] / 'shared' / 'world-kit.js'
HTML = pathlib.Path(os.environ['NC_HTML']).resolve() if os.environ.get('NC_HTML') else None
URL = os.environ.get('NC_URL') or (HTML.as_uri() if HTML else None)
THREE = pathlib.Path(os.environ.get('NC_THREE', str(ROOT / 'node_modules/three/build/three.module.min.js')))
OUT = ROOT / 'tests' / 'out'
OUT.mkdir(parents=True, exist_ok=True)
SWIFTSHADER = os.environ.get('NC_SWIFTSHADER') == '1'
OFFLINE = os.environ.get('NC_OFFLINE') == '1'


class _Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


def serve_dist():
    """Serve dist/ on a free local port in a background thread and return its URL."""
    if not (DIST / 'index.html').is_file():
        sys.exit('no dist/index.html; run `npm run build` first, or set NC_URL or NC_HTML.')
    srv = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(_Quiet, directory=str(DIST)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_port}/'


def launch(p, headed=False):
    args = ['--ignore-gpu-blocklist']
    if SWIFTSHADER:
        args += ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
    elif sys.platform == 'darwin':
        args += ['--use-angle=metal']
    # channel='chromium' is Playwright's full bundled Chromium; its default headless shell has no real GPU path.
    if headed:  # keep a covered or unfocused window rendering at full rate
        args += ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']
    return p.chromium.launch(channel='chromium', headless=not headed, args=args)


def gpu_name(page):
    return page.evaluate("""()=>{const g=document.createElement('canvas').getContext('webgl2');
      const e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)}""")


def open_page(p, init=None, headed=False, query=''):
    """init: optional script to run in the page before any of the world's own code. query: e.g. '?perf'."""
    if OFFLINE and not THREE.is_file():
        sys.exit(f'NC_OFFLINE=1 but there is no three.js at {THREE}; set NC_THREE.')
    b = launch(p, headed)
    ctx = b.new_context(viewport={'width': 1600, 'height': 900}, accept_downloads=True)
    page = ctx.new_page()
    if init:
        page.add_init_script(init)
    errs = []
    page.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    page.on('console', lambda m: errs.append('console.' + m.type + ': ' + m.text[:1500])
            if m.type in ('error', 'warning') and 'GPU stall' not in m.text else None)
    if OFFLINE:
        page.route('https://cdn.jsdelivr.net/**', lambda r: r.fulfill(path=str(THREE), content_type='application/javascript'))
    page.route('**/shared/world-kit.js', lambda r: r.fulfill(path=str(WORLD_KIT), content_type='application/javascript'))
    page.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(body='', content_type='text/css'))
    page.route('https://fonts.gstatic.com/**', lambda r: r.abort())
    url = (URL or serve_dist()) + query
    t0 = time.time()
    page.goto(url)
    try:
        page.wait_for_function('window.__city !== undefined', timeout=120000)
    except PlaywrightTimeout:
        sys.exit('\n'.join(['window.__city never appeared at ' + url] + errs[:30]))
    return b, page, errs, time.time() - t0


def grab(page, shot, mood, t01=0.0, frame=0, extra=None):
    extra = dict({'exportAA': int(os.environ.get('NC_AA', '4'))}, **(extra or {}))
    js = """([shot,mood,t,f,extra])=>{const c=window.__city;c.pause();c.set(Object.assign({mood},extra||{}));c.setShot(shot);
      c.render(t,f);return document.getElementById('c').toDataURL('image/png')}"""
    url = page.evaluate(js, [shot, mood, t01, frame, extra])
    return base64.b64decode(url.split(',')[1])


def main():
    mode = sys.argv[1]
    with sync_playwright() as p:
        b, page, errs, dt = open_page(p)
        print(f'loaded in {dt:.1f}s on {gpu_name(page)}')
        if mode == 'load':
            page.evaluate("()=>{window.__city.pause();window.__city.render(0,0)}")
            print(json.dumps(page.evaluate('window.__cityStats()')))
        elif mode == 'shots':
            moods = sys.argv[2].split(',')
            n = page.evaluate('window.__city.SHOTS.length')
            idx = [int(x) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(n)
            for mood in moods:
                for i in idx:
                    png = grab(page, i, mood, 0.25, 6)
                    (OUT / f'{mood}_{i:02d}.png').write_bytes(png)
                print('done', mood)
            print(json.dumps(page.evaluate('window.__cityStats()')))
        elif mode == 'extras':
            jobs = [(i, m, {}, f'{m}_{i:02d}') for m in ('noir', 'dawn', 'heat', 'vhs') for i in (0, 3, 7, 13)]
            jobs += [(2, 'night', {'synthGrid': 1}, 'feat_grid'), (9, 'night', {'camMove': 3}, 'feat_causeway')]
            for i, m, ex, name in jobs:
                (OUT / f'{name}.png').write_bytes(grab(page, i, m, 0.25, 6, ex))
            print('extras done', len(jobs))
        elif mode == 'seam':
            from PIL import Image, ImageChops
            import io
            res = []
            for i, mood, ex in [(0, 'rain', {}), (3, 'rain', {'camMove': 4, 'camAmt': 1.5}), (7, 'rain', {'camMove': 1}), (2, 'heat', {'synthGrid': 1}), (8, 'vhs', {'camMove': 2}), (6, 'night', {'camMove': 5, 'camCycles': 2}),
                                 (13, 'night', {'dof': 1, 'dofAperture': 0.8, 'dofPull': 1, 'dofFocus2': 2.5, 'dofCycles': 2, 'camMove': 1}),
                                 (4, 'rain', {'dof': 1, 'dofAperture': 1, 'dofPull': 1, 'dofFocus2': 6})]:
                # depth of field (step 2.2): a focus pull from the shot's own focus to dofFocus2 and back
                extra = {'rain': 0.8, 'wet': 0.9, 'wind': 0.7, 'dust': 0.5, 'heat': 0.4, 'vhsWobble': 0.4, 'vhsNoise': 0.3, 'camMove': 0, 'synthGrid': 0, 'camCycles': 1, 'camAmt': 1,
                         'dof': 0, 'dofPull': 0, 'dofCycles': 1, **ex}
                a = Image.open(io.BytesIO(grab(page, i, mood, 0.0, 0, extra))).convert('RGB')
                z = Image.open(io.BytesIO(grab(page, i, mood, 1.0, 144, extra))).convert('RGB')
                N = 144
                last = Image.open(io.BytesIO(grab(page, i, mood, (N - 1) / N, N - 1, extra))).convert('RGB')
                mid0 = Image.open(io.BytesIO(grab(page, i, mood, 0.5, 72, extra))).convert('RGB')
                mid1 = Image.open(io.BytesIO(grab(page, i, mood, 73 / N, 73, extra))).convert('RGB')
                def diff(x, y):
                    d = ImageChops.difference(x, y)
                    px = sum(1 for v in d.getdata() if max(v) > 0)
                    return px, sum(sum(v) for v in d.getdata()) / (x.width * x.height * 3)
                res.append({'shot': i, 'mood': mood, 'extra': ex, 't0_vs_t1_changed_px': diff(a, z)[0],
                            'seam_step(last->first)': round(diff(last, a)[1], 3), 'normal_step(72->73)': round(diff(mid0, mid1)[1], 3)})
                print(res[-1])
        elif mode == 'rain':
            from PIL import Image, ImageChops
            import io
            for i, mood, name in [(7, 'night', 'hotel'), (8, 'night', 'arcade'), (13, 'night', 'bar'), (14, 'night', 'room')]:
                dry = Image.open(io.BytesIO(grab(page, i, mood, 0.3, 10, {'rain': 0, 'wet': 0.8, 'drops': 0, 'bloom': 0, 'reflect': 0, 'volQ': 0, 'ssr': 0}))).convert('RGB')
                wet = Image.open(io.BytesIO(grab(page, i, mood, 0.3, 10, {'rain': 1, 'wet': 0.8, 'drops': 0, 'bloom': 0, 'reflect': 0, 'volQ': 0, 'ssr': 0}))).convert('RGB')
                d = ImageChops.difference(dry, wet).convert('L').point(lambda v: 255 if v > 0 else 0)
                d.save(OUT / f'rain_diff_{name}.png'); wet.save(OUT / f'rain_{name}.png')
                print(name, 'changed px:', sum(1 for v in d.getdata() if v))
        elif mode == 'export':
            page.evaluate("()=>{window.__city.pause();window.__city.set({loop:2,fps:24,out:1080,mood:'rain',exportAA:2,res:360});window.__city.setShot(3)}")
            with page.expect_download(timeout=900000) as dl:
                page.evaluate("()=>document.getElementById('loopx').click()")
            path = OUT / 'export.zip'
            dl.value.save_as(path)
            import zipfile
            from PIL import Image
            z = zipfile.ZipFile(path)
            names = z.namelist()
            frames = [n for n in names if n.startswith('frame_')]
            im = Image.open(z.open(frames[0]))
            print('zip entries', len(names), 'frames', len(frames), 'first', frames[0], 'last', frames[-1], 'size', im.size, 'zip bytes', path.stat().st_size)
            print(z.read('loop_info.txt').decode()[:200])
        elif mode == 'perf':
            r = page.evaluate("""()=>{const c=window.__city;c.pause();c.setShot(3);c.set({mood:'rain'});c.render(0,0);const t0=performance.now();for(let i=0;i<5;i++)c.render(i/5,i);return (performance.now()-t0)/5}""")
            print(f'ms/frame ({gpu_name(page)}):', r, json.dumps(page.evaluate('window.__cityStats()')))
        print('ERRORS:' if errs else 'no page errors', *errs[:30], sep='\n')
        b.close()
    sys.exit(1 if errs else 0)


if __name__ == '__main__':
    main()
