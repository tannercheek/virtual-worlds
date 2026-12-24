import { readFileSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

const REFS_MODULE = '/tests/e2e/fixtures/refs.ts';
type RefsFixture = typeof import('./fixtures/refs');

const moodFile = (id: string) => JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood;
const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`No built-in shot "${id}".`);
  return found;
};
/** A view for this sheet only, where an area the reference shows isn't built yet (Phase 4). */
const view = (name: string, p: Shot['p'], yaw: number, pitch: number, fov = 55): Shot => ({
  id: name,
  name,
  area: 'downtown',
  p,
  yaw,
  pitch,
  fov,
});

/**
 * Each new mood (DESIGN §4.4 †) beside the reference it comes from, in the closest views the
 * town has so far. The apartment shots (step 4.4) follow refs 1 and 4; the overlook comes later.
 */
const ROWS = [
  {
    id: 'cold-snow',
    ref: 'ref-1-snow-high-window.jpg',
    views: [shot('apartments-high-window'), shot('apartments-playground')],
  },
  {
    id: 'amber-dusk-rain',
    ref: 'ref-2-lake-overlook-rain.jpg',
    views: [shot('water-check-lake'), shot('water-check-low')],
  },
  {
    id: 'purple-haze',
    ref: 'ref-3-psx-carpark-purple.jpg',
    views: [shot('parking-lot'), view('The parked car', [9, 1.3, 18], -0.45, -0.1, 55)],
  },
  {
    id: 'warm-window',
    ref: 'ref-4-crt-desk-snow-window.jpg',
    views: [shot('apartments-crt-desk'), shot('apartments-high-window')],
  },
];

test('moods vs refs: each new mood beside its reference', async ({ page }) => {
  await openApp(page);
  const rows = ROWS.map(({ id, ref, views }) => {
    const mood = moodFile(id);
    return {
      picture: `/reference/moodboard/${ref}`,
      title: `${ref.replace('.jpg', '')}  →  ${mood.name}`,
      look: { ...mood.values, mood: id },
      views,
    };
  });
  const sheet = await page.evaluate(
    async ({ module, rows }) => ((await import(module)) as RefsFixture).refSheet(rows),
    { module: REFS_MODULE, rows },
  );
  writeFileSync('tests/artifacts/moods-vs-refs.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
