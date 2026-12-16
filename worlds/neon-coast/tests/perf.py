"""Real-GPU frame times per render style (PLAN steps 1.10, 2.1). Usage: python3 tests/perf.py [preset ...]
Opens a visible Chromium window on the ?perf build and measures the 15 shots in two moods for each preset
(default PS4, PS4Lite, PS3 and PS2; a preset is the id of its button without "style"):
  - the overlay's numbers with the live loop running: JS time, frame interval, draw calls, triangles and time per pass;
  - the frame cost with no vsync cap: frames rendered back to back, then one pixel read back to wait for the GPU.
Writes tests/out/perf.json and prints the tables for PERF.md. Leave the window alone while it runs.
"""
import json, statistics, sys
from playwright.sync_api import sync_playwright
from harness import open_page, gpu_name, OUT

PRESETS = sys.argv[1:] or ['PS4', 'PS4Lite', 'PS3', 'PS2']
MOODS = ['sunset', 'rain']
FRAMES = 60
TIMED = 10   # timed frames per shot, for the per-pass times

# ms per frame with no vsync cap: the pixel read blocks until the GPU has finished everything before it
THROUGHPUT = """(n)=>{const c=window.__city,g=document.getElementById('c').getContext('webgl2'),px=new Uint8Array(4);
  const wait=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px);
  c.renderLive(0.25,5);wait();const t0=performance.now();for(let i=0;i<n;i++)c.renderLive(i/n,1);wait();return (performance.now()-t0)/n}"""


def measure(page, preset, mood, shot):
    page.evaluate("([m,i])=>{const c=window.__city;c.set({mood:m});c.setShot(i)}", [mood, shot])
    page.wait_for_timeout(300)

    def summary(every, ready):
        page.evaluate('n=>window.__perf.every(n)', every)
        page.wait_for_function(f'(s=>!!s&&{ready})(window.__perf.summary())', timeout=60000)
        return page.evaluate('window.__perf.summary()')

    s = summary(0, f's.frames>={FRAMES}')   # the live loop left alone: JS time, frame interval and draw stats
    s.update({k: v for k, v in summary(8, f's.timed>={TIMED}').items() if k in ('timed', 'passes', 'total', 'total95')})
    s.update(preset=preset, mood=mood, shot=shot, throughput=page.evaluate(THROUGHPUT, FRAMES),
             res=page.evaluate('window.__cityStats().res'))
    return s


def main():
    med = statistics.median
    with sync_playwright() as p:
        b, page, errs, _ = open_page(p, headed=True, query='?perf')
        gpu = gpu_name(page)
        print('GPU:', gpu, '| Chromium', b.version)
        shots = range(page.evaluate('window.__city.SHOTS.length'))
        rows = []
        for preset in PRESETS:
            page.evaluate(f"document.getElementById('style{preset}').click()")
            for mood in MOODS:
                rows += [measure(page, preset, mood, i) for i in shots]
                print('done', preset, mood, flush=True)
        page.evaluate("document.getElementById('stylePS4').click();window.__city.set({mood:'rain'});window.__city.setShot(3)")
        page.wait_for_timeout(2000)
        page.screenshot(path=str(OUT / 'perf_overlay.png'))
        b.close()
    (OUT / 'perf.json').write_text(json.dumps({'gpu': gpu, 'rows': rows}, indent=1))

    print('\n| Preset | Size | Frame ms (median shot) | Frame ms (worst shot) | Passes ms (median) | JS + waits ms | Live fps | Draw calls | Triangles |')
    print('|---|---|---|---|---|---|---|---|---|')
    for preset in PRESETS:
        r = [x for x in rows if x['preset'] == preset]
        worst = max(r, key=lambda x: x['throughput'])
        print(f"| {preset} | {r[0]['res'][0]}×{r[0]['res'][1]} | {med(x['throughput'] for x in r):.1f} "
              f"| {worst['throughput']:.1f} (shot {worst['shot']}, {worst['mood']}) | {med(x['total'] for x in r):.1f} "
              f"| {med(x['js'] for x in r):.1f} | {med(1000 / x['interval'] for x in r):.0f} "
              f"| {med(x['calls'] for x in r):.0f} | {med(x['tris'] for x in r) / 1000:.0f} k |")
    names = []
    for x in rows:
        names += [n for n in x['passes'] if n not in names]
    print('\n| Pass (Pass ms, median over shots) | ' + ' | '.join(f'{p} {m}' for p in PRESETS for m in MOODS) + ' |')
    print('|---' * (1 + len(PRESETS) * len(MOODS)) + '|')
    for n in names:
        cells = []
        for preset in PRESETS:
            for mood in MOODS:
                v = [x['passes'][n] for x in rows if x['preset'] == preset and x['mood'] == mood and n in x['passes']]
                cells.append(f'{med(v):.2f}' if v else '–')
        print(f'| {n} | ' + ' | '.join(cells) + ' |')
    print('ERRORS:' if errs else '\nno page errors', *errs[:20], sep='\n')
    raise SystemExit(1 if errs else 0)


if __name__ == '__main__':
    main()
