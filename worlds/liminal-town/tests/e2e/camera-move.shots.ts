import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

const CAMERA_MOVE_MODULE = '/tests/e2e/fixtures/camera-move.ts';
type CameraMoveFixture = typeof import('./fixtures/camera-move');

const SHEETS = [
  ['down-the-road', 1],
  ['down-the-road', 3],
  ['diner-booth', 3],
] as const;

for (const [id, amount] of SHEETS) {
  test(`camera moves: ${id} at amount ${amount}`, async ({ page }) => {
    await openApp(page);
    const shot = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
    if (!shot) throw new Error('Missing shot.');
    const sheet = await page.evaluate(
      async ({ module, shot, amount }) =>
        ((await import(module)) as CameraMoveFixture).moveSheet(shot, amount),
      { module: CAMERA_MOVE_MODULE, shot, amount },
    );
    writeFileSync(
      `tests/artifacts/camera-move-${id}-${amount}.png`,
      Buffer.from(sheet.split(',')[1] ?? '', 'base64'),
    );
  });
}
