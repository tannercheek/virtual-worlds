import { Group } from 'three';
import { box, cyl } from '../kit';
import { decalMeshes, scatter, type Edge, type Keepout, type ScatterRules, type Surface, type Wall } from '../decals';
import type { PropId, PropPlacement } from '../props';
import { LOT, PAD, PAD_Y, WALK, WALK_Y } from './gas-station';
import { STORE } from './gas-store';
import type { ClutterContext } from './zone';

/**
 * The gas station's clutter layer (step 4.2, DESIGN §8 and §14): a squeegee bucket, a tyre-air
 * post, a cone, a bin and a cart, and the oil, cracks, puddles, leaves, litter and weeds that
 * go with them. Like the other layers it builds nothing at Clutter 0.
 */

export const GAS_CLUTTER_SEED = 4242;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

export const GAS_PROPS: readonly Placed[] = [
  { id: 'cone', x: -140.5, z: 24.5, rank: 0.1 },
  { id: 'litter-bin', x: -146.6, z: 29.2, y: WALK_Y, rank: 0.2 },
  { id: 'newspaper-box', x: -156.2, z: 29.3, y: WALK_Y, turn: Math.PI, seed: 3, rank: 0.35 },
  { id: 'dumpster', x: -145, z: 35.5, turn: -Math.PI / 2, seed: 2, rank: 0.45 },
  { id: 'wheelie-bin', x: -165.6, z: 36.2, seed: 5, rank: 0.55 },
  { id: 'shopping-cart', x: -139, z: 31.5, turn: 2.4, rank: 0.7 },
];

/** Where the squeegee bucket and the tyre-air post stand: by the first island, and at the lot's east edge. */
const BUCKET = { x: -155.3, z: 15.6, rank: 0.05 } as const;
const AIR_POST = { x: -135.4, z: 20, rank: 0.15 } as const;

const surface = (id: string, top: number, areas: Surface['areas']): Surface => ({ id, top, areas });
/** The open asphalt, in pieces that leave out the pad, the walk, the store and its bays. */
const ASPHALT = surface('gas-lot', 0.05, [
  { x0: LOT.x0 + 0.5, x1: LOT.x1 - 0.5, z0: LOT.z0 + 4, z1: PAD.z0 - 0.2 },
  { x0: LOT.x0 + 0.5, x1: PAD.x0 - 0.2, z0: PAD.z0 - 0.2, z1: WALK.z0 - 0.2 },
  { x0: PAD.x1 + 0.2, x1: LOT.x1 - 0.5, z0: PAD.z0 - 0.2, z1: LOT.z1 - 0.5 },
  { x0: PAD.x0, x1: PAD.x1, z0: PAD.z1 + 0.2, z1: WALK.z0 - 0.2 },
  { x0: LOT.x0 + 0.5, x1: STORE.x0 - 0.3, z0: WALK.z1 + 0.2, z1: LOT.z1 - 0.5 },
  { x0: STORE.x0 - 0.3, x1: PAD.x1 + 0.2, z0: STORE.z1 + 0.3, z1: LOT.z1 - 0.5 },
  { x0: STORE.x1 + 0.3, x1: PAD.x1 + 0.2, z0: WALK.z1 + 0.2, z1: STORE.z1 + 0.3 },
]);
const CONCRETE = surface('gas-pad', PAD_Y + 0.003, [PAD]);

/** Round the pumps' islands, bucket and post: keep scattered pieces off them. */
const KEEPOUTS: readonly Keepout[] = [
  { x: BUCKET.x, z: BUCKET.z, r: 0.35 },
  { x: AIR_POST.x, z: AIR_POST.z, r: 0.5 },
  { x: -140.5, z: 24.5, r: 0.4 },
  { x: -160.5, z: 18, r: 0.6 },
  { x: -135.5, z: 8.2, r: 0.5 },
  { x: -131.8, z: 4.9, r: 0.5 },
];

const WALLS: readonly Wall[] = [
  { id: 'store-east', facing: 'px', at: STORE.x1, from: STORE.z0 + 0.5, to: STORE.z1 - 0.5, bottom: 0.3, top: 2.8 },
  { id: 'store-back', facing: 'pz', at: STORE.z1, from: STORE.x0 + 0.5, to: STORE.x1 - 0.5, bottom: 0.3, top: 2.8 },
  { id: 'store-west', facing: 'nx', at: STORE.x0, from: STORE.z0 + 0.5, to: STORE.z1 - 0.5, bottom: 0.3, top: 2.8 },
];

