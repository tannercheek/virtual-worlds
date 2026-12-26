/**
 * Shots in the browser's storage (SPEC §6.9, §6.11). The built-ins ship inside the app and
 * never change. The owner's own shots are kept whole. What the owner changes about a built-in
 * (its name, default mood and camera move) and the order shots are listed in are kept beside them, so
 * the built-in's record itself always stays as shipped (step 5.1).
 */
import { isShotMove, sameMove, type ShotMove } from './camera-move';
import { isSafeName, safeName } from './names';
import { isShotPerson, type ShotPerson } from './person';
import { announce, isObject, keepBrowser, oneAtATime, readBrowser } from './store';
import builtinShotsFile from '../../presets/shots.json';

export type Vec3 = [x: number, y: number, z: number];

export interface Shot {
  id: string;
  name: string;
  area: string;
  p: Vec3;
  yaw: number;
  pitch: number;
  fov: number;
  /** The mood the shot opens in. Left out, opening it keeps the mood as it is. */
  mood?: string;
  /** The person, where he was placed (DESIGN §11). Left out, nobody's there. */
  person?: ShotPerson;
  /** Only in views saved before step 7.5: the figure at the lake's wall (state/person.ts). */
  figure?: boolean;
  /** How the camera moves over the loop. Left out, it stays still. */
  move?: ShotMove;
  builtin?: boolean;
}

/** What the owner changed about one built-in shot. Anything left out is as shipped. */
export interface ShotEdit {
  name?: string;
  mood?: string;
  move?: ShotMove;
}

/** By built-in shot id. */
export type ShotEdits = Record<string, ShotEdit>;

/** The longest name a shot can be given, which also keeps its button a sensible size. */
export const MAX_SHOT_NAME = 60;

// Checked by a unit test, so the cast only saves TypeScript from reading the whole file.
export const BUILTIN_SHOTS: readonly Shot[] = builtinShotsFile as Shot[];

const BUILTIN_SHOT_IDS = new Set(BUILTIN_SHOTS.map((shot) => shot.id));

export const isBuiltinShotId = (id: string): boolean => BUILTIN_SHOT_IDS.has(id);

// ---------------------------------------------------------------- checks

const isNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export function isShot(value: unknown): value is Shot {
  return (
    isObject(value) &&
    isSafeName(value.id) &&
    typeof value.name === 'string' &&
    value.name.trim() !== '' &&
    isSafeName(value.area) &&
    Array.isArray(value.p) &&
    value.p.length === 3 &&
    value.p.every(isNumber) &&
    isNumber(value.yaw) &&
    isNumber(value.pitch) &&
    isNumber(value.fov) &&
    value.fov > 0 &&
    value.fov < 180 &&
    (value.mood === undefined || isSafeName(value.mood)) &&
    (value.person === undefined || isShotPerson(value.person)) &&
    (value.figure === undefined || typeof value.figure === 'boolean') &&
    (value.move === undefined || isShotMove(value.move)) &&
    (value.builtin === undefined || typeof value.builtin === 'boolean')
  );
}

function isShotList(value: unknown): value is Shot[] {
  return Array.isArray(value) && value.every(isShot);
}

export function isNameList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isSafeName);
}

const isShotName = (value: unknown): value is string =>
  typeof value === 'string' && value.trim() !== '' && value.length <= MAX_SHOT_NAME;

function isShotEdit(value: unknown): value is ShotEdit {
  return (
    isObject(value) &&
    Object.keys(value).every((key) => key === 'name' || key === 'mood' || key === 'move') &&
    (value.name === undefined || isShotName(value.name)) &&
    (value.mood === undefined || isSafeName(value.mood)) &&
    (value.move === undefined || isShotMove(value.move))
  );
}

export function isShotEdits(value: unknown): value is ShotEdits {
  return isObject(value) && Object.entries(value).every(([id, edit]) => isSafeName(id) && isShotEdit(edit));
}

export function checkOwnShots(shots: unknown): asserts shots is Shot[] {
  if (!Array.isArray(shots)) throw new Error('The shots must be a list.');
  const ids = new Set<string>();
  for (const shot of shots) {
    if (isObject(shot)) safeName(shot.id);
    if (!isShot(shot)) throw new Error('A shot needs an id, a name, an area and a camera.');
    if (shot.builtin || BUILTIN_SHOT_IDS.has(shot.id)) {
      throw new Error(`"${shot.id}" is a built-in shot's id. Save it under a new one.`);
    }
    if (ids.has(shot.id)) throw new Error(`Two shots have the id "${shot.id}".`);
    ids.add(shot.id);
  }
}

export function checkShotEdits(edits: unknown): asserts edits is ShotEdits {
  if (!isObject(edits)) throw new Error('The changes to built-in shots must be a list by id.');
  for (const [id, edit] of Object.entries(edits)) {
    safeName(id);
    if (!BUILTIN_SHOT_IDS.has(id)) throw new Error(`"${id}" isn't a built-in shot.`);
    if (!isShotEdit(edit)) {
      throw new Error(`A shot's name must be 1 to ${MAX_SHOT_NAME} characters, its mood a mood's id, and its camera move one of the app's.`);
    }
  }
}

