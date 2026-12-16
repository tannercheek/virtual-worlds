"""Draw-call and triangle counts: load, plus 15 shots x sunset/night/rain, each as a live frame and a 4-sample export frame.
Usage: python3 stats.py capture   measure the baseline into tests/golden/stats.json
       python3 stats.py diff      measure again into tests/out/stats_new.json and compare
       python3 stats.py compare   compare the two files without measuring
Uses the same environment variables as harness.py. Exit 1 if any count differs.

Live frames are measured with TAA off. With TAA on, the sub-pixel jitter depends on how many frames
ran since load, which moves frustum culling, so a live count can change by a call from run to run.
"""
import sys, json
from playwright.sync_api import sync_playwright
import harness

BASE = harness.ROOT / 'tests' / 'golden' / 'stats.json'
NEW = harness.OUT / 'stats_new.json'
MOODS = ('sunset', 'night', 'rain')


def measure(out):
    res = {}
    with sync_playwright() as p:
        b, page, errs, dt = harness.open_page(p)
        print(f'loaded in {dt:.1f}s on {harness.gpu_name(page)}')
        # Shots and moods leave settings behind (sun, fov), so each one starts from the load-time values.
        page.evaluate('()=>{window.__city.pause();window.__P0={...window.__cityDbg.P}}')
        s = page.evaluate('()=>{window.__city.render(0,0);return window.__cityStats()}')
        res['load'] = [s['calls'], s['tris']]
        n = page.evaluate('window.__city.SHOTS.length')
        for mood in MOODS:
            for i in range(n):
                res[f'{mood}_{i:02d}'] = page.evaluate("""([m,i])=>{const c=window.__city;Object.assign(window.__cityDbg.P,window.__P0);
                  c.set({mood:m,taa:0});c.setShot(i);c.renderLive(0.25,1);const a=window.__cityStats();
                  c.render(0.25,6);const s=window.__cityStats();return [a.calls,a.tris,s.calls,s.tris]}""", [mood, i])
        b.close()
    if errs:
        sys.exit('\n'.join(['ERRORS:'] + errs[:30]))
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(res, indent=0))
    print(f"{len(res)} entries; load {res['load'][0]} calls, {res['load'][1]} triangles")


def compare():
    if not BASE.is_file():
        sys.exit('no baseline; run: python3 stats.py capture')
    a, b = (json.loads(f.read_text()) for f in (BASE, NEW))
    cols = ('live calls', 'live tris', 'export calls', 'export tris')
    failed = [f'{k}: missing' for k in a if k not in b]
    for k in a:
        if k in b and a[k] != b[k]:
            failed.append(k + ': ' + ', '.join(f'{c} {x} -> {y}' for c, x, y in zip(cols if k != 'load' else ('calls', 'tris'), a[k], b[k]) if x != y))
    print(f'{len(a)} entries;', 'DIFFERENT:' if failed else 'identical to the baseline', *failed, sep='\n')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'capture':
        measure(BASE)
    else:
        if mode == 'diff':
            measure(NEW)
        compare()
