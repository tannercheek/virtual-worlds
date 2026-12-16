"""UI, export and hook behaviour, which the golden images don't cover: every control, button, key, saved shot,
copy/paste, still and loop export, plus live (TAA) frames. Records the page state after each action.
Usage: python3 ui.py capture   record the baseline into tests/golden/ui.json
       python3 ui.py diff      record again into tests/out/ui_new.json and compare
       python3 ui.py compare   compare the two files without recording
Uses the same environment variables as harness.py. Exit 1 if anything differs.

The page clock and requestAnimationFrame are faked, so the main loop only runs when __step() is called.
That makes playback, keyboard movement and the live TAA jitter repeatable to the pixel.
"""
import sys, json
from playwright.sync_api import sync_playwright
import harness

BASE = harness.ROOT / 'tests' / 'golden' / 'ui.json'
NEW = harness.OUT / 'ui_new.json'

INIT = r"""
(() => {
  let now = 1000, queue = [];
  performance.now = () => now;
  window.requestAnimationFrame = f => queue.push(f);
  window.__step = (n = 1, ms = 1000 / 60) => { for (let i = 0; i < n; i++) { now += ms; const q = queue; queue = []; for (const f of q) f(now); } };
  window.__hash = async x => {
    const bytes = typeof x === 'string' ? new TextEncoder().encode(x) : new Uint8Array(x);
    return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('');
  };
  window.__clip = null; window.__clipFail = false;
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { if (window.__clipFail) throw new Error('blocked'); window.__clip = t; } } });
  // Downloads are recorded instead of saved. Timestamps in names are blanked.
  window.__saved = [];
  HTMLAnchorElement.prototype.click = function () {
    const name = this.download.replace(/\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d/, 'STAMP');
    window.__saved.push(fetch(this.href).then(r => r.arrayBuffer()).then(async b => [name, b.byteLength, await window.__hash(b)]));
  };
  window.__dir = []; window.__pickError = null;
  window.showDirectoryPicker = async () => {
    if (window.__pickError) throw Object.assign(new Error('no'), { name: window.__pickError });
    return { getFileHandle: async name => ({ createWritable: async () => ({
      write: async data => { const b = data instanceof Blob ? await data.arrayBuffer() : data; window.__dir.push([name, b.byteLength, await window.__hash(b)]); },
      close: async () => {} }) }) };
  };
})();
"""
# A second run without a downloads capability, for the plain-anchor fallback and the still-image dialog.
NO_DOWNLOADS = "window.claude={use:async()=>{throw new Error('unavailable')}};"

SNAP = r"""async () => {
  const $ = id => document.getElementById(id), c = $('c');
  return {
    settings: {...window.__cityDbg.P},
    controls: [...document.querySelectorAll('#controls [data-k]')].map(e => e.dataset.k + '=' + e.value),
    labels: [...document.querySelectorAll('#controls b')].map(e => e.id + '=' + e.textContent),
    time: $('time').textContent, scrub: $('scrub').value, play: $('play').textContent,
    toast: $('toast').textContent.replace(/\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d/, 'STAMP'), body: document.body.className,
    canvas: [c.width, c.height, c.style.width, c.style.height, c.style.imageRendering],
    shots: $('shots').innerHTML, stored: localStorage.getItem('neoncoast-shots'),
    buttons: ['still', 'loopx', 'folderx', 'cancel'].map(i => [$(i).disabled, $(i).hidden]),
    modal: $('modal').className, paste: $('pasteBox').value, progress: $('prog').style.transform,
  };
}"""
# One live frame, then the camera pose (through Copy settings) and a hash of the picture.
FRAME = r"""async () => {
  window.__step(1);
  const picture = await window.__hash(document.getElementById('c').toDataURL());
  const toast = document.getElementById('toast').textContent, fail = window.__clipFail;
  window.__clipFail = false;
  document.getElementById('copyLook').click();
  await new Promise(r => setTimeout(r, 0));
  window.__clipFail = fail;
  const camera = JSON.parse(window.__clip).camera;
  document.getElementById('toast').textContent = toast;
  return {picture, camera};
}"""
SET = r"""([k, v]) => { const e = document.getElementById('p-' + k); e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }"""


def wait(page, expression, timeout=30000):
    page.wait_for_function(expression, timeout=timeout, polling=100)


