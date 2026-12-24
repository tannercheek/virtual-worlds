import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { expect, test, type Page } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import type { Params } from '../../src/state/params';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';
import { writeReport, type Parts } from './perf-report';
import { SITE_URL } from './site-server';

/*
 * The performance report (step 5.2, SPEC §8), drawn by this machine's own graphics card rather
 * than software WebGL: `npm run perf`. Each part is saved as it's measured, into
 * tests/artifacts/perf/, and the last test writes them up as tests/artifacts/perf.md.
 */

const OUT = 'tests/artifacts/perf';
// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const PERF_MODULE = '/tests/e2e/fixtures/perf.ts';
type Perf = typeof import('./fixtures/perf');
type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

const SHOTS = builtinShots as Shot[];
const mood = (id: string): Mood => JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood;
/** A shot's own mood, or Sodium night, which the app opens in. */
const moodOf = (shot: Shot): Mood => mood(shot.mood ?? 'sodium-night');
/** What costs the most to draw: every bit of clutter, puddles, rain and snow. */
const HEAVIEST: Partial<Params> = { clutter: 1, rain: 1, snow: 1, wind: 1, wet: 1, snowCover: 0.6 };

/** SPEC §8. */
const TARGET = { fps: 60, calls: 400, triangles: 400_000, exportFps: 4, startupMs: 4000 };
/** The browser's own frame clock wobbles a little either side of 60. */
const FPS_SLACK = 2;

