import { decalMeshes, scatter, type Edge, type ScatterRules, type Surface, type Wall } from '../decals';
import { KERB_HEIGHT } from '../layout';
import type { PropId, PropPlacement } from '../props';
import { BACK_ALLEYS } from './downtown-blocks';
import { CAR_PARK } from './downtown-landmarks';
import type { ClutterContext } from './zone';

/**
 * The clutter layer for step 4.1's back alleys, yards and car park (DESIGN §8): bins, wall
 * fixtures and the cracks, puddles, litter, weeds and stains that go with them. Its own seed
 * and rules, so the Main St clutter (downtown-clutter.ts) is exactly as it was. Like that
 * layer, nothing is built at Clutter 0.
 */

export const REAR_CLUTTER_SEED = 4141;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

const SOUTH = Math.PI;
/** A wall fixture's back sits on its wall: half its depth out from it. */
const offWall = (wallZ: number, depth: number, facing: 1 | -1) => wallZ + (facing * depth) / 2;

export const REAR_PROPS: readonly Placed[] = [
  // The alley behind the laundromat: its back wall faces north, the brick block's front south.
  { id: 'wheelie-bin', x: -9.4, z: offWall(-19, 0.8, -1), turn: SOUTH, seed: 6, rank: 0.05 },
  { id: 'wheelie-bin', x: -10.3, z: offWall(-19, 0.8, -1), turn: SOUTH, seed: 7, rank: 0.3 },
  { id: 'ac-unit', x: -14, z: offWall(-19, 0.64, -1), turn: SOUTH, y: 2.2, rank: 0.1 },
  { id: 'downpipe', x: -17.8, z: offWall(-19, 0.3, -1), turn: SOUTH, rank: 0.2 },
  { id: 'vent', x: -26, z: offWall(-24.5, 0.42, 1), rank: 0.25 },
  { id: 'downpipe', x: -17.3, z: offWall(-24.5, 0.3, 1), rank: 0.35 },
  { id: 'shopping-cart', x: -19.5, z: -21.6, turn: 1.9, rank: 0.45 },
  // The long east alley.
  { id: 'wheelie-bin', x: 31, z: offWall(-26.3, 0.8, 1), seed: 8, rank: 0.08 },
  { id: 'ac-unit', x: 41, z: offWall(-26.3, 0.64, 1), y: 2.4, rank: 0.15 },
  { id: 'downpipe', x: 28.3, z: offWall(-26.3, 0.3, 1), rank: 0.3 },
  { id: 'cone', x: 63.4, z: -24.4, rank: 0.4 },
  { id: 'litter-bin', x: 12.8, z: -24.0, rank: 0.6 },
  // West of Elm: the garages' alley.
  { id: 'wheelie-bin', x: -61.2, z: -20.0, turn: SOUTH, seed: 9, rank: 0.12 },
  { id: 'dumpster', x: -48.5, z: -29, turn: 0.2, seed: 5, rank: 0.18 },
  { id: 'cone', x: -70.4, z: -25.2, rank: 0.65 },
  // Behind the south row.
  { id: 'wheelie-bin', x: -14, z: offWall(19, 0.8, 1), seed: 10, rank: 0.1 },
  { id: 'ac-unit', x: -25, z: offWall(19, 0.64, 1), y: 2.0, rank: 0.22 },
  { id: 'downpipe', x: -5.6, z: offWall(17, 0.3, 1), rank: 0.4 },
  // The car park.
  { id: 'shopping-cart', x: -60.5, z: 30.4, turn: 0.8, rank: 0.14 },
  { id: 'litter-bin', x: -46.8, z: 34.5, rank: 0.28 },
  { id: 'cone', x: -64.2, z: 29.1, rank: 0.5 },
];

const surface = (id: string, top: number, areas: Surface['areas']): Surface => ({ id, top, areas });

const ALLEYS = surface('alleys', 0.03, BACK_ALLEYS);
const LOT = surface('car-park', KERB_HEIGHT + 0.015, [CAR_PARK]);

