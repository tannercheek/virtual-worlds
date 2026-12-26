import type { Mood, Snapshot } from '../engine/io';
import type { CameraView } from '../engine/camera';
import { personOf, personParams } from './person';
import { SCHEMA, isBuilt, readSettings, type Params } from './params';

/**
 * Moods (SPEC §6.11): a named set of settings. Applying one sets only the settings it
 * lists, so a mood never moves the camera or changes the loop.
 */

/**
 * A mood can't set these: they belong to the shot or the export, not the look. A holiday stays
 * as set while moods and shots change (D58). The animation step goes with the loop's length and
 * frame rate, which it has to fit (D66). A camera move belongs to the shot (D67), and so does
 * the person (step 7.5).
 */
export const NOT_IN_MOODS: readonly string[] = [
  'mood',
  'res',
  'fov',
  'camMove',
  'camAmt',
  'camCycles',
  'loop',
  'fps',
  'animStep',
  'out',
  'person',
  'personPose',
  'personResting',
  'personFacing',
  'personX',
  'personY',
  'personZ',
  'holiday',
  'holidayLights',
];

/** The built-ins in the order of DESIGN §4.4, which the mood list follows. */
const BUILTIN_ORDER = [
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
];

/** Built-ins first, in their design order, then the owner's own by name. */
export function sortMoods(moods: readonly Mood[]): Mood[] {
  const rank = (mood: Mood): number => {
    const index = BUILTIN_ORDER.indexOf(mood.id);
    return mood.builtin ? (index < 0 ? BUILTIN_ORDER.length : index) : Infinity;
  };
  return [...moods].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

/** What's wrong with a mood's values, in words. Empty when it's fine. */
export function moodProblems(mood: Mood): string[] {
  const { unknown, invalid } = readSettings(mood.values, NOT_IN_MOODS);
  return [
    ...unknown.map((key) => `"${key}" isn't a setting a mood can change.`),
    ...invalid.map((key) => `"${key}" has a value out of range.`),
  ];
}

/** Sets exactly the settings the mood lists, and remembers which mood it was. */
export function applyMood(params: Params, mood: Mood): void {
  const { values } = readSettings(mood.values, NOT_IN_MOODS);
  Object.assign(params, values, { mood: mood.id });
}

/** `Rainy night, take 2!` → `rainy-night-take-2`. */
export function moodId(name: string): string {
  const id = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return id === '' ? 'mood' : id;
}

/**
 * A new mood from the current settings. It holds every setting a mood can change that's
 * built so far, so settings from later phases stay free to take their own defaults.
 * `taken` are the built-in ids, which an own mood must not reuse.
 */
export function moodFromSettings(name: string, params: Params, taken: ReadonlySet<string>): Mood {
  let id = moodId(name);
  if (taken.has(id)) {
    let n = 2;
    while (taken.has(`${id}-${n}`)) n++;
    id = `${id}-${n}`;
  }
  const values: Record<string, number | string> = {};
  for (const entry of SCHEMA) {
    if (isBuilt(entry) && !NOT_IN_MOODS.includes(entry.key)) values[entry.key] = params[entry.key];
  }
  return { id, name: name.trim(), values };
}

// ---------------------------------------------------------------- copy and paste

const round = (value: number, places: number): number => Number(value.toFixed(places));

/** Every setting and the camera, as copied and as saved with stills (SPEC §6.11). */
export function snapshot(params: Params, view: CameraView): Snapshot {
  return {
    app: 'liminal-town',
    version: 1,
    settings: { ...params },
    camera: {
      p: [round(view.p[0], 3), round(view.p[1], 3), round(view.p[2], 3)],
      yaw: round(view.yaw, 5),
      pitch: round(view.pitch, 5),
      fov: view.fov,
    },
  };
}

/** Settings copied before step 7.5 had `figure` for the lakeside figure, 0 or 1. */
function withoutOldFigure(settings: unknown): unknown {
  if (typeof settings !== 'object' || settings === null || !('figure' in settings)) return settings;
  const { figure, ...rest } = settings;
  return { ...personParams(personOf({ figure: figure === 1 })), ...rest };
}

export interface Pasted {
  values: Partial<Params>;
  camera?: CameraView;
  /** Settings that were left out: unknown, or with a bad value. */
  ignored: string[];
}

function isCamera(value: unknown): value is Omit<CameraView, 'fov'> & { fov?: number } {
  if (typeof value !== 'object' || value === null) return false;
  const camera = value as Record<string, unknown>;
  const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);
  return (
    Array.isArray(camera.p) &&
    camera.p.length === 3 &&
    camera.p.every(finite) &&
    finite(camera.yaw) &&
    finite(camera.pitch) &&
    (camera.fov === undefined || finite(camera.fov))
  );
}

/**
 * Reads copied settings: a whole snapshot, or just its settings. Throws a plain message
 * when the text isn't settings at all.
 */
export function readPasted(text: string): Pasted {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("That doesn't look like copied settings.");
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new Error("That doesn't look like copied settings.");
  }
  const record = data as Record<string, unknown>;
  const settings = withoutOldFigure('settings' in record ? record.settings : record);
  const { values, unknown, invalid } = readSettings(settings);
  if (Object.keys(values).length === 0) throw new Error('No settings found in that text.');
  // Copied before he could breathe (step 7.5b).
  if (values.person !== undefined && values.personResting === undefined) values.personResting = 'still';
  const camera = isCamera(record.camera)
    ? { ...record.camera, fov: record.camera.fov ?? values.fov ?? 55 }
    : undefined;
  return { values, camera, ignored: [...unknown, ...invalid] };
}
