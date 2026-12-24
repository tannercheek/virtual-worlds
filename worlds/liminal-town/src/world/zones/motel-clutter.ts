import { Group } from 'three';
import { box, cyl } from '../kit';
import { decalMeshes, scatter, type Edge, type Keepout, type ScatterRules, type Surface, type Wall } from '../decals';
import type { PropId, PropPlacement } from '../props';
import {
  FLOOR_Y,
  LOT,
  LOT_Y,
  NORTH_WING,
  OFFICE,
  OFFICE_WALK,
  SIGN,
  WALK_NORTH,
  WALK_WEST,
  WEST_WING,
  rooms,
  windowAt,
} from './motel-layout';
import type { ClutterContext } from './zone';

/**
 * The motel's clutter layer (step 4.3, DESIGN §8 and §14): chairs outside a few doors, ashtray
 * stands, a cleaning cart left on the walk, bins and a dumpster, and the oil, cracks, puddles,
 * leaves, litter, stains and weeds that go with them. Like the other layers it builds nothing
 * at Clutter 0.
 */

export const MOTEL_CLUTTER_SEED = 4343;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

export const MOTEL_PROPS: readonly Placed[] = [
  { id: 'litter-bin', x: -200.4, z: -36.3, y: FLOOR_Y, rank: 0.1 },
  { id: 'newspaper-box', x: -216.0, z: -12.3, y: LOT_Y, turn: -Math.PI / 2, seed: 4, rank: 0.25 },
  { id: 'dumpster', x: -190.4, z: -41, turn: -Math.PI / 2, seed: 3, rank: 0.3 },
  { id: 'wheelie-bin', x: -190.4, z: -38.2, turn: -Math.PI / 2, seed: 6, rank: 0.5 },
  { id: 'cone', x: -195, z: -22, y: LOT_Y, rank: 0.65 },
  { id: 'wheelie-bin', x: -229.2, z: -10, turn: Math.PI / 2, seed: 7, rank: 0.75 },
];

/** Rooms with a chair or two outside, under the window. */
const CHAIRS: readonly { room: number; rank: number; pair?: boolean }[] = [
  { room: 2, rank: 0.05, pair: true },
  { room: 4, rank: 0.15 },
  { room: 8, rank: 0.2, pair: true },
  { room: 11, rank: 0.4 },
  { room: 5, rank: 0.6 },
];
const ASHTRAYS: readonly { x: number; z: number; rank: number }[] = [
  { x: -217.25, z: -8.6, rank: 0.1 },
  { x: -205.0, z: -35.6, rank: 0.35 },
  { x: -218.6, z: -25.2, rank: 0.55 },
];
/** The housekeeping cart, left on the west walk outside room 5. */
const CART = { x: -219.05, z: -30.6, rank: 0.08 } as const;

const surface = (id: string, top: number, areas: Surface['areas']): Surface => ({ id, top, areas });
const ASPHALT = surface('motel-lot', LOT_Y + 0.01, [
  { x0: LOT.x0 + 0.3, x1: LOT.x1 - 0.5, z0: LOT.z0 + 0.3, z1: OFFICE.z0 - 0.3 },
  { x0: OFFICE_WALK.x1 + 0.3, x1: LOT.x1 - 0.5, z0: OFFICE.z0 - 0.3, z1: LOT.z1 - 0.6 },
]);
const WALKS = surface('motel-walk', FLOOR_Y + 0.003, [
  { x0: WALK_WEST.x0 + 0.2, x1: WALK_WEST.x1 - 0.1, z0: WALK_WEST.z0, z1: WALK_WEST.z1 - 0.1 },
  { x0: WALK_NORTH.x0 + 2, x1: WALK_NORTH.x1 - 0.1, z0: WALK_NORTH.z0 + 0.2, z1: WALK_NORTH.z1 - 0.1 },
]);

