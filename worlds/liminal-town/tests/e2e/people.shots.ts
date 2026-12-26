import { writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { PEOPLE, PERSON_POSES, type ShotPerson } from '../../src/engine/person';
import overcast from '../../presets/moods/overcast.json' with { type: 'json' };
import coldSnow from '../../presets/moods/cold-snow.json' with { type: 'json' };
import rainLate from '../../presets/moods/rain-late.json' with { type: 'json' };
import sodiumNight from '../../presets/moods/sodium-night.json' with { type: 'json' };
import whiteFog from '../../presets/moods/white-fog.json' with { type: 'json' };
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import type { Shot } from '../../src/engine/io';
import type { Params } from '../../src/state/params';
import type { PersonCell, SceneCell } from './fixtures/people';
import { openApp } from './helpers';
import { NO_MODELS_URL } from './no-models-server';

const PEOPLE_MODULE = '/tests/e2e/fixtures/people.ts';
type PeopleFixture = typeof import('./fixtures/people');

function save(file: string, png: string): void {
  writeFileSync(`tests/artifacts/${file}`, Buffer.from(png.split(',')[1] ?? '', 'base64'));
}

/** Everyone in every pose, in flat daylight at a finer size, so a bad joint shows. */
test('people: every pose, front, side and back', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const cells: PersonCell[] = PEOPLE.flatMap(({ who, label }) =>
    [30, 80, 200].flatMap((round) =>
      PERSON_POSES.map(({ pose, label: name }) => ({
        label: `${label}: ${name.toLowerCase()}`,
        person: { who, pose, p: [14.5, pose === 'sitting' ? 0.6 : 0.15, 4.6] as [number, number, number], facing: 270 },
        away: 3.2,
        round,
        look: { ...(overcast.values as Partial<Params>), clutter: 0 },
      })),
    ),
  );
  const png = await page.evaluate(
    async ({ module, cells }) => {
      window.__town?.renderer.setRenderHeight(540);
      return ((await import(module)) as PeopleFixture).personSheet(cells, 4);
    },
    { module: PEOPLE_MODULE, cells },
  );
  save('people-poses.png', png);
});

const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};

type Placing = Omit<SceneCell, 'label' | 'view' | 'look'>;
const cell = (id: string, mood: { name: string; values: object }, placing: Placing): SceneCell => ({
  label: `${shot(id).name}, ${mood.name}`,
  view: shot(id),
  look: mood.values as Partial<Params>,
  ...placing,
});

async function saveScenes(page: Page, file: string, cells: SceneCell[]): Promise<void> {
  const { png, missed } = await page.evaluate(
    async ({ module, cells }) => ((await import(module)) as PeopleFixture).sceneSheet(cells),
    { module: PEOPLE_MODULE, cells },
  );
  save(file, png);
  expect(missed).toEqual([]);
}

/** Step 7.5's contact sheet: four areas, two moods each. */
test('people: four areas in two moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const places: [string, Placing][] = [
    ['across-the-street', { who: 'hoodie', pose: 'pockets', click: { x: 0.1, y: -0.35 }, turn: 60 }],
    ['motel-walkway-of-doors', { who: 'suit', pose: 'standing', click: { x: 0.1, y: -0.3 } }],
    ['park-bench-by-the-pond', { who: 'hoodie', pose: 'sitting', click: { x: 0.04, y: -0.13 } }],
    ['lakeside-overlook-with-car', { who: 'hoodie', pose: 'looking-up', click: { x: -0.2, y: -0.3 }, turn: 180 }],
  ];
  await saveScenes(page, 'people-areas.png', places.flatMap(([id, how]) => [cell(id, sodiumNight, how), cell(id, whiteFog, how)]));
});

test('people: close up, indoors and in weather', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  await saveScenes(page, 'people-more.png', [
    cell('diner-booth', sodiumNight, { who: 'suit', pose: 'standing', click: { x: 0.6, y: -0.4 } }),
    cell('laundromat-window', sodiumNight, { who: 'hoodie', pose: 'standing', click: { x: 0, y: -0.3 } }),
    cell('motel-from-the-bed', rainLate, { who: 'hoodie', pose: 'pockets', click: { x: 0.3, y: -0.5 } }),
    cell('under-the-lamp', coldSnow, { who: 'suit', pose: 'looking-up', click: { x: 0.2, y: -0.5 }, turn: 40 }),
    cell('hall-on-elm', rainLate, { who: 'hoodie', pose: 'pockets', click: { x: 0.2, y: -0.7 }, turn: -90 }),
    cell('forest-lone-bench', overcast, { who: 'suit', pose: 'sitting', click: { x: -0.03, y: -0.05 } }),
  ]);
});

test('people: the stand-in, with no packs', async ({ page }) => {
  await page.goto(NO_MODELS_URL);
  await page.waitForFunction(() => window.__town !== undefined);
  await saveScenes(page, 'people-stand-in.png', [
    cell('across-the-street', sodiumNight, { who: 'hoodie', pose: 'standing', click: { x: 0.1, y: -0.35 } }),
    cell('lakeside-overlook-with-car', whiteFog, { who: 'suit', pose: 'standing', click: { x: -0.2, y: -0.3 } }),
  ]);
});

/** Step 7.5b: one loop of each movement, close up. The last picture lays the far ends over each other. */
test('people: breathing and shifting his weight', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const rows: { name: string; person: Pick<ShotPerson, 'who' | 'pose' | 'resting'>; round: number; ends: [number, number] }[] = [
    { name: 'breathing', person: { who: 'hoodie', pose: 'standing', resting: 'breathing' }, round: 70, ends: [0, 0.4] },
    { name: 'breathing', person: { who: 'suit', pose: 'sitting', resting: 'breathing' }, round: 30, ends: [0, 0.4] },
    { name: 'shifting', person: { who: 'hoodie', pose: 'standing', resting: 'shifting' }, round: 20, ends: [0.25, 0.75] },
    { name: 'shifting', person: { who: 'suit', pose: 'pockets', resting: 'shifting' }, round: 200, ends: [0.25, 0.75] },
  ];
  const cells: PersonCell[] = rows.flatMap(({ name, person, round, ends }) =>
    [0, 0.2, 0.4, 0.6, 0.8, ends].map((at) => ({
      label: `${name}, ${typeof at === 'number' ? `${at * 100}% through` : 'both far ends'}`,
      person: { ...person, p: [14.5, person.pose === 'sitting' ? 0.6 : 0.15, 4.6] as [number, number, number], facing: 270 },
      away: person.pose === 'sitting' ? 2.2 : 2.8,
      round,
      look: { ...(overcast.values as Partial<Params>), clutter: 0, grain: 0, loop: name === 'breathing' ? 4 : 8 },
      at,
    })),
  );
  const png = await page.evaluate(
    async ({ module, cells }) => {
      window.__town?.renderer.setRenderHeight(540);
      return ((await import(module)) as PeopleFixture).personSheet(cells, 6);
    },
    { module: PEOPLE_MODULE, cells },
  );
  save('people-resting.png', png);
});
