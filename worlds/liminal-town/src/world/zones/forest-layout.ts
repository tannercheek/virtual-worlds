import { hash1 } from '../../engine/clock';
import { ZONES, WORLD_HALF, distanceToLine, distanceToRect, type Rect, type Vec2 } from '../layout';
import { TRAIL_HEAD, smooth } from './park-layout';

/**
 * Where the forest's own things stand (step 4.8, DESIGN §14, SPEC §9): plain data, shared by
 * the builders, the forest's pines, the clutter and the tests. Metres; +x is east, −z is north.
 *
 * The trail leaves the park at its trail head and winds north through the pines, over the low
 * ridge between the park and the lake, to the edge of the lakeside plot, where step 4.9 takes
 * it on. On the ridge it crosses the power-line cut: a clearing 18 m wide that runs from Elm
 * St east to the edge of the world, its poles marching away into the fog over the hills, with
 * a rough track along it. The forest's one light is an old mercury yard lamp on the pole by
 * the crossing.
 */

const PARK = ZONES.find((zone) => zone.id === 'park')?.bounds as Rect;
const LAKESIDE = ZONES.find((zone) => zone.id === 'lakeside')?.bounds as Rect;

/** Packed earth stands this far above the land, so it never flickers through it. */
export const TRAIL_LIFT = 0.05;

/* ---------------------------------------------------------------- the trail */

export const TRAIL_WIDTH = 1.5;

const TRAIL_POINTS: readonly Vec2[] = [
  // Square to the plots' edges at both ends, so the earth meets them cleanly.
  [TRAIL_HEAD[0], PARK.z0 + 0.1],
  [TRAIL_HEAD[0], PARK.z0 - 1.5],
  [44.8, -156],
  [42.6, -163],
  [44.6, -171],
  [49.4, -179],
  [52.4, -186],
  [53, -192],
  [52, -198],
  [48.6, -205],
  [50.6, -213],
  [56.6, -220],
  [61.6, -226],
  [63.6, LAKESIDE.z1 + 1.5],
  [63.6, LAKESIDE.z1],
];

/** Its centre line, from the park's trail head to the lakeside plot's south edge. */
export const TRAIL: readonly Vec2[] = smooth(TRAIL_POINTS, 1, false);

export function distanceToTrail(x: number, z: number): number {
  return distanceToLine(x, z, TRAIL) - TRAIL_WIDTH / 2;
}

/* ---------------------------------------------------------------- the power-line cut */

/**
 * The clearing along the ridge: its middle line, half its width, and where it starts, at Elm
 * St's east edge. It runs on east to the world's edge.
 */
export const CUT = { z: -192, half: 9, x0: -32, x1: WORLD_HALF } as const;

/** The poles stand a little north of the middle; the track runs a little south of it. */
export const POLE_Z = CUT.z - 2;
/**
 * Closer than town's 25 m, so in the fog more than one pole shows beyond the nearest: at 25 m
 * even Sodium night's fog had taken the second. The wires sag as town's do for the span.
 */
export const POLE_SPAN = 20;
/** The first stands on Elm St's verge. */
export const POLES: readonly number[] = Array.from(
  { length: Math.floor((CUT.x1 - 2 - -25) / POLE_SPAN) + 1 },
  (_, i) => -25 + i * POLE_SPAN,
);
/** Three wires on the crossarm, as downtown's. */
export const WIRE_OFFSETS = [-1, 0, 1] as const;
export const POLE = { height: 8.8, arm: 2.2, wireTop: 8.4, sag: 0.9 * (POLE_SPAN / 25) } as const;

/** The two ruts of the track along the cut, from Elm St's edge. */
export const TRACK = { ruts: [CUT.z + 2.4, CUT.z + 4.1], width: 0.5, x0: CUT.x0, x1: CUT.x1 } as const;

/** The yard lamp: on the pole nearest the crossing, its arm reaching out over the trail. */
export const YARD_LAMP = { poleX: 55, height: 6.4, reach: [-1.3, 1.3] as Vec2, range: 18 } as const;

/* ---------------------------------------------------------------- things */

/**
 * The rotting bench beside the trail where it crosses the cut, on the north side under the yard
 * lamp, so its pool reaches it, with the pines close behind. It faces the lamp and the trail.
 */
export const BENCH = { x: 49.2, z: -197.2, turn: 0.75 } as const;

/** The trail sign with its blank map, just past the trail head, facing back to the park. */
export const SIGN = { x: 41.4, z: -152.6, turn: 0.15 } as const;

/* ---------------------------------------------------------------- pieces */

export interface ForestPiece {
  id: string;
  /** Everything the piece builds stands inside this. */
  bounds: Rect;
}

/**
 * The forest's things are built in pieces, each drawn only within reach of the fog (as the
 * park and the suburbs are, D49): the trail, and the cut in four lengths, so the far ones
 * aren't drawn from town.
 */