/** The sign's foot, the streetlight, the two cars and everything this layer places. */
const KEEPOUTS: readonly Keepout[] = [
  { x: SIGN.x, z: SIGN.z, r: 0.6 },
  { x: -190, z: -4.9, r: 0.5 },
  { x: -215.15, z: -19, r: 2.6 },
  { x: -214, z: -31.8, r: 2.8 },
  { x: CART.x, z: CART.z, r: 0.8 },
  ...ASHTRAYS.map(({ x, z }) => ({ x, z, r: 0.3 })),
];

const WALLS: readonly Wall[] = [
  { id: 'motel-west-back', facing: 'nx', at: WEST_WING.x0, from: NORTH_WING.z0 + 0.5, to: OFFICE.z1 - 0.5, bottom: 0.2, top: 2.5 },
  { id: 'motel-north-back', facing: 'nz', at: NORTH_WING.z0, from: NORTH_WING.x0 + 0.5, to: NORTH_WING.x1 - 0.5, bottom: 0.2, top: 2.5 },
  { id: 'motel-east-end', facing: 'px', at: NORTH_WING.x1, from: NORTH_WING.z0 + 0.5, to: NORTH_WING.z1 - 0.5, bottom: 0.2, top: 2.5 },
  { id: 'motel-office-end', facing: 'pz', at: OFFICE.z1, from: OFFICE.x0 + 0.5, to: -222.8, bottom: 0.2, top: 2.8 },
];

const edge = (x0: number, z0: number, x1: number, z1: number, y: number): Edge => ({ x0, z0, x1, z1, y });
const WEED_EDGES: readonly Edge[] = [
  edge(WEST_WING.x0 - 0.1, NORTH_WING.z0, WEST_WING.x0 - 0.1, OFFICE.z1, 0.0),
  edge(NORTH_WING.x0, NORTH_WING.z0 - 0.1, NORTH_WING.x1, NORTH_WING.z0 - 0.1, 0.0),
  edge(LOT.x1 - 0.2, LOT.z0 + 0.5, LOT.x1 - 0.2, LOT.z1 - 1, LOT_Y),
  edge(WALK_WEST.x1 + 0.05, WALK_WEST.z0 + 1, WALK_WEST.x1 + 0.05, WALK_WEST.z1 - 0.5, LOT_Y),
  edge(WALK_NORTH.x0 + 2.5, WALK_NORTH.z1 + 0.05, WALK_NORTH.x1, WALK_NORTH.z1 + 0.05, LOT_Y),
];

export const MOTEL_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    // Oil where cars stand, in the bays along both walks.
    { kind: 'oil', surface: ASPHALT, count: 10, length: [0.8, 1.5], aspect: [0.6, 1], within: [{ x0: -217, x1: -213.5, z0: -34, z1: -14 }] },
    { kind: 'oil', surface: ASPHALT, count: 8, length: [0.8, 1.5], aspect: [0.6, 1], within: [{ x0: -219, x1: -194, z0: -34.5, z1: -31 }] },
    { kind: 'crack', surface: ASPHALT, count: 30, length: [1.2, 2.8], aspect: [0.45, 0.6] },
    { kind: 'crack', surface: WALKS, count: 8, length: [0.8, 1.4], aspect: [0.4, 0.6] },
    { kind: 'puddle', surface: ASPHALT, count: 12, length: [1.6, 3.4], aspect: [0.55, 0.85] },
    { kind: 'leaves', surface: ASPHALT, count: 12, length: [0.8, 1.4], aspect: [0.5, 0.8] },
    { kind: 'leaves', surface: WALKS, count: 5, length: [0.5, 0.9], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: ASPHALT, count: 12, length: [0.3, 0.6], aspect: [1, 1] },
    { kind: 'litter', surface: WALKS, count: 5, length: [0.25, 0.45], aspect: [1, 1] },
  ],
  walls: [{ kind: 'stain', walls: WALLS, count: 14, width: [0.6, 1.1], height: [1.2, 2.2] }],
  weeds: [{ edges: WEED_EDGES, count: 50 }],
};

