import { test } from '@playwright/test';
import overcast from '../../presets/moods/overcast.json' with { type: 'json' };
import { openApp } from './helpers';

/* Walk mode (steps 7.10 and 7.10b): what's seen on the way through each door, and jumping up onto things, and the controls. */

const DOORWAYS_MODULE = '/src/world/doorways.ts';
type Doorways = typeof import('../../src/world/doorways');

const STAGES = ['as you come near', 'open', 'inside, looking back', 'on the way out'];
const ROWS = [
  { id: 'diner', name: 'Diner', holiday: '' },
  { id: 'laundromat', name: 'Laundromat', holiday: '' },
  { id: 'gas-store', name: 'Gas station store', holiday: '' },
  { id: 'motel-room', name: 'Motel, room 1', holiday: '' },
  { id: 'school', name: 'School', holiday: '' },
  { id: 'diner', name: 'Diner at Christmas', holiday: 'christmas' },
];

test('through every door', async ({ page }) => {
  test.slow();
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
  const png = await page.evaluate(
    async ({ module, rows, stages }) => {
      const { DOORWAYS } = (await import(module)) as Doorways;
      const town = window.__town;
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      const sheet = document.createElement('canvas');
      const [width, height, label] = [480, 270, 24];
      sheet.width = width * stages.length;
      sheet.height = (height + label) * rows.length;
      const context = sheet.getContext('2d');
      if (!town || !canvas || !context) throw new Error('The app has no test hooks.');
      context.imageSmoothingEnabled = false;
      context.font = '14px sans-serif';
      context.fillStyle = '#ddd';
      rows.forEach(({ id, name, holiday }, row) => {
        const door = DOORWAYS.find((one) => one.id === id);
        if (!door) throw new Error(`There is no ${id} door.`);
        Object.assign(town.params, { holiday, clutter: holiday ? 1 : 0.6 });
        town.drawAt(0);
        // Everyone comes in from the street: from the low side of the wall, or the high.
        const inwards = id === 'laundromat' || id === 'motel-room' || id === 'school' ? -1 : 1;
        const [street, room] = inwards > 0 ? door.through : [door.through[1], door.through[0]];
        const across = (door.along[0] + door.along[1]) / 2;
        const ahead = door.axis === 'z' ? (inwards > 0 ? Math.PI : 0) : inwards > 0 ? -Math.PI / 2 : Math.PI / 2;
        const out = -inwards as 1 | -1;
        const views = [
          { on: street - inwards * 2.6, yaw: ahead, share: 0.45, way: inwards },
          { on: street - inwards * 1.6, yaw: ahead, share: 1, way: inwards },
          { on: room + inwards * 2, yaw: ahead + Math.PI, share: 1, way: inwards },
          { on: room + inwards * 2.4, yaw: ahead + Math.PI, share: 0.6, way: out },
        ] as const;
        views.forEach(({ on, yaw, share, way }, i) => {
          const [y, x, top] = [door.floor + 1.6, i * width, row * (height + label)];
          town.fly.setView({ p: door.axis === 'z' ? [across, y, on] : [on, y, across], yaw, pitch: 0, fov: 60 });
          town.drawAt(0.37, [{ door, share, way }]);
          context.fillText(`${name}: ${stages[i]}`, x + 8, top + 17);
          context.drawImage(canvas, x, top + label, width, height);
        });
      });
      return sheet.toDataURL('image/png');
    },
    { module: DOORWAYS_MODULE, rows: ROWS, stages: STAGES },
  );
  await page.setViewportSize({ width: 480 * STAGES.length, height: 294 * ROWS.length });
  await page.setContent(`<body style="margin:0;background:#111"><img src="${png}" style="display:block"></body>`);
  await page.screenshot({ path: 'tests/artifacts/walking-doors.png' });
});

const WALKING_MODULE = '/src/world/walking.ts';
type WalkingModule = typeof import('../../src/world/walking');

const JUMPS = [
  { name: "The park's picnic table", from: [22, -72.4], to: [22, -70.1] },
  { name: 'A bench by the pond', from: [41.2, -130.3], to: [41.2, -128.42] },
  { name: 'A car in the car park, from its hood', from: [-77.4, 31.75], to: [-81.6, 31.75] },
] as const;

test('jumping up onto things', async ({ page }) => {
  test.slow();
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
  const png = await page.evaluate(
    async ({ module, jumps, look }) => {
      const { Walker } = (await import(module)) as WalkingModule;
      const town = window.__town;
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      const sheet = document.createElement('canvas');
      const [width, height, label] = [640, 360, 24];
      sheet.width = width * 3;
      sheet.height = (height + label) * jumps.length;
      const context = sheet.getContext('2d');
      if (!town || !canvas || !context) throw new Error('The app has no test hooks.');
      context.imageSmoothingEnabled = false;
      context.font = '14px sans-serif';
      context.fillStyle = '#ddd';
      Object.assign(town.params, look);
      town.drawAt(0);
      jumps.forEach(({ name, from, to }, row) => {
        const walker = new Walker(town.walkable);
        const yaw = Math.atan2(-(to[0] - from[0]), -(to[1] - from[1]));
        const draw = (p: readonly [number, number, number], column: number, stage: string): void => {
          town.fly.setView({ p: [...p], yaw, pitch: -0.22, fov: 60 });
          town.drawAt(0.37, []);
          const top = row * (height + label);
          context.fillText(`${name}: ${stage}, eye ${p[1].toFixed(2)} m`, column * width + 8, top + 17);
          context.drawImage(canvas, column * width, top + label, width, height);
        };
        let { p } = walker.stand({ p: [from[0], 1.6, from[1]], yaw, pitch: 0 });
        draw(p, 0, 'on the ground');
        let top = p;
        let hasLanded = false;
        for (let i = 0; i < 400; i++) {
          const [dx, dz] = [to[0] - p[0], to[1] - p[2]];
          const left = Math.hypot(dx, dz);
          const step = left < 0.05 ? 0 : Math.min(1, 2.6 / 60 / left);
          if (step > 0) walker.jump();
          const next = walker.walk(p, dx * step, dz * step, false, 1 / 60);
          if (next[1] < p[1]) hasLanded = true;
          p = next;
          if (!hasLanded && p[1] > top[1]) top = p;
        }
        draw(top, 1, 'at the top of a jump');
        draw(p, 2, 'up on it');
      });
      return sheet.toDataURL('image/png');
    },
    { module: WALKING_MODULE, jumps: JUMPS, look: overcast.values },
  );
  await page.setViewportSize({ width: 1920, height: 384 * JUMPS.length });
  await page.setContent(`<body style="margin:0;background:#111"><img src="${png}" style="display:block"></body>`);
  await page.screenshot({ path: 'tests/artifacts/walking-jump.png' });
});

test('the controls', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('details[aria-label="Atmosphere"], details[aria-label="Weather"]').evaluateAll((all) => all.forEach((one) => ((one as HTMLDetailsElement).open = false)));
  await page.locator('details[aria-label="Camera"]').evaluate((section: HTMLDetailsElement) => (section.open = true));
  await page.keyboard.press('v');
  await page.getByRole('group', { name: 'Getting about' }).scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'tests/artifacts/walking-controls.png' });
});
