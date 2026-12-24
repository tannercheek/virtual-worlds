/**
 * Saving and loading (SPEC §6.11, §6.12). Built-in shots and moods ship inside the app. The
 * owner's own are kept in the browser, and a backup file carries them between the site and
 * localhost. Stills and loops are downloads, so they land in the Downloads folder. There's no
 * server and no folder access, so this works the same on GitHub Pages and in every browser.
 */
import { download } from './download';
import { safeName } from './names';
import { addPngText, readPngText } from './png-text';
import {
  browserHidden,
  browserShotEdits,
  browserShotOrder,
  browserShots,
  checkOwnShots,
  isBuiltinShotId,
  isNameList,
  isShotEdits,
  keepHidden,
  keepShotEdits,
  keepShotOrder,
  keepShots,
  type Shot,
  type ShotEdits,
  type Vec3,
} from './shot-store';
import { announce, isObject, keepBrowser, oneAtATime, readBrowser } from './store';

// Loops (step 1.10) live in their own file, to keep this one short.
export { addFrame, beginLoop, endLoop, type LoopEnd, type LoopInfo } from './loop-file';
// Shots (steps 1.5 and 5.1) too.
export {
  BUILTIN_SHOTS,
  MAX_SHOT_NAME,
  getHiddenShots,
  getShotEdits,
  getShotOrder,
  getShots,
  isShot,
  putHiddenShots,
  putShotEdits,
  putShotList,
  putShotOrder,
  putShots,
  type Shot,
  type ShotEdit,
  type ShotEdits,
  type Vec3,
} from './shot-store';
export { onPresetsChange } from './store';

export type Settings = Record<string, number | string>;

export interface Mood {
  id: string;
  name: string;
  builtin?: boolean;
  values: Settings;
}

export interface Snapshot {
  app: 'liminal-town';
  version: 1;
  settings: Settings;
  camera: { p: Vec3; yaw: number; pitch: number; fov: number };
}

export interface SavedFile {
  /** The downloaded file's name, e.g. `my-still.png`. */
  fileName: string;
}

/** What a presets backup file holds. */
export interface PresetsBackup {
  app: 'liminal-town';
  kind: 'presets';
  version: 1;
  shots: Shot[];
  moods: Mood[];
  /** Built-in shots the owner deleted. Optional, so a backup made before step 1.5 still loads. */
  hiddenShots?: string[];
  /** New names and default moods for built-in shots (step 5.1). Optional, as above. */
  shotEdits?: ShotEdits;
  /** The order shots are listed in, by id (step 5.1). Optional, as above. */
  shotOrder?: string[];
}

// ---------------------------------------------------------------- built-ins

export const BUILTIN_MOODS: readonly Mood[] = Object.values(
  import.meta.glob<Mood>('/presets/moods/*.json', { eager: true, import: 'default' }),
).sort((a, b) => a.id.localeCompare(b.id));

const BUILTIN_MOOD_IDS = new Set(BUILTIN_MOODS.map((mood) => mood.id));

// ---------------------------------------------------------------- checks

