/**
 * Saving and loading (SPEC §6.11, §6.12). Built-in shots and moods ship inside the app. The
 * owner's own are kept in the browser and copied to the save folder, whose copy wins. Stills
 * and loops go only into the save folder. There's no server, so this works on GitHub Pages.
 */
import {
  describePath,
  folderState,
  listNames,
  onFolderChange,
  pickFolder,
  readText,
  readyFolder,
  removeFile,
  requestAccess,
  restoreFolder,
  safeName,
  setFolder,
  writeFile,
  writeNewFile,
  type FilePath,
  type FolderState,
} from './save-folder';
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
  /** Inside the save folder, e.g. `stills/my-still.png`. */
  path: string;
}

export { onFolderChange, folderState, type FolderState };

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

function parse(text: string, where: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${where} in your save folder is damaged: it isn't valid JSON.`);
  }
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

// ---------------------------------------------------------------- the folder's copy

const SHOTS_FILE: FilePath = { folders: ['presets'], name: 'shots', extension: '.json' };

const moodFile = (id: string): FilePath => ({
  folders: ['presets', 'moods'],
  name: id,
  extension: '.json',
});

async function folderShots(root: FileSystemDirectoryHandle): Promise<Shot[] | undefined> {
  const text = await readText(root, SHOTS_FILE);
  if (text === undefined) return undefined;
  const shots = parse(text, describePath(SHOTS_FILE));
  if (!isShotList(shots)) {
    throw new Error(`${describePath(SHOTS_FILE)} in your save folder isn't a list of shots.`);
  }
  return shots;
}

async function folderMoods(root: FileSystemDirectoryHandle): Promise<Mood[]> {
  const ids = await listNames(root, ['presets', 'moods'], '.json');
  const moods = await Promise.all(
    ids.map(async (id) => {
      const mood = parse((await readText(root, moodFile(id))) ?? '', describePath(moodFile(id)));
      // A file that isn't one of the owner's moods is left alone rather than guessed at.
      return isMood(mood) && mood.id === id && !mood.builtin ? mood : undefined;
    }),
  );
  return moods.filter((mood) => mood !== undefined);
}

/** The folder's copy wins. Anything that's only in the browser is added to the folder. */
async function syncPresets(root: FileSystemDirectoryHandle): Promise<void> {
  const shotsInFolder = await folderShots(root);
  const knownShots = new Set((shotsInFolder ?? []).map((shot) => shot.id));
  const newShots = browserShots().filter((shot) => !knownShots.has(shot.id));
  const shots = [...(shotsInFolder ?? []), ...newShots];
  if (shotsInFolder === undefined || newShots.length > 0) {
    await writeFile(root, SHOTS_FILE, toJson(shots));
  }
  keepShots(shots);

  const moodsInFolder = await folderMoods(root);
  const knownMoods = new Set(moodsInFolder.map((mood) => mood.id));
  const newMoods = browserMoods().filter((mood) => !knownMoods.has(mood.id));
  for (const mood of newMoods) await writeFile(root, moodFile(mood.id), toJson(mood));
  keepMoods([...moodsInFolder, ...newMoods].sort(byId));
}

// ---------------------------------------------------------------- the save folder

let lastChange: Promise<unknown> = Promise.resolve();

/** Queues every change, so two quick saves can't write the same file at once. */
function oneAtATime<T>(change: () => Promise<T>): Promise<T> {
  const result = lastChange.then(change);
  lastChange = result.catch(() => undefined);
  return result;
}

/** Run once when the app opens: reconnects last visit's folder if the browser allows it. */
export function startSaving(): Promise<FolderState> {
  return oneAtATime(async () => {
    await restoreFolder();
    const root = readyFolder();
    if (root) await syncPresets(root);
    return folderState();
  });
}

async function connect(root: FileSystemDirectoryHandle): Promise<FolderState> {
  await setFolder(root);
  await syncPresets(root);
  return folderState();
}

async function choose(): Promise<FolderState> {
  const picked = await pickFolder();
  return picked ? connect(picked) : folderState();
}

async function allow(): Promise<FolderState> {
  const root = (await requestAccess()) ? readyFolder() : undefined;
  if (root) await syncPresets(root);
  return folderState();
}

