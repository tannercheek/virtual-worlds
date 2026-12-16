"""Golden images: 15 shots x sunset/night/rain at 1080p, 4 samples.
Usage: python3 golden.py capture   render the baseline into tests/golden/
       python3 golden.py diff      render again into tests/out/golden_new/ and compare
       python3 golden.py compare   compare the two sets without rendering
Uses the same environment variables as harness.py. Exit 1 if a diff is over tolerance.
"""
import sys, io
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
import harness

GOLDEN = harness.ROOT / 'tests' / 'golden'
NEW = harness.OUT / 'golden_new'
MOODS = ('sunset', 'night', 'rain')
MAX_MEAN = 0.05   # mean absolute difference per channel, 0-255
MAX_PCT = 0.1     # percent of pixels with any channel off by more than 8


def render(out):
    out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b, page, errs, dt = harness.open_page(p)
        print(f'loaded in {dt:.1f}s on {harness.gpu_name(page)}')
        # Shots and moods leave settings behind (sun, fov), so each image starts from the load-time values.
        page.evaluate('()=>{window.__P0={...window.__cityDbg.P}}')
        for mood in MOODS:
            for i in range(page.evaluate('window.__city.SHOTS.length')):
                page.evaluate('()=>{Object.assign(window.__cityDbg.P,window.__P0)}')
                png = harness.grab(page, i, mood, 0.25, 6)
                (out / f'{mood}_{i:02d}.png').write_bytes(png)
            print('done', mood, flush=True)
        b.close()
    if errs:
        sys.exit('\n'.join(['ERRORS:'] + errs[:30]))


def compare():
    names = sorted(f.name for f in GOLDEN.glob('*.png'))
    if not names:
        sys.exit('no golden images; run: python3 golden.py capture')
    worst_mean = worst_pct = worst_max = 0
    failed = []
    for name in names:
        if not (NEW / name).is_file():
            failed.append(f'{name}: missing')
            continue
        a, b = (Image.open(d / name).convert('RGB') for d in (GOLDEN, NEW))
        if a.size != b.size:
            failed.append(f'{name}: size {a.size} vs {b.size}')
            continue
        d = ImageChops.difference(a, b)
        r, g, bl = d.split()
        hist = ImageChops.lighter(ImageChops.lighter(r, g), bl).histogram()
        n = a.width * a.height
        mean = sum((i % 256) * c for i, c in enumerate(d.histogram())) / (n * 3)
        pct = 100 * sum(hist[9:]) / n
        peak = max(i for i, c in enumerate(hist) if c)
        worst_mean, worst_pct, worst_max = max(worst_mean, mean), max(worst_pct, pct), max(worst_max, peak)
        if mean > MAX_MEAN or pct > MAX_PCT:
            failed.append(f'{name}: mean {mean:.4f}, {pct:.3f}% over 8, max {peak}')
    print(f'{len(names)} images; worst mean {worst_mean:.4f}, worst {worst_pct:.4f}% of pixels over 8, max channel diff {worst_max}')
    print('OVER TOLERANCE:' if failed else 'within tolerance', *failed, sep='\n')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'capture':
        render(GOLDEN)
    else:
        if mode == 'diff':
            render(NEW)
        compare()
