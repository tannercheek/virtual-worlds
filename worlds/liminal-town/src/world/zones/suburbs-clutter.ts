import { decalMeshes, scatter, type Edge, type Keepout, type ScatterRules, type Surface } from '../decals';
import { cyl } from '../kit';
import { KERB_HEIGHT, PAINT_Y, ROAD_Y, type Rect } from '../layout';
import type { PropId, PropPlacement } from '../props';
import {
  BIKE,
  CIRCLE_LAMP,
  DRIVE_Y,
  HOOP,
  HOOP_HOUSE,
  HOUSES,
  LAWN_Y,
  MAIN_LAMPS,
  POLES,
  POLE_Z,
  SUBURBS_BOUNDS,
  TREES,
  TURN,
  driveway,
  frontWalk,
  house,
  spans,
  toWorld,
  type House,
} from './suburbs-layout';
import type { ClutterContext } from './zone';

/**
 * The suburbs' clutter layer (step 4.6, DESIGN §8 and §14): bins out at the kerb, sprinkler
 * heads in the lawns, and the cracks, oil, puddles, leaves, litter and weeds of an old street.
 * Like the other layers it builds nothing at Clutter 0.
 */

export const SUBURBS_CLUTTER_SEED = 4646;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

/** Bins out for collection, on the lawn at the front of the lot, beside the drive or the walk. */
const BIN_LOTS = ['n1', 'n3', 'n6', 's1', 's2', 's5', 'w1', 'w2', 'e1', 'e2', 'e3', 'n8'];

function binsFor(h: House, i: number): Placed[] {
  const { garage, door } = spans(h);
  // On the drive's other side from the mailbox (suburbs.ts), or beside the walk.
  const lx = garage ? (h.garage === 1 ? garage.x0 - 0.5 : garage.x1 + 0.5) : door - 1.3;
  const [x, z] = toWorld(h, lx, h.setback - 0.6);
  const turn = TURN[h.facing];
  const bins: Placed[] = [{ id: 'wheelie-bin', x, z, y: LAWN_Y, turn, seed: 11 + i, rank: 0.05 + i * 0.05 }];
  if (i % 3 === 0) {
    const [x2, z2] = toWorld(h, lx + (garage && h.garage === 1 ? -0.75 : 0.75), h.setback - 0.6);
    bins.push({ id: 'wheelie-bin', x: x2, z: z2, y: LAWN_Y, turn, seed: 40 + i, rank: 0.35 + i * 0.04 });
  }
  return bins;
}

export const SUBURBS_PROPS: readonly Placed[] = BIN_LOTS.flatMap((id, i) => binsFor(house(id), i));

/** Sprinkler heads in the front lawns (DESIGN §14): a few per yard, well off the drive and walk. */
export const SPRINKLERS: readonly { x: number; z: number; rank: number }[] = HOUSES.flatMap((h, i) => {
  const { body } = spans(h);
  return [0.25, 0.75].map((share, k) => {
    const lx = body.x0 + (body.x1 - body.x0) * share;
    const [x, z] = toWorld(h, lx, h.setback * (k === 0 ? 0.4 : 0.65));
    return { x, z, rank: 0.1 + ((i * 2 + k) % 17) / 20 };
  });
}).filter(({ x, z }) => !HOUSES.some((h) => inside(x, z, driveway(h), 0.6) || inside(x, z, frontWalk(h), 0.6)));

function inside(x: number, z: number, r: Rect | null, margin: number): boolean {
  return !!r && x > r.x0 - margin && x < r.x1 + margin && z > r.z0 - margin && z < r.z1 + margin;
}

/* ---------------------------------------------------------------- surfaces */

const MAIN: Surface = { id: 'suburbs-road-main', top: PAINT_Y, areas: [{ x0: 95, x1: 260, z0: -4, z1: 4 }] };
const MAPLE: Surface = { id: 'suburbs-road-maple', top: ROAD_Y, areas: [{ x0: 166, x1: 174, z0: 4.2, z1: 84 }] };
const SIDEWALK: Surface = {
  id: 'suburbs-sidewalk',
  top: KERB_HEIGHT,
  areas: [
    { x0: 95, x1: 260, z0: -7, z1: -4 },
    { x0: 95, x1: 166, z0: 4, z1: 7 },
    { x0: 174, x1: 260, z0: 4, z1: 7 },
    { x0: 163, x1: 166, z0: 7, z1: 84 },
    { x0: 174, x1: 177, z0: 7, z1: 84 },
  ],
};
const DRIVES: Surface = {
  id: 'suburbs-drives',
  top: DRIVE_Y,
  areas: HOUSES.map(driveway).filter((drive): drive is Rect => drive !== null),
};
/** Under the yard trees, where their leaves fall. */
const UNDER_TREES: Surface = {
  id: 'suburbs-lawn',
  top: LAWN_Y,
  // Clipped to the plot, which ends close behind some of them.
  areas: TREES.broadleaves.map(({ x, z }) => ({
    x0: Math.max(SUBURBS_BOUNDS.x0 + 0.8, x - 2.4),
    x1: Math.min(SUBURBS_BOUNDS.x1 - 0.8, x + 2.4),
    z0: Math.max(SUBURBS_BOUNDS.z0 + 0.8, z - 2.4),
    z1: Math.min(SUBURBS_BOUNDS.z1 - 0.8, z + 2.4),
  })),
};

