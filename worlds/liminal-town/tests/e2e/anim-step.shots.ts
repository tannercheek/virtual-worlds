import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import rainLate from '../../presets/moods/rain-late.json' with { type: 'json' };
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

const ANIM_STEP_MODULE = '/tests/e2e/fixtures/anim-step.ts';
type AnimStepFixture = typeof import('./fixtures/anim-step');

test('animation step: six frames in a row, Off and 3', async ({ page }) => {
  await openApp(page);
  const shot = (builtinShots as Shot[]).find((candidate) => candidate.id === 'under-the-lamp');
  if (!shot) throw new Error('Missing shot.');
  const look = { ...(rainLate as Mood).values, wind: 1 };
  const sheet = await page.evaluate(
    async ({ module, shot, look }) =>
      ((await import(module)) as AnimStepFixture).stepSheet(shot, look, [1, 3]),
    { module: ANIM_STEP_MODULE, shot, look },
  );
  writeFileSync('tests/artifacts/anim-step.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
