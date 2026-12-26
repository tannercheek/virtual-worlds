import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import type { Mood } from '../../src/engine/io';
import {
  NOT_IN_MOODS,
  applyMood,
  moodFromSettings,
  moodId,
  moodProblems,
  readPasted,
  snapshot,
  sortMoods,
} from '../../src/state/moods';
import {
  DEFAULT_PARAMS,
  GROUPS,
  SCHEMA,
  defaultParams,
  entryFor,
  isBuilt,
  isOnStep,
  isValidValue,
  readSettings,
} from '../../src/state/params';

const MOOD_FOLDER = 'presets/moods';
const moodFiles = readdirSync(MOOD_FOLDER).filter((name) => name.endsWith('.json'));
const builtinMoods = moodFiles.map(
  (name) => JSON.parse(readFileSync(`${MOOD_FOLDER}/${name}`, 'utf8')) as Mood,
);

describe('the schema', () => {
  test.each(SCHEMA.map((entry) => [entry.key, entry] as const))('%s is complete', (_, entry) => {
    expect(entry.label.trim()).not.toBe('');
    expect(GROUPS).toContain(entry.group);
    expect([1, 2, 3]).toContain(entry.phase);
    if (entry.type === 'range') {
      expect(entry.min).toBeLessThan(entry.max);
      expect(entry.step).toBeGreaterThan(0);
      expect(entry.default).toBeGreaterThanOrEqual(entry.min);
      expect(entry.default).toBeLessThanOrEqual(entry.max);
      // Otherwise the slider would show the default at a nearby step instead.
      expect(isOnStep(entry, entry.default)).toBe(true);
    }
    if (entry.type === 'select' && entry.key !== 'mood') {
      expect(entry.options.length).toBeGreaterThan(1);
      expect(entry.options.map((option) => option.value)).toContain(entry.default);
    }
    expect(isValidValue(entry, entry.default)).toBe(true);
  });

  test('every key appears once', () => {
    const keys = SCHEMA.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  test('the default mood is a built-in mood', () => {
    expect(builtinMoods.map((mood) => mood.id)).toContain(DEFAULT_PARAMS.mood);
  });

  test('Phase 1 and 2 settings are shown, and so are Phase 3’s mist, lift and horizon glow: all of Phase 3 that has been built', () => {
    const later = SCHEMA.filter((entry) => !isBuilt(entry)).map((entry) => entry.key);
    expect(later).toEqual([]);
    expect(entryFor('clutter') && isBuilt(entryFor('clutter') ?? SCHEMA[0])).toBe(true);
  });

  test('the defaults are the prototype’s, which the golden images were drawn with', () => {
    expect(DEFAULT_PARAMS).toMatchObject({
      fog: 0.045,
      res: 270,
      snap: 1,
      affine: 0.6,
      bits: 5,
      dither: 0.8,
      grain: 0.05,
      vignette: 0.5,
      sat: 0.85,
      contrast: 1.05,
      bright: 0,
      loop: 6,
      fps: 24,
      animStep: 1,
      camMove: 'off',
    });
  });

  test('a mood never sets a camera move: it belongs to the shot (D67)', () => {
    expect(NOT_IN_MOODS).toEqual(expect.arrayContaining(['camMove', 'camAmt', 'camCycles']));
  });
});

describe('built-in moods', () => {
  test('there are the 7 from the prototype, the 4 from the references (step 3.4) and Christmas Eve (step 6.2)', () => {
    expect(builtinMoods.map((mood) => mood.id).sort()).toEqual([
      'amber-dusk-rain',
      'blue-hour',
      'christmas-eve',
      'cold-snow',
      'mercury',
      'overcast',
      'purple-haze',
      'rain-late',
      'snow-night',
      'sodium-night',
      'warm-window',
      'white-fog',
    ]);
  });

  test.each(builtinMoods.map((mood) => [mood.id, mood] as const))('%s is valid', (id, mood) => {
    expect(`${id}.json`).toBe(moodFiles.find((name) => name === `${id}.json`));
    expect(mood.builtin).toBe(true);
    expect(mood.name.trim()).not.toBe('');
    expect(moodProblems(mood)).toEqual([]);
    for (const [key, value] of Object.entries(mood.values)) {
      const entry = entryFor(key);
      expect(entry && isBuilt(entry), key).toBe(true);
      if (entry?.type === 'range') expect(isOnStep(entry, value as number), key).toBe(true);
    }
    // DESIGN §4.4: a mood that lists no weather sets it all to 0.
    for (const key of ['rain', 'snow', 'snowCover', 'wet', 'lightning']) expect(mood.values).toHaveProperty(key);
    // Settings any built-in changes are set by every built-in, so nothing carries over from
    // the mood before (D19, D38, D41).
    for (const key of ['signs', 'mist', 'mistHeight', 'horizonGlow', 'lift', 'dither', 'interiorFlicker']) {
      expect(mood.values, key).toHaveProperty(key);
    }
    // A glow needs its colour, or it would take whatever colour was set before.
    if ((mood.values.horizonGlow as number) > 0) expect(mood.values).toHaveProperty('horizonColor');
  });

  // DESIGN §4.4, as written: the four moods from the references, and Christmas Eve.
  test.each([
    ['purple-haze', { fog: 0.06, fogColor: '#4b4058', skyColor: '#3a3245', ambientColor: '#6a5c78', ambient: 0.8, moonColor: '#9a8ab8', moon: 0.3, lampColor: '#ffb070', lamp: 0.6, windows: 0.1, interiorColor: '#d8f0e0', interior: 0.8, rain: 0, snow: 0.15, snowCover: 0, wet: 0, wind: 0.2, sat: 0.7, contrast: 0.92, lift: 0.05, dither: 1, mist: 0.2 }],
    ['cold-snow', { fog: 0.05, fogColor: '#5a6270', skyColor: '#3b424e', ambientColor: '#7a8496', ambient: 0.85, moonColor: '#9aa8c0', moon: 0.35, lampColor: '#ffa04a', lamp: 0.7, windows: 0.35, interiorColor: '#ffc890', interior: 1, rain: 0, snow: 0.8, snowCover: 0.9, wet: 0, wind: 0.3, sat: 0.55, contrast: 0.9, lift: 0.05 }],
    ['amber-dusk-rain', { fog: 0.035, fogColor: '#59605a', skyColor: '#6e6a5c', ambientColor: '#6a716a', ambient: 0.85, moonColor: '#d8b080', moon: 0.25, lampColor: '#ff9a3c', lamp: 0.2, windows: 0.08, interiorColor: '#ffc890', interior: 0.8, rain: 0.6, snow: 0, snowCover: 0, wet: 0.9, wind: 0.4, sat: 0.7, contrast: 0.95, lift: 0.04, horizonColor: '#d9a35a', horizonGlow: 0.6, mist: 0.5, mistHeight: 3 }],
    ['warm-window', { fog: 0.045, fogColor: '#2c3240', skyColor: '#121722', ambientColor: '#3a4458', ambient: 0.7, moonColor: '#7a8cb0', moon: 0.3, lampColor: '#ffa04a', lamp: 0.9, windows: 0.5, interiorColor: '#ffc890', interior: 1.2, rain: 0, snow: 0.6, snowCover: 0.8, wet: 0, sat: 0.8, contrast: 1, lift: 0.03, interiorFlicker: 0 }],
    ['christmas-eve', { fog: 0.045, fogColor: '#3c404b', skyColor: '#15171e', ambientColor: '#59617a', ambient: 0.7, moonColor: '#8d9cc0', moon: 0.3, lampColor: '#ffa04a', lamp: 1, windows: 0.5, interiorColor: '#ffc890', interior: 1.2, rain: 0, snow: 0.6, snowCover: 0.9, wet: 0, wind: 0.2, sat: 0.8, contrast: 0.95, lift: 0.05 }],
  ])('%s has DESIGN’s values', (id, values) => {
    expect(builtinMoods.find((mood) => mood.id === id)?.values).toMatchObject(values);
  });

  test('Christmas Eve only uses values another built-in already has, so it brings no new hues (DESIGN §4)', () => {
    const eve = builtinMoods.find((mood) => mood.id === 'christmas-eve');
    const others = builtinMoods.filter((mood) => mood !== eve);
    for (const [key, value] of Object.entries(eve?.values ?? {})) {
      expect(others.some((mood) => mood.values[key] === value), key).toBe(true);
    }
  });

  test('sodium night is exactly the defaults', () => {
    const sodium = builtinMoods.find((mood) => mood.id === 'sodium-night');
    for (const [key, value] of Object.entries(sodium?.values ?? {})) {
      expect(DEFAULT_PARAMS[key as keyof typeof DEFAULT_PARAMS], key).toBe(value);
    }
  });
});

describe('applying a mood', () => {
  test('sets exactly the settings it lists, and its name', () => {
    const params = defaultParams();
    params.loop = 12;
    params.res = 540;
    const before = { ...params };
    const mood: Mood = { id: 'test', name: 'Test', values: { fog: 0.1, rain: 0.5 } };
    applyMood(params, mood);
    expect(params).toEqual({ ...before, fog: 0.1, rain: 0.5, mood: 'test' });
  });

  test('skips settings a mood may not change, and bad values', () => {
    const params = defaultParams();
    const mood: Mood = {
      id: 'odd',
      name: 'Odd',
      values: { fov: 20, loop: 3, fog: 9, made_up: 1, rain: 0.25 },
    };
    expect(moodProblems(mood)).toHaveLength(4);
    applyMood(params, mood);
    expect(params).toEqual({ ...defaultParams(), rain: 0.25, mood: 'odd' });
  });
});

describe('saving a mood', () => {
  test('names become safe ids', () => {
    expect(moodId('Rainy night, take 2!')).toBe('rainy-night-take-2');
    expect(moodId('  ')).toBe('mood');
    expect(moodId('Café')).toBe('cafe');
  });

  test('never takes a built-in id', () => {
    const taken = new Set(['sodium-night', 'sodium-night-2']);
    expect(moodFromSettings('Sodium night', defaultParams(), taken).id).toBe('sodium-night-3');
  });

  test('keeps every setting a mood may change, and nothing else', () => {
    const mood = moodFromSettings('Mine', defaultParams(), new Set());
    const expected = SCHEMA.filter((entry) => isBuilt(entry) && !NOT_IN_MOODS.includes(entry.key));
    expect(Object.keys(mood.values).sort()).toEqual(expected.map((entry) => entry.key).sort());
    expect(moodProblems(mood)).toEqual([]);
  });
});

test('moods list the built-ins in design order, then the owner’s by name', () => {
  const sorted = sortMoods([
    { id: 'zed', name: 'Zed', values: {} },
    ...builtinMoods,
    { id: 'abc', name: 'Abc', values: {} },
  ]);
  expect(sorted.map((mood) => mood.id)).toEqual([
    'sodium-night',
    'rain-late',
    'snow-night',
    'blue-hour',
    'mercury',
    'overcast',
    'white-fog',
    'purple-haze',
    'cold-snow',
    'amber-dusk-rain',
    'warm-window',
    'christmas-eve',
    'abc',
    'zed',
  ]);
});

describe('copy and paste', () => {
  const view = { p: [1.23456, 2, -3] as [number, number, number], yaw: 0.5, pitch: -0.1, fov: 48 };

  test('a copied snapshot pastes back to the same settings and camera', () => {
    const params = { ...defaultParams(), fog: 0.1, fogColor: '#123abc', res: 540, fov: 48 };
    const pasted = readPasted(JSON.stringify(snapshot(params, view)));
    expect(pasted.values).toEqual(params);
    expect(pasted.camera).toEqual({ ...view, p: [1.235, 2, -3] });
    expect(pasted.ignored).toEqual([]);
  });

  test('plain settings paste too, and unknown or bad ones are listed', () => {
    const pasted = readPasted('{"fog": 0.05, "nope": 1, "bits": 99}');
    expect(pasted.values).toEqual({ fog: 0.05 });
    expect(pasted.ignored).toEqual(['nope', 'bits']);
    expect(pasted.camera).toBeUndefined();
  });

  test('text that is not settings is refused in words', () => {
    expect(() => readPasted('hello')).toThrow("doesn't look like copied settings");
    expect(() => readPasted('{"hello": 1}')).toThrow('No settings');
  });

  test('colours are read in lower case, as the colour pickers give them', () => {
    expect(readSettings({ fogColor: '#ABCDEF' }).values).toEqual({ fogColor: '#abcdef' });
  });
});