export const TRAIL_PIECE: ForestPiece = { id: 'trail', bounds: { x0: 26, x1: 82, z0: LAKESIDE.z1, z1: PARK.z0 } };
const CUT_EDGES = [CUT.x0, 90, 210, 330, CUT.x1] as const;
export const CUT_PIECES: readonly ForestPiece[] = CUT_EDGES.slice(1).map((x1, i) => ({
  id: `cut-${i}`,
  bounds: { x0: CUT_EDGES[i] ?? CUT.x0, x1, z0: CUT.z - CUT.half - 10, z1: CUT.z + CUT.half + 10 },
}));

/**
 * Beyond this nothing of the forest's can show. At the thinnest fog the slider allows (0.012)
 * the fog leaves exp(−(0.012 × 215)²) ≈ 1/800 of a thing's own colour, so even full black against
 * white shifts a pixel by under a third of a level out of 255. The other areas use 260 m (D49);
 * at that reach the cut's end by Elm St was drawn, unseen, from the gas station's payphone shot
 * and took it over SPEC §8's 400 calls (D53).
 */
export const FOREST_REACH = 215;

export function pieceInReach(piece: ForestPiece, camera: { x: number; z: number }): boolean {
  return distanceToRect(camera.x, camera.z, piece.bounds) < FOREST_REACH;
}

/* ---------------------------------------------------------------- clearings */

/** The forest's scattered pines keep this far from the trail's middle, so its branches don't close over it. */
export const TRAIL_CLEAR = 3;

/** Whether the forest's scattered pines stay out of here: the trail, the cut and its edge. */
export function inClearing(x: number, z: number): boolean {
  if (x > CUT.x0 - 2 && Math.abs(z - CUT.z) < CUT.half + 1.5) return true;
  if (z < PARK.z0 + 4 && z > LAKESIDE.z1 - 4 && x > 20 && x < 90) return distanceToLine(x, z, TRAIL) < TRAIL_CLEAR;
  return false;
}

/* ---------------------------------------------------------------- the forest's own pines */

export interface ForestPine {
  x: number;
  z: number;
  height: number;
  turn: number;
}

/** Each pine's card reaches this far from its trunk at most (forest.ts: half of half its height). */
const CROWN = 3.6;

/** Whether a pine here would reach into another area, a road, the trail or the cut. */
function pineFits(x: number, z: number): boolean {
  for (const zone of ZONES) if (distanceToRect(x, z, zone.bounds) < CROWN) return false;
  return !inClearing(x, z) && Math.abs(x) < WORLD_HALF - CROWN && Math.abs(z) < WORLD_HALF - CROWN;
}

/**
 * Pines close along both sides of the trail and both edges of the cut, so each runs between
 * dark walls of trees (DESIGN §14: pines in depth). Seeded, so the same every launch.
 */
export function liningPines(): { trail: ForestPine[]; cut: ForestPine[] } {
  const trail: ForestPine[] = [];
  let id = 0;
  const roll = (k: number) => hash1(4808, id * 7 + k);
  // Every 2.6 m along the trail, one each side most of the time.
  let along = 0;
  for (let i = 1; i < TRAIL.length; i++) {
    const [ax, az] = TRAIL[i - 1] as Vec2;
    const [bx, bz] = TRAIL[i] as Vec2;
    along += Math.hypot(bx - ax, bz - az);
    if (along < 2.6) continue;
    along = 0;
    const length = Math.hypot(bx - ax, bz - az) || 1;
    const [sx, sz] = [-(bz - az) / length, (bx - ax) / length];
    for (const side of [-1, 1]) {
      id++;
      if (roll(0) < 0.3) continue;
      const out = TRAIL_CLEAR + 0.4 + roll(1) * 4.5;
      const [x, z] = [bx + sx * side * out + (roll(2) - 0.5) * 1.5, bz + sz * side * out + (roll(3) - 0.5) * 1.5];
      if (distanceToLine(x, z, TRAIL) < TRAIL_CLEAR + 0.2 || !fitsBesideTrail(x, z)) continue;
      trail.push({ x, z, height: 8.5 + roll(4) * 5.5, turn: roll(5) });
    }
  }
  const cut: ForestPine[] = [];
  for (let x = CUT.x0 + 4; x < CUT.x1 - 4; x += 3.2) {
    for (const side of [-1, 1]) {
      id++;
      if (roll(0) < 0.25) continue;
      const px = x + (roll(1) - 0.5) * 2.4;
      const pz = CUT.z + side * (CUT.half + 2 + roll(2) * 4);
      if (!pineFits(px, pz) || distanceToLine(px, pz, TRAIL) < TRAIL_CLEAR + 1) continue;
      cut.push({ x: px, z: pz, height: 8 + roll(3) * 6, turn: roll(4) });
    }
  }
  return { trail, cut };
}

/** Beside the trail: not in the cut, nor reaching into the park or the lakeside plot. */
function fitsBesideTrail(x: number, z: number): boolean {
  if (x > CUT.x0 - 2 && Math.abs(z - CUT.z) < CUT.half + 1.5) return false;
  if (Math.hypot(x - BENCH.x, z - BENCH.z) < 2.6 || Math.hypot(x - SIGN.x, z - SIGN.z) < 2.2) return false;
  for (const zone of ZONES) if (distanceToRect(x, z, zone.bounds) < CROWN) return false;
  return true;
}
