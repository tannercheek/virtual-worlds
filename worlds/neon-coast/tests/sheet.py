"""Build the Neon Coast contact sheet from tests/out/*.png. Missing renders are left out.
The v2-vs-v3 sections appear only if the v2_* renders are there."""
from PIL import Image, ImageDraw, ImageFont
import pathlib

OUT = pathlib.Path(__file__).resolve().parent / 'out'
NAMES = ['Beach at sunset', 'Lifeguard tower', 'End of the pier', 'Ocean Drive looking north', 'Hotel sign close-up',
         'Parking garage roof', 'Hilltop overlook (wide)', 'Hotel balcony', 'Arcade window', 'Under the bridge lights',
         'Coco Shack', 'Downtown searchlights', 'Arcade from the street', 'Last Call bar', 'Hotel room at night']
TW, TH, GAP, LAB, COLS = 480, 270, 10, 30, 4
W = COLS * TW + (COLS + 1) * GAP
def F(size, bold=False):
    """Inter if it's installed, else a system font, else Pillow's built-in one."""
    w = 'SemiBold' if bold else 'Regular'
    home = pathlib.Path.home()
    for path, index in ((f'/usr/share/fonts/opentype/inter/Inter-{w}.otf', 0), (str(home / f'Library/Fonts/Inter-{w}.otf'), 0),
                        ('/System/Library/Fonts/Helvetica.ttc', 1 if bold else 0),
                        (f'/usr/share/fonts/truetype/dejavu/DejaVuSans{"-Bold" if bold else ""}.ttf', 0)):
        if pathlib.Path(path).is_file():
            return ImageFont.truetype(path, size, index=index)
    return ImageFont.load_default(size)


BG, FG, DIM, ACC = (14, 10, 24), (236, 232, 244), (150, 140, 170), (255, 79, 160)

before = []
for fn,lab in [('sunset_03','Ocean Drive, sunset'),('rain_03','Ocean Drive, rain'),('night_13','Last Call bar'),('night_14','Hotel room')]:
    before += [('v2_'+fn, 'v2 (PS3)  ·  '+lab), (fn, 'v3 (PS4)  ·  '+lab)]
crops = []
for fn,lab,box in [('sunset_03','road, palm shadows',(380,690,860,960)),('night_13','bar floor reflections',(700,560,1180,830)),('rain_03','wet asphalt',(860,560,1340,830)),('night_14','bed, lamp, carpet',(1080,500,1560,770))]:
    crops += [('v2_'+fn, 'v2 at 100%  ·  '+lab, box), (fn, 'v3 at 100%  ·  '+lab, box)]
sections = [('BEFORE / AFTER  ·  v2 PS3 renderer vs v3 PS4 renderer', before), ('SAME FRAMES AT 100%  ·  1080p crops', crops)] + [(f'{m.upper()}  ·  all 15 shots', [(f'{m}_{i:02d}', f'{i + 1:02d}  {NAMES[i]}') for i in range(15)])
            for m in ('sunset', 'night', 'rain')]
spot = [(f'{m}_{i:02d}', f'{m}  ·  {NAMES[i]}') for m in ('noir', 'dawn', 'heat', 'vhs') for i in (0, 3, 7, 13)]
spot += [('feat_grid', 'night + neon water grid'), ('feat_causeway', 'night  ·  causeway traffic')]
sections.append(('NOIR · DAWN · HEAT · VHS spot checks, plus features', spot))

have = lambda tile: (OUT / f'{tile[0]}.png').is_file()
# A before/after section needs every image; the others just skip what hasn't been rendered.
sections = [(title, [t for t in tiles if have(t)]) for title, tiles in sections
            if not any(t[0].startswith('v2_') for t in tiles) or all(map(have, tiles))]
sections = [(title, tiles) for title, tiles in sections if tiles]
if not sections:
    raise SystemExit(f'No renders in {OUT}. Run: python3 tests/harness.py shots sunset,night,rain')

rows = sum((len(t) + COLS - 1) // COLS for _, t in sections)
H = 120 + len(sections) * 56 + rows * (TH + LAB + GAP) + 30
sheet = Image.new('RGB', (W, H), BG)
d = ImageDraw.Draw(sheet)
d.text((GAP + 4, 28), 'NEON COAST  v3', font=F(44, True), fill=FG)
d.text((GAP + 400, 46), 'PS4-era renderer  ·  PBR materials, cascaded shadows, SSR, volumetric light, TAA  ·  1080p export frames',
       font=F(18), fill=DIM)
d.rectangle([GAP, 100, W - GAP, 103], fill=ACC)
y = 120
for title, tiles in sections:
    d.text((GAP + 4, y + 14), title, font=F(24, True), fill=FG); y += 56
    for k, t in enumerate(tiles):
        fn, label = t[0], t[1]
        cx, cy = GAP + (k % COLS) * (TW + GAP), y + (k // COLS) * (TH + LAB + GAP)
        im = Image.open(OUT / f'{fn}.png').convert('RGB')
        if len(t) > 2: im = im.crop(t[2])
        sheet.paste(im.resize((TW, TH), Image.LANCZOS), (cx, cy))
        d.text((cx + 2, cy + TH + 6), label, font=F(16), fill=DIM)
    y += ((len(tiles) + COLS - 1) // COLS) * (TH + LAB + GAP)
sheet.save(OUT / 'Neon Coast v3 contact sheet.png')
sheet.convert('RGB').save(OUT / 'Neon Coast v3 contact sheet.jpg', quality=90)
print(sheet.size)