function isMood(value: unknown): value is Mood {
  return (
    isObject(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    value.name.trim() !== '' &&
    isObject(value.values) &&
    (value.builtin === undefined || typeof value.builtin === 'boolean')
  );
}

function isMoodList(value: unknown): value is Mood[] {
  return Array.isArray(value) && value.every(isMood);
}

const byId = (a: { id: string }, b: { id: string }): number => a.id.localeCompare(b.id);

function toJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

// ---------------------------------------------------------------- moods

const MOODS_KEY = 'liminal-town:moods';

const browserMoods = (): Mood[] => readBrowser(MOODS_KEY, isMoodList, []);
const keepMoods = (moods: Mood[]): void => keepBrowser(MOODS_KEY, moods);

/** The built-in moods, then the owner's own. */
export function getMoods(): Promise<Mood[]> {
  return oneAtATime(async () => [...BUILTIN_MOODS, ...browserMoods()]);
}

function checkOwnMood(mood: Mood): void {
  if (!isMood(mood)) throw new Error('A mood needs an id, a name and its values.');
  safeName(mood.id);
  if (mood.builtin || BUILTIN_MOOD_IDS.has(mood.id)) {
    throw new Error("Built-in moods can't be changed. Save it under a new name.");
  }
}

export function putMood(mood: Mood): Promise<Mood> {
  return oneAtATime(async () => {
    checkOwnMood(mood);
    const others = browserMoods().filter((saved) => saved.id !== mood.id);
    keepMoods([...others, mood].sort(byId));
    announce();
    return mood;
  });
}

export function deleteMood(id: string): Promise<void> {
  return oneAtATime(async () => {
    safeName(id);
    if (BUILTIN_MOOD_IDS.has(id)) throw new Error("Built-in moods can't be deleted.");
    const moods = browserMoods();
    if (!moods.some((mood) => mood.id === id)) throw new Error("That mood doesn't exist.");
    keepMoods(moods.filter((mood) => mood.id !== id));
    announce();
  });
}

// ---------------------------------------------------------------- backup

/** `liminal-town-presets_2026-12-15`. The caller passes today's date: the engine never reads the clock. */
function backupName(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `liminal-town-presets_${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Downloads the owner's shots and moods as one file. */
export function backUpPresets(date: Date): Promise<SavedFile> {
  return oneAtATime(async () => {
    const backup: PresetsBackup = {
      app: 'liminal-town',
      kind: 'presets',
      version: 1,
      shots: browserShots(),
      moods: browserMoods(),
      hiddenShots: browserHidden(),
      shotEdits: browserShotEdits(),
      shotOrder: browserShotOrder(),
    };
    const file = new Blob([toJson(backup)], { type: 'application/json' });
    return { fileName: download(file, backupName(date), '.json') };
  });
}

function isBackup(value: unknown): value is PresetsBackup {
  return (
    isObject(value) &&
    value.app === 'liminal-town' &&
    value.kind === 'presets' &&
    value.version === 1 &&
    Array.isArray(value.shots) &&
    isMoodList(value.moods) &&
    (value.hiddenShots === undefined || isNameList(value.hiddenShots)) &&
    (value.shotEdits === undefined || isShotEdits(value.shotEdits)) &&
    (value.shotOrder === undefined || isNameList(value.shotOrder))
  );
}

/**
 * Adds a backup's shots and moods to the browser's. Where both have the same one, the
 * backup's wins. Nothing the browser has is removed. Returns how many came in.
 */
export function restorePresets(file: Blob): Promise<{ shots: number; moods: number }> {
  return oneAtATime(async () => {
    let backup: unknown;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      throw new Error("That file isn't a Liminal Town backup.");
    }
    if (!isBackup(backup)) throw new Error("That file isn't a Liminal Town backup.");
    checkOwnShots(backup.shots);
    backup.moods.forEach(checkOwnMood);
    // Ids of built-ins that no longer exist are dropped rather than refused.
    const hidden = (backup.hiddenShots ?? []).filter(isBuiltinShotId);
    const edits = Object.fromEntries(
      Object.entries(backup.shotEdits ?? {}).filter(([id]) => isBuiltinShotId(id)),
    );

    const shotIds = new Set(backup.shots.map((shot) => shot.id));
    keepShots([...browserShots().filter((shot) => !shotIds.has(shot.id)), ...backup.shots]);
    const moodIds = new Set(backup.moods.map((mood) => mood.id));
    keepMoods(
      [...browserMoods().filter((mood) => !moodIds.has(mood.id)), ...backup.moods].sort(byId),
    );
    keepHidden([...browserHidden(), ...hidden]);
    // Per shot, the backup's change wins. The backup's order wins too, and any shot only
    // this browser has keeps its place after the backup's.
    keepShotEdits({ ...browserShotEdits(), ...edits });
    const order = backup.shotOrder ?? [];
    if (order.length > 0) {
      keepShotOrder([...order, ...browserShotOrder().filter((id) => !order.includes(id))]);
    }
    announce();
    return { shots: backup.shots.length, moods: backup.moods.length };
  });
}

// ---------------------------------------------------------------- stills

/** The keyword a still's settings are stored under inside its PNG. */
export const STILL_SETTINGS_KEY = 'liminal-town';

/** Downloads the still as `<name>.png`, with its settings stored inside the picture. */
export function saveStill(name: string, png: Blob, snapshot: Snapshot): Promise<SavedFile> {
  return oneAtATime(async () => {
    safeName(name);
    const still = await addPngText(png, STILL_SETTINGS_KEY, JSON.stringify(snapshot));
    return { fileName: download(still, name, '.png') };
  });
}

/** The settings stored in a still, or undefined if it has none. */
export async function readStillSettings(png: Blob): Promise<Snapshot | undefined> {
  const text = await readPngText(png, STILL_SETTINGS_KEY);
  if (text === undefined) return undefined;
  try {
    const snapshot: unknown = JSON.parse(text);
    // Its fields are checked by whatever applies it, as with a pasted snapshot.
    return isObject(snapshot) && snapshot.app === 'liminal-town'
      ? (snapshot as unknown as Snapshot)
      : undefined;
  } catch {
    return undefined;
  }
}