/** A metal shell chair, the kind every motel puts outside its doors, facing the lot. */
function shellChair(ctx: ClutterContext, x: number, z: number, turn: number, paint: 0 | 1): Group {
  const m = ctx.materials;
  const colour = paint === 0 ? m.paintedGreen : m.paintedRed;
  const g = new Group();
  for (const side of [-0.2, 0.2]) {
    g.add(box(side, 0, -0.18, 0.03, 0.42, 0.03, m.darkMetal));
    g.add(box(side, 0, 0.18, 0.03, 0.42, 0.03, m.darkMetal));
  }
  g.add(box(0, 0.42, 0, 0.5, 0.05, 0.46, colour));
  const back = box(0, 0.45, -0.24, 0.5, 0.45, 0.04, colour);
  back.rotation.x = -0.18;
  g.add(back);
  g.position.set(x, FLOOR_Y, z);
  g.rotation.y = turn;
  return g;
}

/** A sand-topped ashtray stand on a weighted foot. */
function ashtray(ctx: ClutterContext, x: number, z: number): Group {
  const m = ctx.materials;
  const g = new Group();
  g.add(cyl(0, 0, 0, 0.16, 0.04, m.darkMetal, 8));
  g.add(cyl(0, 0.04, 0, 0.035, 0.6, m.metal, 6));
  g.add(cyl(0, 0.64, 0, 0.14, 0.1, m.metal, 8));
  g.add(cyl(0, 0.73, 0, 0.12, 0.012, m.gravel, 8));
  g.position.set(x, FLOOR_Y, z);
  return g;
}

/** The housekeeping cart: a dark frame, folded towels on its shelves and a laundry bag. */
function cleaningCart(ctx: ClutterContext): Group {
  const m = ctx.materials;
  const g = new Group();
  for (const [x, z] of [[-0.24, -0.55], [0.24, -0.55], [-0.24, 0.55], [0.24, 0.55]] as const) {
    g.add(box(x, 0.08, z, 0.03, 1.0, 0.03, m.darkMetal));
    g.add(box(x, 0, z, 0.07, 0.08, 0.07, m.tire));
  }
  for (const y of [0.15, 0.55, 1.05]) g.add(box(0, y, 0, 0.52, 0.03, 1.14, m.darkMetal));
  for (const [y, z] of [[0.58, -0.3], [0.58, 0.05], [0.18, -0.2], [1.08, 0.3]] as const) {
    g.add(box(0, y, z, 0.42, 0.14, 0.3, m.whitePaint));
  }
  // The bag hangs off one end.
  g.add(box(0, 0.2, 0.78, 0.44, 0.75, 0.4, m.doorway));
  g.position.set(CART.x, FLOOR_Y, CART.z);
  return g;
}

/** Builds the motel's clutter for this slider setting. */
export function buildMotelClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of MOTEL_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, { y: 0, ...at }));
  }
  const byNumber = new Map(rooms().map((room) => [room.number, room]));
  CHAIRS.forEach(({ room: number, rank, pair }, i) => {
    const room = byNumber.get(number);
    if (!room || rank > clutter) return;
    const at = windowAt(room);
    const offsets = pair ? [-0.45, 0.45] : [0];
    offsets.forEach((offset, k) => {
      const paint = ((i + k) % 2) as 0 | 1;
      // Its back to the wall, a little out from it, facing the lot.
      if (room.facing === 'px') ctx.add(shellChair(ctx, room.front + 0.45, at + offset, Math.PI / 2 - 0.15 * (k - 0.5), paint));
      else ctx.add(shellChair(ctx, at + offset, room.front + 0.45, 0.15 * (k - 0.5), paint));
    });
  });
  for (const { x, z, rank } of ASHTRAYS) if (rank <= clutter) ctx.add(ashtray(ctx, x, z));
  if (CART.rank <= clutter) ctx.add(cleaningCart(ctx));
  const meshes = decalMeshes(ctx.decals, scatter(MOTEL_RULES, MOTEL_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