/** Leaves out edits that change nothing, so "edited" always means something differs. */
function tidyEdits(edits: ShotEdits): ShotEdits {
  const tidy: ShotEdits = {};
  for (const id of Object.keys(edits).sort()) {
    const { name, mood, move } = edits[id] ?? {};
    const shipped = BUILTIN_SHOTS.find((shot) => shot.id === id);
    const edit: ShotEdit = {
      ...(name !== undefined && name !== shipped?.name ? { name } : {}),
      ...(mood !== undefined && mood !== shipped?.mood ? { mood } : {}),
      ...(move !== undefined && !sameMove(move, shipped?.move) ? { move } : {}),
    };
    if (Object.keys(edit).length > 0) tidy[id] = edit;
  }
  return tidy;
}

// ---------------------------------------------------------------- the browser's copy

const SHOTS_KEY = 'liminal-town:shots';
const HIDDEN_SHOTS_KEY = 'liminal-town:hidden-shots';
const SHOT_EDITS_KEY = 'liminal-town:shot-edits';
const SHOT_ORDER_KEY = 'liminal-town:shot-order';

// For io.ts's backup and restore, which already run inside the queue.
export const browserShots = (): Shot[] => readBrowser(SHOTS_KEY, isShotList, []);
export const keepShots = (shots: Shot[]): void => keepBrowser(SHOTS_KEY, shots);
export const browserHidden = (): string[] => readBrowser(HIDDEN_SHOTS_KEY, isNameList, []);
export const keepHidden = (ids: string[]): void => keepBrowser(HIDDEN_SHOTS_KEY, [...new Set(ids)].sort());
export const browserShotEdits = (): ShotEdits => readBrowser(SHOT_EDITS_KEY, isShotEdits, {});
export const keepShotEdits = (edits: ShotEdits): void => keepBrowser(SHOT_EDITS_KEY, tidyEdits(edits));
export const browserShotOrder = (): string[] => readBrowser(SHOT_ORDER_KEY, isNameList, []);
export const keepShotOrder = (ids: string[]): void => keepBrowser(SHOT_ORDER_KEY, [...new Set(ids)]);

// ---------------------------------------------------------------- shots

/** The owner's own shots (the built-ins are BUILTIN_SHOTS). */
export function getShots(): Promise<Shot[]> {
  return oneAtATime(async () => browserShots());
}

/** Replaces the owner's whole list. */
export function putShots(shots: Shot[]): Promise<Shot[]> {
  return oneAtATime(async () => {
    checkOwnShots(shots);
    keepShots(shots);
    announce();
    return shots;
  });
}

/** The ids of the built-in shots the owner deleted. Their records stay in BUILTIN_SHOTS. */
export function getHiddenShots(): Promise<string[]> {
  return oneAtATime(async () => browserHidden());
}

/** Replaces the list of hidden built-ins. Only built-in ids can be hidden. */
export function putHiddenShots(ids: string[]): Promise<string[]> {
  return oneAtATime(async () => {
    ids.forEach(safeName);
    const unknown = ids.find((id) => !BUILTIN_SHOT_IDS.has(id));
    if (unknown !== undefined) throw new Error(`"${unknown}" isn't a built-in shot.`);
    keepHidden(ids);
    announce();
    return browserHidden();
  });
}

/** The owner's changes to built-in shots: new names, default moods and camera moves. */
export function getShotEdits(): Promise<ShotEdits> {
  return oneAtATime(async () => browserShotEdits());
}

/** Replaces every change to the built-ins. An id left out is back as shipped. */
export function putShotEdits(edits: ShotEdits): Promise<ShotEdits> {
  return oneAtATime(async () => {
    checkShotEdits(edits);
    keepShotEdits(edits);
    announce();
    return browserShotEdits();
  });
}

/** The order shots are listed in, by id. Shots it doesn't name come after, as shipped. */
export function getShotOrder(): Promise<string[]> {
  return oneAtATime(async () => browserShotOrder());
}

export function putShotOrder(ids: string[]): Promise<string[]> {
  return oneAtATime(async () => {
    ids.forEach(safeName);
    keepShotOrder(ids);
    announce();
    return browserShotOrder();
  });
}

/**
 * Changes the owner's shots, the built-ins' edits and the order together, so a delete or a
 * rename never leaves one of them out of step with the others for a moment.
 */
export function putShotList(change: { shots?: Shot[]; edits?: ShotEdits; order?: string[] }): Promise<void> {
  return oneAtATime(async () => {
    if (change.shots) checkOwnShots(change.shots);
    if (change.edits) checkShotEdits(change.edits);
    change.order?.forEach(safeName);
    if (change.shots) keepShots(change.shots);
    if (change.edits) keepShotEdits(change.edits);
    if (change.order) keepShotOrder(change.order);
    announce();
  });
}
