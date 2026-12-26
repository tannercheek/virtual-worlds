/**
 * Every setting, in one list (SPEC §6.10). It drives the control panel, checks moods and
 * pasted settings, and fills the settings saved with stills and loops. The town reads the
 * live values each frame, so changing one changes the picture.
 */

import { PEOPLE, PERSON_POSES, PLACE_LIMIT, RESTS } from '../engine/person';
import { CAMERA_MOVES, MOVE_AMOUNT, MOVE_CYCLES } from '../engine/camera-move';

export const GROUPS = [
  'Atmosphere',
  'Weather',
  'Lights',
  'Detail',
  'Person',
  'PSX look',
  'Camera',
  'Loop & export',
] as const;
export type Group = (typeof GROUPS)[number];

/** Settings from later phases stay hidden until their phase is built. */
export const BUILT_PHASE = 2;

/** Phase 3 settings that already work: they show, and own moods keep them. */
const BUILT_EARLY: readonly string[] = ['mist', 'mistHeight', 'lift', 'horizonColor', 'horizonGlow'];

interface Common {
  key: string;
  label: string;
  group: Group;
  /** The build phase that makes it do something (PLAN.md). */
  phase: 1 | 2 | 3;
  /** Set by clicking in the picture, so it has no control of its own in the panel. */
  hidden?: true;
}

export interface RangeEntry extends Common {
  type: 'range';
  min: number;
  max: number;
  step: number;
  default: number;
}

export interface ColorEntry extends Common {
  type: 'color';
  default: string;
}

export interface SelectOption {
  value: number | string;
  label: string;
}

export interface SelectEntry extends Common {
  type: 'select';
  /** Empty for the mood, whose choices are the moods themselves. */
  options: readonly SelectOption[];
  default: number | string;
}

export type Entry = RangeEntry | ColorEntry | SelectEntry;

const range = <K extends string>(
  key: K,
  label: string,
  group: Group,
  [min, max, step]: [number, number, number],
  value: number,
  phase: Common['phase'] = 1,
) => ({ key, label, group, phase, type: 'range', min, max, step, default: value }) as const;

const color = <K extends string>(key: K, label: string, group: Group, value: string, phase: Common['phase'] = 1) =>
  ({ key, label, group, phase, type: 'color', default: value }) as const;

const place = <K extends string>(key: K, label: string) =>
  ({ ...range(key, label, 'Person', [-PLACE_LIMIT, PLACE_LIMIT, 0.01], 0), hidden: true }) as const;

const heights = [216, 270, 360, 540].map((height) => ({
  value: height,
  label: `${(height * 16) / 9} × ${height}`,
}));

