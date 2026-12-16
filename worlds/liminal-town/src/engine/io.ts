/**
 * Saving and loading (SPEC §6.11, §6.12). Built-in shots and moods ship inside the app. The
 * owner's own are kept in the browser, and a backup file carries them between the site and
 * localhost. Stills and loops are downloads, so they land in the Downloads folder. There's no
 * server and no folder access, so this works the same on GitHub Pages and in every browser.
 */
import { download } from './download';
import { safeName } from './names';
import { addPngText, readPngText } from './png-text';
import builtinShotsFile from '../../presets/shots.json';

export type Vec3 = [x: number, y: number, z: number];

export type Settings = Record<string, number | string>;

export interface Shot {
  id: string;
  name: string;
  area: string;
  p: Vec3;
  yaw: number;
  pitch: number;
  fov: number;
  mood?: string;
  builtin?: boolean;
}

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
}

// ---------------------------------------------------------------- built-ins

// The file is an empty list until step 1.5, which TypeScript would read as `never[]`.
export const BUILTIN_SHOTS: readonly Shot[] = builtinShotsFile as Shot[];

export const BUILTIN_MOODS: readonly Mood[] = Object.values(
  import.meta.glob<Mood>('/presets/moods/*.json', { eager: true, import: 'default' }),
).sort((a, b) => a.id.localeCompare(b.id));

const BUILTIN_MOOD_IDS = new Set(BUILTIN_MOODS.map((mood) => mood.id));

// ---------------------------------------------------------------- checks

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isShotList(value: unknown): value is Shot[] {
  return (
    Array.isArray(value) && value.every((shot) => isObject(shot) && typeof shot.id === 'string')
  );
}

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

// ---------------------------------------------------------------- one change at a time

let lastChange: Promise<unknown> = Promise.resolve();

/** Queues every change, so two quick ones can't overwrite each other's work. */
function oneAtATime<T>(change: () => Promise<T>): Promise<T> {
  const result = lastChange.then(change);
  lastChange = result.catch(() => undefined);
  return result;
}

// ---------------------------------------------------------------- the browser's copy

const SHOTS_KEY = 'liminal-town:shots';
const MOODS_KEY = 'liminal-town:moods';

function readBrowser<T>(key: string, isValid: (value: unknown) => value is T, empty: T): T {
  const text = localStorage.getItem(key);
  if (text === null) return empty;
  try {
    const value: unknown = JSON.parse(text);
    if (isValid(value)) return value;
  } catch {
    // Handled the same as a wrong shape, below.
  }
  console.warn(`The browser's copy of your ${key.split(':')[1]} was damaged, so it was ignored.`);
  return empty;
}

const browserShots = (): Shot[] => readBrowser(SHOTS_KEY, isShotList, []);
const browserMoods = (): Mood[] => readBrowser(MOODS_KEY, isMoodList, []);
const keepShots = (shots: Shot[]): void => localStorage.setItem(SHOTS_KEY, JSON.stringify(shots));
const keepMoods = (moods: Mood[]): void => localStorage.setItem(MOODS_KEY, JSON.stringify(moods));

// ---------------------------------------------------------------- shots and moods

/** The owner's own shots (the built-ins are BUILTIN_SHOTS). */
export function getShots(): Promise<Shot[]> {
  return oneAtATime(async () => browserShots());
}

/** Replaces the owner's whole list. */
export function putShots(shots: Shot[]): Promise<Shot[]> {
  return oneAtATime(async () => {
    if (!isShotList(shots)) throw new Error('The shots must be a list.');
    keepShots(shots);
    return shots;
  });
}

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
    isShotList(value.shots) &&
    isMoodList(value.moods)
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
    backup.moods.forEach(checkOwnMood);

    const shotIds = new Set(backup.shots.map((shot) => shot.id));
    keepShots([...browserShots().filter((shot) => !shotIds.has(shot.id)), ...backup.shots]);
    const moodIds = new Set(backup.moods.map((mood) => mood.id));
    keepMoods(
      [...browserMoods().filter((mood) => !moodIds.has(mood.id)), ...backup.moods].sort(byId),
    );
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