const save = (part: keyof Parts, value: unknown): void => {
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/${part}.json`, `${JSON.stringify(value, null, 2)}\n`);
};

/* The page's side of each measurement (fixtures/perf.ts). */
const inPage = {
  machine: (page: Page) =>
    page.evaluate(async (module) => ((await import(module)) as Perf).machine(), PERF_MODULE),
  setView: (page: Page, view: View, look: Partial<Params>) =>
    page.evaluate(
      async ({ module, view, look }) => ((await import(module)) as Perf).setView(view, look),
      { module: PERF_MODULE, view, look },
    ),
  previewFps: (page: Page) =>
    page.evaluate(async (module) => ((await import(module)) as Perf).previewFps(), PERF_MODULE),
  frameCost: (page: Page) =>
    page.evaluate(async (module) => ((await import(module)) as Perf).frameCost(30), PERF_MODULE),
  counts: (page: Page, everything = false) =>
    page.evaluate(
      async ({ module, everything }) => ((await import(module)) as Perf).counts(everything),
      { module: PERF_MODULE, everything },
    ),
  sweep: (page: Page, step: number, heights: number[], everything = false) =>
    page.evaluate(
      async ({ module, step, heights, everything }) =>
        ((await import(module)) as Perf).sweep(step, heights, everything),
      { module: PERF_MODULE, step, heights, everything },
    ),
};

const playOrPause = (page: Page) => page.getByRole('button', { name: 'Play or pause' }).click();

let problems: string[] = [];

test.beforeEach(({ page }) => {
  problems = watchForProblems(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('the machine', async ({ page, browser }) => {
  await openApp(page);
  const card = await inPage.machine(page);
  save('machine', {
    ...card,
    cpu: cpus()[0]?.model ?? 'unknown',
    browser: `Chromium ${browser.version()}`,
    date: new Date().toISOString(),
  });
  // Software WebGL would make every frame rate here meaningless.
  expect(card.software).toBe(false);
});

test('startup to first frame, on the site and under npm run dev', async ({ browser }) => {
  test.setTimeout(240_000);
  const firstFrame = async (url: string): Promise<number> => {
    // A fresh browser each time, so nothing is already downloaded or compiled.
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url);
    const handle = await page.waitForFunction(
      () => performance.getEntriesByName('liminal-first-frame')[0]?.startTime,
      null,
      { timeout: 60_000 },
    );
    const ms = Number(await handle.jsonValue());
    await context.close();
    return Math.round(ms);
  };
  const runs = async (url: string): Promise<number[]> => {
    const found: number[] = [];
    for (let i = 0; i < 3; i++) found.push(await firstFrame(url));
    return found;
  };
  // The site as GitHub Pages serves it, built with every model pack that's downloaded.
  const site = await runs(`${SITE_URL}/worlds/liminal-town/`);
  const dev = await runs('/');
  save('startup', { site, dev });
  expect(Math.max(...site)).toBeLessThan(TARGET.startupMs);
});

test('every built-in shot: frame rate, time per frame, draw calls and triangles', async ({ page }) => {
  test.setTimeout(600_000);
  await openApp(page);
  const rows = [];
  for (const shot of SHOTS) {
    const look = moodOf(shot).values;
    await inPage.setView(page, shot, look);
    // The preview playing, as the owner sees it.
    const fps = await inPage.previewFps(page);
    await playOrPause(page);
    const cost = await inPage.frameCost(page);
    const counts = await inPage.counts(page);
    await inPage.setView(page, shot, { ...look, ...HEAVIEST });
    const heaviest = await inPage.counts(page);
    // Before step 5.2: nothing left out for being too far off.
    const before = await inPage.counts(page, true);
    await playOrPause(page);
    const row = { id: shot.id, name: shot.name, area: shot.area, mood: moodOf(shot).name, fps, ...cost, ...counts, heaviest, before };
    console.log(JSON.stringify(row));
    rows.push(row);
  }
  save('shots', rows);
  const slow = rows.filter((row) => row.fps < TARGET.fps - FPS_SLACK);
  expect(slow.map((row) => `${row.id}: ${row.fps.toFixed(1)} fps`)).toEqual([]);
  const heavy = rows.filter(
    (row) => row.heaviest.calls >= TARGET.calls || row.heaviest.triangles >= TARGET.triangles,
  );
  expect(heavy.map((row) => `${row.id}: ${row.heaviest.calls} calls, ${row.heaviest.triangles} triangles`)).toEqual([]);
});

test('flying everywhere: the most any view draws', async ({ page }) => {
  test.setTimeout(600_000);
  await openApp(page);
  await playOrPause(page);
  await inPage.setView(page, { p: [0, 2, 0], yaw: 0, pitch: 0, fov: 55 }, { ...mood('sodium-night').values, ...HEAVIEST });
  const settings = { step: 25, heights: [1.7, 25, 70] };
  const after = await inPage.sweep(page, settings.step, settings.heights);
  const before = await inPage.sweep(page, settings.step, settings.heights, true);
  save('sweep', { ...settings, after, before });
  expect(after.over).toBe(0);
});

test('4K loop export: frames per second', async ({ page }) => {
  test.setTimeout(600_000);
  await openApp(page);
  await playOrPause(page);
  const exportLoop = async (shotId: string, moodId: string, extra: Partial<Params>) => {
    const shot = SHOTS.find((candidate) => candidate.id === shotId);
    if (!shot) throw new Error(`There's no built-in shot called ${shotId}.`);
    const look = { ...mood(moodId).values, ...extra, mood: moodId, loop: 6, fps: 24, out: 2160 };
    await inPage.setView(page, shot, look);
    await page.evaluate(() => window.__town?.transport.loopChanged());
    const started = Date.now();
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 600_000 }),
      page.getByRole('button', { name: 'Export loop' }).click(),
    ]);
    const path = await download.path();
    const seconds = (Date.now() - started) / 1000;
    const frames = 6 * 24;
    return {
      shot: shot.name,
      mood: mood(moodId).name,
      weather: Object.keys(extra).length > 0 ? 'full clutter, rain, snow, wind and grain' : 'as the mood has it',
      frames,
      seconds,
      fps: frames / seconds,
      zipMB: statSync(path).size / 1e6,
    };
  };
  // The owner's check from step 1.10, then the shot with the most to draw, in everything at once.
  const runs = [
    await exportLoop('diner-booth', 'rain-late', {}),
    await exportLoop('gas-payphone', 'rain-late', { ...HEAVIEST, grain: 0.3 }),
  ];
  save('export', runs);
  for (const run of runs) expect(run.fps).toBeGreaterThanOrEqual(TARGET.exportFps);
});

test('write the report', () => {
  const parts: Partial<Parts> = {};
  for (const file of readdirSync(OUT).filter((name) => name.endsWith('.json'))) {
    const key = file.replace('.json', '') as keyof Parts;
    Object.assign(parts, { [key]: JSON.parse(readFileSync(`${OUT}/${file}`, 'utf8')) as unknown });
  }
  writeFileSync('tests/artifacts/perf.md', writeReport(parts, TARGET));
});