export const SCHEMA = [
  {
    key: 'mood',
    label: 'Mood preset',
    group: 'Atmosphere',
    phase: 1,
    type: 'select',
    options: [],
    default: 'sodium-night',
  },
  range('fog', 'Fog density', 'Atmosphere', [0.012, 0.15, 0.001], 0.045),
  color('fogColor', 'Fog / horizon colour', 'Atmosphere', '#2d2620'),
  color('skyColor', 'Sky colour (overhead)', 'Atmosphere', '#0a0a0e'),
  color('horizonColor', 'Horizon glow colour', 'Atmosphere', '#d9a35a', 3),
  range('horizonGlow', 'Horizon glow', 'Atmosphere', [0, 1, 0.01], 0, 3),
  color('ambientColor', 'Ambient colour', 'Atmosphere', '#2a2c36'),
  range('ambient', 'Ambient strength', 'Atmosphere', [0, 1.5, 0.01], 0.55),
  color('moonColor', 'Moon / sun colour', 'Atmosphere', '#6f7f9f'),
  range('moon', 'Moon / sun strength', 'Atmosphere', [0, 1.5, 0.01], 0.25),
  range('mist', 'Ground mist', 'Atmosphere', [0, 1, 0.01], 0, 3),
  range('mistHeight', 'Mist height (m)', 'Atmosphere', [0.5, 10, 0.1], 3, 3),

  range('rain', 'Rain', 'Weather', [0, 1, 0.01], 0),
  range('snow', 'Snow', 'Weather', [0, 1, 0.01], 0),
  range('snowCover', 'Snow on ground', 'Weather', [0, 1, 0.01], 0),
  range('wet', 'Wet streets', 'Weather', [0, 1, 0.01], 0),
  range('wind', 'Wind', 'Weather', [0, 1, 0.01], 0.35),
  // Flashes per loop (engine/lightning.ts): any amount above 0 gives at least one.
  range('lightning', 'Lightning', 'Weather', [0, 1, 0.01], 0),
  range('drops', 'Drops on window glass', 'Weather', [0, 1, 0.01], 0.6),

  color('lampColor', 'Streetlight colour', 'Lights', '#ff9a3c'),
  range('lamp', 'Streetlights', 'Lights', [0, 2, 0.01], 1),
  range('lampFlicker', 'Streetlight flicker', 'Lights', [0, 1, 0.01], 0.6),
  range('windows', 'Lit windows', 'Lights', [0, 1, 0.01], 0.22),
  color('interiorColor', 'Interior light colour', 'Lights', '#d8f0e0'),
  range('interior', 'Interior lights', 'Lights', [0, 2, 0.01], 1),
  range('interiorFlicker', 'Interior flicker', 'Lights', [0, 1, 0.01], 0.4),
  range('signs', 'Signs & storefronts', 'Lights', [0, 1.5, 0.01], 1),
  // Only does anything with a holiday on (step 6.1).
  range('holidayLights', 'Holiday lights', 'Lights', [0, 1.5, 0.01], 1),

  range('clutter', 'Clutter density', 'Detail', [0, 1, 0.01], 0.6, 2),
  {
    // DESIGN §18: a few quiet decorations, as many as Clutter allows. Words, not numbers, so a
    // still's settings and render.json say which holiday it was, and more can be added.
    key: 'holiday',
    label: 'Holiday',
    group: 'Detail',
    phase: 1,
    type: 'select',
    options: [
      { value: 'off', label: 'Off' },
      { value: 'christmas', label: 'Christmas' },
    ],
    default: 'off',
  },

  {
    // DESIGN §11, step 7.5: one person, where the owner clicks. Nobody unless a shot has him.
    key: 'person',
    label: 'Person',
    group: 'Person',
    phase: 1,
    type: 'select',
    options: [{ value: 'off', label: 'Nobody' }, ...PEOPLE.map(({ who, label }) => ({ value: who, label }))],
    default: 'off',
  },
  {
    key: 'personPose',
    label: 'Pose',
    group: 'Person',
    phase: 1,
    type: 'select',
    options: PERSON_POSES.map(({ pose, label }) => ({ value: pose, label })),
    default: 'standing',
  },
  {
    key: 'personResting',
    label: 'Resting',
    group: 'Person',
    phase: 1,
    type: 'select',
    options: RESTS.map(({ rest, label }) => ({ value: rest, label })),
    default: 'breathing',
  },
  range('personFacing', 'Facing (°)', 'Person', [0, 359, 1], 0),
  place('personX', 'Person, east (m)'),
  place('personY', 'Person, up (m)'),
  place('personZ', 'Person, south (m)'),

  {
    key: 'res',
    label: 'Render resolution',
    group: 'PSX look',
    phase: 1,
    type: 'select',
    options: heights,
    default: 270,
  },
  range('snap', 'Vertex wobble', 'PSX look', [0, 3, 0.25], 1),
  range('affine', 'Texture warp', 'PSX look', [0, 1, 0.05], 0.6),
  range('bits', 'Colour depth (bits)', 'PSX look', [3, 8, 1], 5),
  range('dither', 'Dither', 'PSX look', [0, 1.5, 0.05], 0.8),
  range('grain', 'Grain', 'PSX look', [0, 0.3, 0.01], 0.05),
  range('vignette', 'Vignette', 'PSX look', [0, 1.5, 0.05], 0.5),
  range('sat', 'Saturation', 'PSX look', [0, 1.5, 0.01], 0.85),
  range('contrast', 'Contrast', 'PSX look', [0.5, 1.6, 0.01], 1.05),
  range('bright', 'Brightness', 'PSX look', [-0.3, 0.3, 0.01], 0),
  range('lift', 'Black lift', 'PSX look', [0, 0.15, 0.005], 0, 3),

  range('fov', 'Field of view', 'Camera', [20, 100, 1], 55),
  {
    // SPEC §6.9: set by each shot, like the person, and still unless a shot keeps a move.
    key: 'camMove',
    label: 'Camera move',
    group: 'Camera',
    phase: 1,
    type: 'select',
    options: CAMERA_MOVES.map(({ kind, label }) => ({ value: kind, label })),
    default: 'off',
  },
  range('camAmt', 'Move amount', 'Camera', [MOVE_AMOUNT.min, MOVE_AMOUNT.max, MOVE_AMOUNT.step], MOVE_AMOUNT.default),
  range('camCycles', 'Moves per loop', 'Camera', [MOVE_CYCLES.min, MOVE_CYCLES.max, MOVE_CYCLES.step], MOVE_CYCLES.default),

  range('loop', 'Loop length (s)', 'Loop & export', [2, 20, 0.5], 6),
  {
    key: 'fps',
    label: 'Frame rate',
    group: 'Loop & export',
    phase: 1,
    type: 'select',
    options: [
      { value: 24, label: '24 fps' },
      { value: 30, label: '30 fps' },
    ],
    default: 24,
  },
  {
    // SPEC §6.2: the number of frames each picture is held for, so Off is 1.
    key: 'animStep',
    label: 'Animation step',
    group: 'Loop & export',
    phase: 1,
    type: 'select',
    options: [
      { value: 1, label: 'Off' },
      { value: 2, label: '2 frames' },
      { value: 3, label: '3 frames' },
      { value: 4, label: '4 frames' },
    ],
    default: 1,
  },
  {
    key: 'out',
    label: 'Output size',
    group: 'Loop & export',
    phase: 1,
    type: 'select',
    options: [
      { value: 1080, label: '1080p' },
      { value: 2160, label: '4K (2160p)' },
    ],
    default: 2160,
  },
] as const satisfies readonly Entry[];