const edge = (x0: number, z0: number, x1: number, z1: number, y: number): Edge => ({ x0, z0, x1, z1, y });
const WEED_EDGES: readonly Edge[] = [
  edge(STORE.x0, STORE.z1 + 0.1, STORE.x1, STORE.z1 + 0.1, 0.04),
  edge(LOT.x0 + 0.3, LOT.z1 - 0.2, LOT.x1 - 0.3, LOT.z1 - 0.2, 0.04),
  edge(LOT.x0 + 0.2, LOT.z0 + 6, LOT.x0 + 0.2, LOT.z1 - 1, 0.04),
  edge(WALK.x0, WALK.z0 - 0.05, WALK.x1, WALK.z0 - 0.05, 0.04),
];

export const GAS_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    // Oil under every pump, and a long stain where cars have idled.
    { kind: 'oil', surface: CONCRETE, count: 12, length: [0.8, 1.6], aspect: [0.6, 1] },
    { kind: 'oil', surface: ASPHALT, count: 10, length: [0.9, 1.8], aspect: [0.6, 1] },
    { kind: 'crack', surface: CONCRETE, count: 8, length: [1.0, 2.0], aspect: [0.45, 0.6] },
    { kind: 'crack', surface: ASPHALT, count: 26, length: [1.2, 2.6], aspect: [0.45, 0.6] },
    { kind: 'puddle', surface: ASPHALT, count: 10, length: [1.6, 3.2], aspect: [0.55, 0.85] },
    { kind: 'puddle', surface: CONCRETE, count: 4, length: [1.0, 1.8], aspect: [0.6, 0.9] },
    { kind: 'leaves', surface: ASPHALT, count: 12, length: [0.8, 1.4], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: ASPHALT, count: 12, length: [0.3, 0.6], aspect: [1, 1] },
    { kind: 'litter', surface: CONCRETE, count: 4, length: [0.3, 0.5], aspect: [1, 1] },
  ],
  walls: [
    { kind: 'stain', walls: WALLS, count: 8, width: [0.6, 1.0], height: [1.4, 2.4] },
    { kind: 'poster', walls: WALLS, count: 3, width: [0.5, 0.62], height: [0.75, 0.95] },
  ],
  weeds: [{ edges: WEED_EDGES, count: 40 }],
};

/** A squeegee bucket: a dented pail with its squeegee leaning in it. */
function squeegeeBucket(ctx: ClutterContext): Group {
  const m = ctx.materials;
  const g = new Group();
  g.add(cyl(0, 0, 0, 0.19, 0.34, m.paintedBlue, 8));
  g.add(cyl(0, 0.3, 0, 0.16, 0.06, m.interiorDark, 8));
  const handle = box(0.08, 0.1, 0.02, 0.025, 0.95, 0.025, m.wood);
  handle.rotation.z = -0.16;
  g.add(handle);
  g.add(box(0.2, 0.9, 0.02, 0.28, 0.04, 0.03, m.darkMetal));
  g.position.set(BUCKET.x, 0.05, BUCKET.z);
  return g;
}

/** A tyre-air post: a short post with a coin box, a gauge and a coiled hose. */
function airPost(ctx: ClutterContext): Group {
  const m = ctx.materials;
  const g = new Group();
  g.add(box(0, 0, 0, 0.14, 1.1, 0.14, m.paintedRed));
  g.add(box(0, 0.78, 0.09, 0.26, 0.3, 0.1, m.darkMetal));
  g.add(box(0, 0.94, 0.145, 0.1, 0.08, 0.01, m.carGlass));
  g.add(box(0.1, 0.4, 0.1, 0.03, 0.3, 0.03, m.tire));
  g.add(box(0.1, 0.1, 0.14, 0.03, 0.04, 0.2, m.tire));
  g.position.set(AIR_POST.x, 0.04, AIR_POST.z);
  g.rotation.y = Math.PI / 2;
  return g;
}

/** Builds the gas station's clutter for this slider setting. */
export function buildGasStationClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of GAS_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, { y: 0.04, ...at }));
  }
  if (BUCKET.rank <= clutter) ctx.add(squeegeeBucket(ctx));
  if (AIR_POST.rank <= clutter) ctx.add(airPost(ctx));
  const meshes = decalMeshes(ctx.decals, scatter(GAS_RULES, GAS_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
