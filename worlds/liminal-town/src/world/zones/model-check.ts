import { Color, Group, type Material } from 'three';
import { aimAt } from '../../engine/camera';
import { psxMaterial } from '../../engine/psx-material';
import { MODELS, type ModelEntry } from '../assets/manifest';
import { box, ground, shell } from '../kit';
import { glowing } from '../materials';
import { labelTexture, type LabelStyle } from '../textures/labels';
import type { ZoneContext } from './zone';
import { constant } from './downtown';

/**
 * Model check (step 2.3): every imported model next to its procedural stand-in, far south of
 * the town where the fog hides it, so the owner can judge them in any mood before they're
 * used. The imported model is always on the left (west), the stand-in on the right. Cars and
 * nature stand under streetlights. Furniture stands in an open-fronted room with warm bulbs.
 */

/** The middle of the row, on the flat ground beyond the hills (terrain's ±512 m). */
export const MODEL_CHECK_ORIGIN = { x: 0, z: 700 } as const;
const Z = MODEL_CHECK_ORIGIN.z;

export type CheckGroup = 'cars' | 'furniture' | 'nature';

export interface CheckPair {
  id: string;
  group: CheckGroup;
  /** Where the pair's middle stands. The model is `gap` west of it, the stand-in `gap` east. */
  x: number;
  z: number;
  gap: number;
  /** About how wide and tall one of the two is, in metres, so a camera can frame both. */
  frame: { width: number; height: number };
}

/** Each group's first pair, and how far apart pairs stand. */
const ROWS: Record<CheckGroup, { x: number; step: number; gap: number; z: number; frame: number }> = {
  furniture: { x: -77, step: 3.6, gap: 0.9, z: Z - 2, frame: 1 },
  cars: { x: -30, step: 12, gap: 2.2, z: Z, frame: 2 },
  nature: { x: 24, step: 10, gap: 2.4, z: Z, frame: 1.5 },
};

function groupOf(entry: ModelEntry): CheckGroup {
  if (entry.pack === 'kenney-car-kit') return 'cars';
  return entry.placement === 'interior' ? 'furniture' : 'nature';
}

/**
 * Every model in the manifest, in the order it's listed, placed in its group's row. Not the
 * holidays': with no holiday on, nothing of theirs is built anywhere (D58).
 */
export function modelCheckPairs(): CheckPair[] {
  const counts: Record<CheckGroup, number> = { cars: 0, furniture: 0, nature: 0 };
  return MODELS.filter((entry) => entry.pack !== 'kenney-holiday-kit').map((entry) => {
    const group = groupOf(entry);
    const row = ROWS[group];
    const x = row.x + row.step * counts[group]++;
    const frame = { width: entry.scale.width ?? row.frame, height: entry.scale.height ?? row.frame };
    return { id: entry.id, group, x, z: row.z, gap: row.gap, frame };
  });
}

type Vec3 = [number, number, number];

/**
 * A camera that shows one pair whole, from a little to the right of straight on, at eye
 * height for standing or, in the room, sitting.
 */
export function pairView(pair: CheckPair) {
  const { width, height } = pair.frame;
  const fov = 50;
  const half = Math.tan(((fov / 2) * Math.PI) / 180);
  const span = Math.max(height / (2 * half), (width + 2 * pair.gap) / (2 * half * (16 / 9)));
  const distance = span * 1.25 + 1;
  const eye = pair.group === 'furniture' ? 1.25 : 1.6;
  const p: Vec3 = [pair.x + distance * 0.3, Math.max(eye, height * 0.45), pair.z + distance];
  const target: Vec3 = [pair.x, height * 0.45, pair.z];
  return { p, fov, ...aimAt(p, target) };
}

const NAME: LabelStyle = { width: 128, height: 16, paint: '#c8c4b8', ink: '#2a2826', size: 12 };
const BOARD = { width: 1.6, height: 0.2 } as const;

/** The room's inside, from west to east, and its height. Open to the south. */
const ROOM = { x0: -79.5, x1: -57.5, z0: Z - 4.2, z1: Z + 0.6, height: 2.6 } as const;
const INCANDESCENT = constant(1, 200 / 255, 144 / 255);

/**
 * A few pines and bushes as they might stand in the forest: mostly the town's own, with some
 * of Kenney's among them, to judge whether mixing the two works (SPEC §13, D31). Each is
 * where it stands, its height, its turn (0–1) and whether it's Kenney's.
 */
const GROVE_PINES: readonly [x: number, z: number, height: number, turn: number, kenney: boolean][] = [
  [59, Z - 3, 11, 0.1, false],
  [62.5, Z + 1, 9, 0.6, true],
  [66, Z - 4, 13, 0.35, false],
  [69, Z + 0.5, 10, 0.8, false],
  [72, Z - 2.5, 9.5, 0.25, true],
  [75.5, Z + 1.5, 12, 0.5, false],
  [79, Z - 3.5, 8.5, 0.9, false],
];
const GROVE_BUSHES: readonly [x: number, z: number, size: number, turn: number, kenney: boolean][] = [
  [60.5, Z + 4.5, 1, 0.2, false],
  [64, Z + 4, 1.1, 0.7, true],
  [67.5, Z + 5, 0.9, 0.4, false],
  [71, Z + 4.2, 1.2, 0.1, true],
  [74.5, Z + 4.8, 1, 0.6, false],
  [77.5, Z + 4.1, 0.8, 0.3, true],
];
/** Where the grove's name board stands, which the "Mixed grove" shot looks past. */
export const GROVE = { x: 69, z: Z } as const;