def record(out):
    log = {}
    with sync_playwright() as p:
        b, page, errs, dt = harness.open_page(p, INIT)
        print(f'loaded in {dt:.1f}s on {harness.gpu_name(page)}', flush=True)
        js = page.evaluate

        def snap(name):
            assert name not in log, name
            page.wait_for_timeout(30)
            log[name] = {**js(SNAP), **js(FRAME)}

        def click(sel):
            js('s => document.querySelector(s).click()', sel)

        def saved():
            return js('async () => { const r = await Promise.all(window.__saved); window.__saved = []; return r }')

        page.wait_for_timeout(300)
        log['hooks'] = js("""() => ({city: Object.keys(window.__city), dbg: Object.keys(window.__cityDbg), shots: window.__city.SHOTS,
          stats: window.__cityStats(), texMs: typeof window.__texMs})""")
        snap('load')
        js('window.__step(20)')
        snap('playing')

        # transport
        click('#play'); snap('paused')
        js('window.__step(10)'); snap('paused, later')
        js("() => { const s = document.getElementById('scrub'); s.value = 400; s.dispatchEvent(new Event('input')) }"); snap('scrubbed')
        click('#play'); js('window.__step(10)'); snap('resumed')
        js("() => { const s = document.getElementById('scrub'); s.value = 250; s.dispatchEvent(new Event('input')) }"); snap('scrub pauses')

        # every control, at a low preview size to keep it quick
        js(SET, ['res', '360']); snap('control res')
        items = js("""() => [...document.querySelectorAll('#controls [data-k]')].map(e => ({k: e.dataset.k, type: e.type,
          min: e.min, max: e.max, step: e.step, opts: e.tagName === 'SELECT' ? [...e.options].map(o => o.value) : null, value: e.value}))""")
        for it in items:
            k = it['k']
            if k == 'res':
                continue
            if it['opts']:
                values = [v for v in it['opts'] if v != it['value']]
            elif it['type'] == 'color':
                values = ['#3366cc']
            else:
                steps = round((float(it['max']) - float(it['min'])) / float(it['step']))
                values = [str(round(float(it['min']) + round(steps * 0.7) * float(it['step']), 4))]
            for v in values:
                js(SET, [k, v]); snap(f'control {k}={v}')

        for style in ('stylePS2', 'stylePS3', 'stylePS4'):
            click('#' + style); snap(style)
        js(SET, ['res', '360'])
        click('#sunToView'); snap('sun to view')

        # built-in shots
        for i in range(len(log['hooks']['shots'])):
            click(f'[data-shot="{i}"]'); snap(f'shot {i}')

        # keys, mouse and wheel
        click('[data-shot="0"]')
        for key in ('KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'):
            page.keyboard.down(key); js('window.__step(8)'); page.keyboard.up(key); snap('key ' + key)
        page.keyboard.down('ShiftLeft'); page.keyboard.down('KeyW'); js('window.__step(8)'); page.keyboard.up('KeyW'); page.keyboard.up('ShiftLeft'); snap('key shift-W')
        page.keyboard.down('KeyW'); js("window.dispatchEvent(new Event('blur'))"); js('window.__step(8)'); snap('blur releases keys'); page.keyboard.up('KeyW')
        page.keyboard.press('Space'); js('window.__step(5)'); snap('space')
        page.keyboard.press('Space'); js('window.__step(5)'); snap('space again')
        page.keyboard.press('KeyH'); page.wait_for_timeout(200); snap('H hides panels')
        page.keyboard.press('KeyH'); page.wait_for_timeout(200); snap('H shows panels')
        js("() => document.querySelectorAll('details').forEach(d => d.open = true)")
        page.focus('#pasteBox'); page.keyboard.down('KeyW'); js('window.__step(8)'); page.keyboard.up('KeyW'); page.keyboard.press('KeyH'); snap('typing is ignored')
        js("() => { document.getElementById('pasteBox').value = ''; document.activeElement.blur() }")
        box = page.locator('#view').bounding_box()
        x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
        page.mouse.move(x, y); page.mouse.down(); page.mouse.move(x + 120, y - 60, steps=4); page.mouse.up(); snap('drag')
        page.mouse.move(x - 100, y); snap('move after release')
        page.mouse.wheel(0, -500); page.wait_for_timeout(200); snap('wheel')

        # saved shots
        click('[data-shot="3"]'); click('#saveShot'); snap('saved one')
        click('[data-shot="7"]'); click('#saveShot'); snap('saved two')
        js(SET, ['fov', '80']); click('[data-mine="0"]'); snap('open saved')
        click('[data-del="0"]'); snap('deleted one')
        js("""() => { const m = JSON.parse(localStorage.getItem('neoncoast-shots')); m[0].name = '<b>"x" & y</b>'; localStorage.setItem('neoncoast-shots', JSON.stringify(m)) }""")
        page.reload(); wait(page, 'window.__city !== undefined', timeout=120000); page.wait_for_timeout(300)
        snap('reloaded')

        # copy and paste
        js(SET, ['res', '360']); click('[data-shot="4"]'); click('#copyLook'); page.wait_for_timeout(50)
        log['copied text'] = js('window.__clip'); snap('copied')
        click('[data-shot="9"]'); js(SET, ['mood', 'rain'])
        js("() => { document.getElementById('pasteBox').value = window.__clip }"); click('#applyPaste'); snap('pasted')
        js("() => { document.getElementById('pasteBox').value = 'not json' }"); click('#applyPaste'); snap('pasted junk')
        js("() => { document.getElementById('pasteBox').value = JSON.stringify({rain: 1, fog: 'thick', nope: 3}) }"); click('#applyPaste'); snap('pasted bare settings')
        js('() => { window.__clipFail = true }'); click('#copyLook'); page.wait_for_timeout(50); snap('copy blocked')
        js('() => { window.__clipFail = false }')

        # hooks
        js("window.__city.pause(); window.__city.set({mood:'night', res:360, taa:1, rain:0.5})"); js('window.__city.setShot(11)'); snap('hooks set')
        log['hooks live'] = js("""async () => { window.__city.renderLive(0.3, 3); const a = await window.__hash(document.getElementById('c').toDataURL());
          window.__city.render(0.3, 7); return [a, await window.__hash(document.getElementById('c').toDataURL()), window.__cityDbg.read(window.__cityDbg.rtLDR),
          await window.__hash(window.__cityDbg.png(window.__cityDbg.rtLDR))] }""")

        # stills and loop exports
        js(SET, ['exportAA', '1']); js(SET, ['loop', '2']); js(SET, ['out', '0'])
        click('#still'); wait(page, 'window.__saved.length === 1'); log['still file'] = saved(); snap('still')
        js(SET, ['out', '1080']); js(SET, ['exportMode', '1'])
        click('#still'); wait(page, 'window.__saved.length === 1'); log['still upscaled file'] = saved(); snap('still upscaled')
        js(SET, ['out', '0']); js(SET, ['exportMode', '0'])
        click('#loopx'); log['mid export'] = js(SNAP)['buttons']
        wait(page, 'window.__saved.length === 1', timeout=600000); log['loop file'] = saved(); snap('loop exported')
        js("() => { document.getElementById('loopx').click(); document.getElementById('cancel').click() }")
        wait(page, "document.getElementById('toast').textContent === 'Export cancelled'"); log['cancelled files'] = saved(); snap('cancelled')
        click('#folderx')
        wait(page, "document.getElementById('toast').textContent.startsWith('Saved 48')", timeout=600000)
        log['folder files'] = js('window.__dir'); snap('folder exported')
        js("() => { window.__dir = []; window.__pickError = 'AbortError'; document.getElementById('toast').textContent = ''; document.getElementById('folderx').click() }"); snap('folder pick aborted')
        js("() => { window.__pickError = 'SecurityError'; document.getElementById('folderx').click() }"); snap('folder pick failed')
        b.close()

        # without the downloads capability
        b, page, errs2, _ = harness.open_page(p, INIT + NO_DOWNLOADS)
        js = page.evaluate
        page.wait_for_timeout(300)
        js(SET, ['res', '360']); js(SET, ['out', '0']); js(SET, ['exportAA', '1']); js(SET, ['loop', '2'])
        js("document.getElementById('still').click()"); wait(page, 'window.__saved.length === 1')
        page.wait_for_timeout(100)
        log['fallback still'] = js("async () => [await Promise.all(window.__saved), document.getElementById('modal').className, document.getElementById('modalImg').src.slice(0, 5)]")
        js("() => { window.__saved = []; document.getElementById('modalClose').click(); document.getElementById('loopx').click() }")
        wait(page, 'window.__saved.length === 1', timeout=600000)
        log['fallback loop'] = js("async () => [await Promise.all(window.__saved), document.getElementById('modal').className, document.getElementById('toast').textContent]")
        b.close()
    errs += errs2
    if errs:
        sys.exit('\n'.join(['ERRORS:'] + errs[:30]))
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(log, indent=0, sort_keys=True))
    print(f'{len(log)} entries')


def compare():
    if not BASE.is_file():
        sys.exit('no baseline; run: python3 ui.py capture')
    a, b = (json.loads(f.read_text()) for f in (BASE, NEW))
    failed = [f'{k}: only in one of the two' for k in a.keys() ^ b.keys()]
    for k in a:
        if k in b and a[k] != b[k]:
            fields = [f for f in a[k] if a[k][f] != b[k].get(f)] if isinstance(a[k], dict) else []
            failed.append(f'{k}: ' + (', '.join(fields) or 'differs'))
    print(f'{len(a)} entries;', 'DIFFERENT:' if failed else 'identical to the baseline', *failed[:40], sep='\n')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    mode = sys.argv[1]
    if mode == 'capture':
        record(BASE)
    else:
        if mode == 'diff':
            record(NEW)
        compare()