const GUTTERS: readonly Rect[] = [
  { x0: 95, x1: 260, z0: -3.95, z1: -2.9 },
  { x0: 95, x1: 260, z0: 2.9, z1: 3.95 },
];

const hero = house(HOOP_HOUSE);
const KEEPOUTS: readonly Keepout[] = [
  ...POLES.map((x) => ({ x, z: POLE_Z, r: 0.5 })),
  ...MAIN_LAMPS.map(({ x, side }) => ({ x, z: side * 4.6, r: 0.4 })),
  { x: CIRCLE_LAMP.x, z: CIRCLE_LAMP.z, r: 0.4 },
  ...SUBURBS_PROPS.map(({ x, z }) => ({ x, z, r: 0.6 })),
  ...SPRINKLERS.map(({ x, z }) => ({ x, z, r: 0.2 })),
  ...[toWorld(hero, HOOP.lx, HOOP.lz), toWorld(hero, BIKE.lx, BIKE.lz)].map(([x, z]) => ({ x, z, r: 1.1 })),
];

const edge = (x0: number, z0: number, x1: number, z1: number, y = LAWN_Y): Edge => ({ x0, z0, x1, z1, y });

/** Along the drives' edges, at the foot of the walks, and along the sidewalk's back edge. */
const WEED_EDGES: readonly Edge[] = [
  ...HOUSES.map(driveway)
    .filter((drive): drive is Rect => drive !== null)
    .flatMap((d) => (d.x1 - d.x0 > d.z1 - d.z0 ? [edge(d.x0, d.z0 - 0.05, d.x1, d.z0 - 0.05), edge(d.x0, d.z1 + 0.05, d.x1, d.z1 + 0.05)] : [edge(d.x0 - 0.05, d.z0, d.x0 - 0.05, d.z1), edge(d.x1 + 0.05, d.z0, d.x1 + 0.05, d.z1)])),
  edge(96, -7.1, 259, -7.1),
  edge(96, 7.1, 162.8, 7.1),
  edge(177.2, 7.1, 259, 7.1),
  edge(162.9, 8, 162.9, 83),
  edge(177.1, 8, 177.1, 83),
];

export const SUBURBS_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    { kind: 'crack', surface: MAIN, count: 40, length: [1.2, 2.4], aspect: [0.45, 0.6], along: 'x' },
    { kind: 'crack', surface: MAPLE, count: 14, length: [1.2, 2.2], aspect: [0.45, 0.6], along: 'z' },
    { kind: 'puddle', surface: MAIN, count: 14, length: [1.6, 3.0], aspect: [0.55, 0.8], within: GUTTERS, along: 'x' },
    { kind: 'puddle', surface: MAPLE, count: 6, length: [1.4, 2.4], aspect: [0.6, 0.9] },
    { kind: 'leaves', surface: MAIN, count: 26, length: [0.8, 1.5], aspect: [0.45, 0.6], within: GUTTERS, along: 'x' },
    { kind: 'leaves', surface: MAPLE, count: 14, length: [0.8, 1.4], aspect: [0.5, 0.7] },
    { kind: 'litter', surface: MAIN, count: 8, length: [0.45, 0.7], aspect: [1, 1], within: GUTTERS },
    { kind: 'crack', surface: SIDEWALK, count: 45, length: [0.9, 1.6], aspect: [0.45, 0.6] },
    { kind: 'leaves', surface: SIDEWALK, count: 30, length: [0.7, 1.2], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: SIDEWALK, count: 10, length: [0.45, 0.7], aspect: [1, 1] },
    { kind: 'oil', surface: DRIVES, count: 10, length: [0.8, 1.3], aspect: [0.7, 1] },
    { kind: 'crack', surface: DRIVES, count: 14, length: [0.9, 1.5], aspect: [0.45, 0.6] },
    { kind: 'puddle', surface: DRIVES, count: 6, length: [1.0, 1.6], aspect: [0.6, 0.9] },
    { kind: 'leaves', surface: DRIVES, count: 10, length: [0.7, 1.1], aspect: [0.5, 0.8] },
    { kind: 'leaves', surface: UNDER_TREES, count: 50, length: [0.7, 1.4], aspect: [0.5, 0.8] },
  ],
  walls: [],
  weeds: [{ edges: WEED_EDGES, count: 70 }],
};

/** Builds the suburbs' clutter for this slider setting. */
export function buildSuburbsClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of SUBURBS_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, at));
  }
  for (const { x, z, rank } of SPRINKLERS) {
    if (rank > clutter) continue;
    ctx.add(cyl(x, LAWN_Y, z, 0.045, 0.08, ctx.materials.darkMetal, 6));
  }
  const meshes = decalMeshes(ctx.decals, scatter(SUBURBS_RULES, SUBURBS_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