export function buildModelCheck(ctx: ZoneContext): void {
  const { add, materials: m, models } = ctx;
  // Asphalt under the cars, grass under the nature and the grove.
  add(ground(-38, 14, Z - 7, Z + 12, 0, m.asphalt, 1.5));
  add(ground(16, 84, Z - 7, Z + 12, 0, m.grass, 1.5));
  room(ctx);
  grove(ctx);

  const pairs = modelCheckPairs();
  for (const pair of pairs) {
    const model = models.imported(pair.id);
    if (model) {
      model.position.set(pair.x - pair.gap, pair.group === 'furniture' ? 0.02 : 0, pair.z);
      add(model);
    }
    const standIn = models.fallback(pair.id);
    standIn.position.set(pair.x + pair.gap, pair.group === 'furniture' ? 0.02 : 0, pair.z);
    add(standIn);
    const front = pair.group === 'furniture' ? pair.z + 1.6 : pair.z + 3.4;
    add(nameBoard(pair.x, front, pair.id, m.wood));
    if (pair.group !== 'furniture') streetlight(ctx, pair.x, pair.z);
  }
}

function grove(ctx: ZoneContext): void {
  const { add, models } = ctx;
  const place = (id: string, kenney: boolean, x: number, z: number, scale: number, turn: number) => {
    const plant = (kenney ? models.imported(id) : null) ?? models.fallback(id);
    plant.position.set(x, 0, z);
    plant.scale.setScalar(scale);
    plant.rotation.y = turn * Math.PI * 2;
    add(plant);
  };
  // Both pines are 11 m tall before scaling (the manifest's size).
  for (const [x, z, height, turn, kenney] of GROVE_PINES) place('pine', kenney, x, z, height / 11, turn);
  for (const [x, z, size, turn, kenney] of GROVE_BUSHES) place('bush', kenney, x, z, size, turn);
  add(nameBoard(GROVE.x, Z + 7, 'mixed grove', ctx.materials.wood));
  streetlight(ctx, 63, Z + 3);
  streetlight(ctx, 75, Z + 3);
}

/** A cobra-head streetlight north of a pair, its head over the pair's middle (DESIGN §4.2). */
function streetlight(ctx: ZoneContext, x: number, z: number): void {
  const { add, materials: m, params } = ctx;
  const poleZ = z - 4.5;
  const headZ = poleZ + 1.7;
  add(box(x, 0, poleZ, 0.18, 6.2, 0.18, m.darkMetal));
  add(box(x, 6.05, (poleZ + headZ) / 2, 0.12, 0.1, 1.7, m.darkMetal));
  const lampHead = glowing.lampHead();
  add(box(x, 5.9, headZ, 0.6, 0.2, 0.36, lampHead));
  const color = new Color();
  const light = ctx.lights.add({
    kind: 'streetlight',
    pos: [x, 5.4, headZ + 0.1],
    range: 17,
    color: () => color.set(params.lampColor),
    intensity: () => 2.1 * params.lamp,
  });
  ctx.lights.link(lampHead, light, { scale: 0.75 });
}

/** Floor, three walls and a ceiling, with four warm bulbs along the middle. */
function room(ctx: ZoneContext): void {
  const { add, params } = ctx;
  const { x0, x1, z0, z1, height } = ROOM;
  const wall = psxMaterial({ map: ctx.textures.concrete, tile: 2, color: '#8a8478', interior: true });
  const floor = psxMaterial({ map: ctx.textures.concrete, tile: 1.5, color: '#6a645a', interior: true });
  const midX = (x0 + x1) / 2;
  const midZ = (z0 + z1) / 2;
  add(box(midX, -0.1, midZ, x1 - x0 + 0.4, 0.12, z1 - z0, floor, { seg: 1 }));
  add(box(midX, height, midZ, x1 - x0 + 0.4, 0.12, z1 - z0, wall, { seg: 1 }));
  add(box(midX, 0, z0 - 0.1, x1 - x0 + 0.4, height, 0.2, wall, { seg: 1 }));
  for (const x of [x0 - 0.1, x1 + 0.1]) add(box(x, 0, midZ, 0.2, height, z1 - z0, wall, { seg: 1 }));
  // Without it the room showed through the fog from the prop gallery, 70 m away.
  add(shell(x0 - 0.2, x1 + 0.2, z0 - 0.2, z1, height + 0.12, ctx.materials.trim));

  for (let i = 0; i < 4; i++) {
    const x = x0 + ((x1 - x0) * (i + 0.5)) / 4;
    const bulb = glowing.bareBulb();
    add(box(x, height - 0.12, midZ - 0.4, 0.14, 0.12, 0.14, bulb));
    const light = ctx.lights.add({
      kind: 'bulb',
      interior: true,
      pos: [x, height - 0.3, midZ - 0.4],
      range: 6,
      color: INCANDESCENT,
      intensity: () => 1.1 * params.interior,
    });
    ctx.lights.link(bulb, light, { scale: 1 });
  }
}

/** A low board in front of a pair with the model's name, so each can be found and named. */
function nameBoard(x: number, z: number, id: string, wood: Material): Group {
  const name = psxMaterial({
    map: labelTexture(id.replace(/-/g, ' ').toUpperCase(), NAME),
    tile: [BOARD.width, BOARD.height],
    emissive: '#5a5a5a',
  });
  const sign = new Group();
  sign.add(box(0, 0, -0.04, 0.06, 0.3, 0.06, wood));
  // Faces in three.js order: +x, −x, top, bottom, +z (the front), −z.
  sign.add(box(0, 0.3, 0, BOARD.width, BOARD.height, 0.04, [wood, wood, wood, wood, name, wood]));
  sign.position.set(x, 0, z);
  return sign;
}