/** Makes `root` the save folder and brings the presets in step. Tests pass their own folder. */
export function connectSaveFolder(root: FileSystemDirectoryHandle): Promise<FolderState> {
  return oneAtATime(() => connect(root));
}

/** Opens the folder picker. If the owner cancels, nothing changes. Call it from a click. */
export function chooseSaveFolder(): Promise<FolderState> {
  return oneAtATime(choose);
}

/** Asks the browser for access again. Call it from a click. */
export function allowSaveFolder(): Promise<FolderState> {
  return oneAtATime(allow);
}

/** The folder, asking for one (or for access) first if needed. */
async function folderForSaving(): Promise<FileSystemDirectoryHandle> {
  const before = folderState();
  if (before.kind === 'unsupported') throw new Error('Saving files needs Chrome or Edge.');
  if (before.kind === 'none') await choose();
  if (before.kind === 'needs-permission') await allow();

  const root = readyFolder();
  if (root) return root;
  const after = folderState();
  if (after.kind === 'needs-permission') {
    throw new Error(`Liminal Town isn't allowed to save in "${after.name}", so nothing was saved.`);
  }
  throw new Error('No save folder was chosen, so nothing was saved.');
}

/** With no folder chosen, presets stay in the browser until one is. */
async function presetFolder(): Promise<FileSystemDirectoryHandle | undefined> {
  const { kind } = folderState();
  return kind === 'none' || kind === 'unsupported' ? undefined : folderForSaving();
}

// ---------------------------------------------------------------- shots and moods

/** The owner's own shots (the built-ins are BUILTIN_SHOTS). */
export function getShots(): Promise<Shot[]> {
  return oneAtATime(async () => browserShots());
}

/** Replaces the owner's whole list. */
export function putShots(shots: Shot[]): Promise<Shot[]> {
  return oneAtATime(async () => {
    if (!isShotList(shots)) throw new Error('The shots must be a list.');
    const root = await presetFolder();
    if (root) await writeFile(root, SHOTS_FILE, toJson(shots));
    keepShots(shots);
    return shots;
  });
}

/** The built-in moods, then the owner's own. */
export function getMoods(): Promise<Mood[]> {
  return oneAtATime(async () => [...BUILTIN_MOODS, ...browserMoods()]);
}

export function putMood(mood: Mood): Promise<Mood> {
  return oneAtATime(async () => {
    if (!isMood(mood)) throw new Error('A mood needs an id, a name and its values.');
    safeName(mood.id);
    if (mood.builtin || BUILTIN_MOOD_IDS.has(mood.id)) {
      throw new Error("Built-in moods can't be changed. Save it under a new name.");
    }
    const root = await presetFolder();
    if (root) await writeFile(root, moodFile(mood.id), toJson(mood));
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
    const root = await presetFolder();
    if (root) await removeFile(root, moodFile(id));
    keepMoods(moods.filter((mood) => mood.id !== id));
  });
}

// ---------------------------------------------------------------- stills

/** `name` has no extension. The saved name can gain a `-2` if it's taken, so use the result. */
export function saveStill(name: string, png: Blob, snapshot: Snapshot): Promise<SavedFile> {
  return oneAtATime(async () => {
    safeName(name);
    // Also check the longest name it could end up with, so a suffix can't push it over the limit.
    safeName(`${name}-99`);
    const root = await folderForSaving();

    for (let copy = 1; copy <= 99; copy++) {
      const picture: FilePath = {
        folders: ['stills'],
        name: copy === 1 ? name : `${name}-${copy}`,
        extension: '.png',
      };
      const settings: FilePath = { ...picture, extension: '.json' };

      if (!(await writeNewFile(root, picture, png))) continue;
      let savedSettings = false;
      try {
        savedSettings = await writeNewFile(root, settings, toJson(snapshot));
      } finally {
        // Don't leave a picture without its settings. This call created the PNG.
        if (!savedSettings) await removeFile(root, picture);
      }
      if (savedSettings) return { path: describePath(picture) };
    }
    throw new Error('Too many stills already have that name.');
  });
}