type SchemaEntry = (typeof SCHEMA)[number];
export type ParamKey = SchemaEntry['key'];

export type Params = {
  [E in SchemaEntry as E['key']]: E['default'] extends number ? number : string;
};

const ENTRIES = new Map<string, Entry>(SCHEMA.map((entry) => [entry.key, entry]));

export function entryFor(key: string): Entry | undefined {
  return ENTRIES.get(key);
}

export const DEFAULT_PARAMS: Readonly<Params> = Object.freeze(
  Object.fromEntries(SCHEMA.map((entry) => [entry.key, entry.default])) as Params,
);

export function defaultParams(): Params {
  return { ...DEFAULT_PARAMS };
}

/** Whether the panel shows it: its phase is built. */
export function isBuilt(entry: Entry): boolean {
  return entry.phase <= BUILT_PHASE || BUILT_EARLY.includes(entry.key);
}

/** Whether it has a control in the panel. */
export function isShown(entry: Entry): boolean {
  return isBuilt(entry) && !entry.hidden;
}

const COLOR = /^#[0-9a-f]{6}$/i;
const MOOD_ID = /^[a-z0-9_-]{1,200}$/;
// Slider steps like 0.01 aren't exact in binary, so "on a step" allows a hair either side.
const STEP_TOLERANCE = 1e-6;

export function isOnStep(entry: RangeEntry, value: number): boolean {
  const steps = (value - entry.min) / entry.step;
  return Math.abs(steps - Math.round(steps)) < STEP_TOLERANCE;
}

/** Whether `value` is allowed for this setting. Moods are any safe name: some are the owner's. */
export function isValidValue(entry: Entry, value: unknown): boolean {
  switch (entry.type) {
    case 'range':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= entry.min - STEP_TOLERANCE &&
        value <= entry.max + STEP_TOLERANCE
      );
    case 'color':
      return typeof value === 'string' && COLOR.test(value);
    case 'select':
      if (entry.key === 'mood') return typeof value === 'string' && MOOD_ID.test(value);
      return entry.options.some((option) => option.value === value);
  }
}

export interface ReadSettings {
  values: Partial<Params>;
  /** Keys that aren't settings, or are listed in `except`. */
  unknown: string[];
  /** Settings whose value is the wrong kind or out of range. */
  invalid: string[];
}

/**
 * Picks the settings out of something read from a file or pasted. Unknown keys and bad
 * values are left out and listed, so the caller can say what was ignored. Colours come back
 * in lower case, as the colour pickers give them.
 */
export function readSettings(input: unknown, except: readonly string[] = []): ReadSettings {
  const result: ReadSettings = { values: {}, unknown: [], invalid: [] };
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return result;
  const values: Record<string, unknown> = result.values;
  for (const [key, value] of Object.entries(input)) {
    const entry = entryFor(key);
    if (!entry || except.includes(key)) result.unknown.push(key);
    else if (!isValidValue(entry, value)) result.invalid.push(key);
    else values[key] = typeof value === 'string' ? value.toLowerCase() : value;
  }
  return result;
}

/** Sets one setting from a control's text value, turning numbers back into numbers. */
export function setFromText(params: Params, key: ParamKey, text: string): void {
  const entry = entryFor(key);
  if (!entry) return;
  const value = typeof entry.default === 'number' ? Number(text) : text;
  if (isValidValue(entry, value)) (params as Record<string, unknown>)[key] = value;
}