const WALLS: readonly Wall[] = [
  { id: 'laundromat-back', facing: 'nz', at: -19, from: -17.8, to: -9, bottom: 0.3, top: 3.0 },
  { id: 'brick-block-front', facing: 'pz', at: -24.5, from: -28.8, to: -17.2, bottom: 0.3, top: 2.6 },
  { id: 'brick-block-elm', facing: 'nx', at: -29, from: -37.8, to: -24.7, bottom: 0.4, top: 6.2 },
  { id: 'car-park-wall', facing: 'px', at: CAR_PARK.x0, from: 22.3, to: 38.7, bottom: 0.3, top: 2.6 },
  { id: 'car-park-south', facing: 'nz', at: CAR_PARK.z1, from: -83.7, to: -46.3, bottom: 0.3, top: 1.9 },
  { id: 'garages-end', facing: 'px', at: -58, from: -36.8, to: -26.2, bottom: 0.3, top: 2.9 },
  { id: 'east-block-front', facing: 'pz', at: -26.3, from: 28.2, to: 43.8, bottom: 0.3, top: 2.4 },
];

const edge = (x0: number, z0: number, x1: number, z1: number, y: number): Edge => ({ x0, z0, x1, z1, y });
const WEED_EDGES: readonly Edge[] = [
  edge(-28.7, -19.25, -6.3, -19.25, 0.03),
  edge(-28.7, -22.95, -6.3, -22.95, 0.03),
  edge(2.3, -25.75, 89, -25.75, 0.03),
  edge(-89, -24.45, -43.5, -24.45, 0.03),
  edge(CAR_PARK.x0 + 0.2, 22.3, CAR_PARK.x0 + 0.2, 38.7, KERB_HEIGHT),
  edge(-83.7, CAR_PARK.z1 - 0.2, -46.3, CAR_PARK.z1 - 0.2, KERB_HEIGHT),
  edge(-28.7, 22.95, 5.8, 22.95, 0.03),
];

export const REAR_RULES: ScatterRules = {
  keepouts: [],
  flats: [
    { kind: 'crack', surface: ALLEYS, count: 30, length: [1.0, 2.0], aspect: [0.45, 0.6] },
    { kind: 'puddle', surface: ALLEYS, count: 14, length: [1.2, 2.2], aspect: [0.6, 0.9] },
    { kind: 'oil', surface: ALLEYS, count: 8, length: [0.8, 1.4], aspect: [0.7, 1] },
    { kind: 'litter', surface: ALLEYS, count: 24, length: [0.3, 0.6], aspect: [1, 1] },
    { kind: 'leaves', surface: ALLEYS, count: 14, length: [0.8, 1.3], aspect: [0.5, 0.8] },
    { kind: 'crack', surface: LOT, count: 18, length: [1.2, 2.4], aspect: [0.45, 0.6] },
    { kind: 'oil', surface: LOT, count: 10, length: [0.9, 1.6], aspect: [0.7, 1] },
    { kind: 'puddle', surface: LOT, count: 8, length: [1.6, 3.0], aspect: [0.55, 0.85] },
    { kind: 'leaves', surface: LOT, count: 10, length: [0.8, 1.4], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: LOT, count: 10, length: [0.3, 0.6], aspect: [1, 1] },
  ],
  walls: [
    { kind: 'poster', walls: WALLS, count: 10, width: [0.5, 0.62], height: [0.75, 0.95] },
    { kind: 'stain', walls: WALLS, count: 14, width: [0.6, 1.0], height: [1.4, 2.6] },
  ],
  weeds: [{ edges: WEED_EDGES, count: 70 }],
};

/** Builds the back alleys' and car park's clutter for this slider setting. */
export function buildDowntownRearClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of REAR_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, at));
  }
  const meshes = decalMeshes(ctx.decals, scatter(REAR_RULES, REAR_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
