import { decalMeshes, scatter, type Edge, type Keepout, type ScatterRules, type Surface, type Wall } from '../decals';
import type { Rect, Vec2 } from '../layout';
import type { PropId, PropPlacement } from '../props';
import {
  BENCHES,
  BRIDGE,
  FOUNTAIN,
  GAZEBO,
  HEDGE_RUNS,
  HEDGE_X,
  LAMPS,
  LAWN_Y,
  NOTICE_BOARD,
  PARK_BOUNDS,
  PATHS,
  PICNIC_TABLES,
  TREES,
  type ParkPath,
} from './park-layout';
import type { ClutterContext } from './zone';

/**
 * The park's clutter layer (step 4.5, DESIGN §8 and §14): litter bins by the benches and the
 * entrance, and the fallen leaves, litter, cracks, puddles, weeds and notices that go with
 * them. Leaves fall thickest on the lawns under the trees. Like the other layers it builds
 * nothing at Clutter 0.
 */

export const PARK_CLUTTER_SEED = 4545;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

/** Each beside a bench or a path, never on one. */
export const PARK_PROPS: readonly Placed[] = [
  { id: 'litter-bin', x: 16.4, z: -102.9, rank: 0.1 },
  { id: 'litter-bin', x: -12.4, z: -98.6, rank: 0.2 },
  { id: 'litter-bin', x: 43.3, z: -105.8, rank: 0.3 },
  { id: 'litter-bin', x: 59.6, z: -88.4, rank: 0.4 },
  { id: 'litter-bin', x: 12.2, z: -91.6, rank: 0.5 },
  { id: 'litter-bin', x: 41.4, z: -130.6, rank: 0.6 },
];

/** Squares 1.5 m across, centred on a path every 1.5 m: inside it at any angle (its half-diagonal is under 1.1 m). */
function tiles(path: ParkPath): Rect[] {
  const out: Rect[] = [];
  const half = Math.min(0.75, path.width / 2 - 0.35);
  let since = Infinity;
  path.line.forEach(([x, z], i) => {
    const [px, pz] = path.line[Math.max(0, i - 1)] as Vec2;
    since += Math.hypot(x - px, z - pz);
    if (since < 1.5) return;
    since = 0;
    // Clipped to the plot: the entrances run on across the verge, which is Elm St's.
    const { x0, x1, z0, z1 } = PARK_BOUNDS;
    if (x - half < x0 + 0.1 || x + half > x1 - 0.1 || z - half < z0 + 0.1 || z + half > z1 - 0.1) return;
    out.push({ x0: x - half, x1: x + half, z0: z - half, z1: z + half });
  });
  return out;
}

const pathSurface = (paths: readonly ParkPath[], id: string, y: number): Surface => ({ id, top: y, areas: paths.flatMap(tiles) });
const ON_RING = pathSurface(PATHS.filter((path) => path.id === 'ring'), 'park-ring:asphalt', PATHS[0]?.y ?? 0.01);
const ON_PATHS = pathSurface(PATHS.filter((path) => path.id !== 'ring' && !path.id.startsWith('bridge')), 'park-paths:asphalt', 0);

/** Under each tree, where its leaves fall. The paths drawn over the lawn hide any that fall on them. */
const UNDER_TREES: Surface = {
  id: 'park-lawn',
  top: LAWN_Y,
  areas: [...TREES.broadleaves, ...TREES.pines.filter((_, i) => i % 3 === 0)].map(({ x, z }) => ({ x0: x - 2.6, x1: x + 2.6, z0: z - 2.6, z1: z + 2.6 })),
};

const KEEPOUTS: readonly Keepout[] = [
  ...LAMPS.map(({ x, z }) => ({ x, z, r: 0.4 })),
  ...BENCHES.map(({ x, z }) => ({ x, z, r: 1.1 })),
  ...PICNIC_TABLES.map(({ x, z }) => ({ x, z, r: 1.3 })),
  ...PARK_PROPS.map(({ x, z }) => ({ x, z, r: 0.5 })),
  { x: GAZEBO.x, z: GAZEBO.z, r: 2.7 },
  { x: FOUNTAIN[0], z: FOUNTAIN[1], r: 0.7 },
  // The ends of the footbridge, which stands over the paths there.
  { x: BRIDGE.x, z: BRIDGE.z0, r: 1.4 },
  { x: BRIDGE.x, z: BRIDGE.z1, r: 1.4 },
];

/** The notice board's face, towards Elm St. */
const BOARD: Wall = {
  id: 'park-notice-board',
  facing: 'nx',
  at: NOTICE_BOARD.x - 0.05,
  from: NOTICE_BOARD.z - 0.78,
  to: NOTICE_BOARD.z + 0.78,
  bottom: 0.95 + LAWN_Y,
  top: 1.72 + LAWN_Y,
};

const edge = (x0: number, z0: number, x1: number, z1: number, y = LAWN_Y): Edge => ({ x0, z0, x1, z1, y });
/** At the foot of the hedges, the bridge's footings and the fountain's pad. */
const WEED_EDGES: readonly Edge[] = [
  ...HEDGE_RUNS.map(([z0, z1]) => edge(HEDGE_X + 0.55, z0 + 0.4, HEDGE_X + 0.55, z1 - 0.4)),
  ...[BRIDGE.z0 + 0.4, BRIDGE.z1 - 0.4].flatMap((z) => [
    edge(BRIDGE.x - BRIDGE.width / 2 - 0.2, z - 0.6, BRIDGE.x - BRIDGE.width / 2 - 0.2, z + 0.6),
    edge(BRIDGE.x + BRIDGE.width / 2 + 0.2, z - 0.6, BRIDGE.x + BRIDGE.width / 2 + 0.2, z + 0.6),
  ]),
  edge(FOUNTAIN[0] - 0.5, FOUNTAIN[1] + 0.5, FOUNTAIN[0] + 0.5, FOUNTAIN[1] + 0.5),
];

export const PARK_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    { kind: 'leaves', surface: UNDER_TREES, count: 60, length: [0.7, 1.4], aspect: [0.5, 0.8] },
    { kind: 'leaves', surface: ON_RING, count: 22, length: [0.6, 1.1], aspect: [0.5, 0.8] },
    { kind: 'leaves', surface: ON_PATHS, count: 22, length: [0.6, 1.1], aspect: [0.5, 0.8] },
    { kind: 'crack', surface: ON_RING, count: 14, length: [0.8, 1.4], aspect: [0.4, 0.6] },
    { kind: 'crack', surface: ON_PATHS, count: 12, length: [0.8, 1.4], aspect: [0.4, 0.6] },
    { kind: 'puddle', surface: ON_RING, count: 10, length: [0.9, 1.4], aspect: [0.55, 0.85] },
    { kind: 'puddle', surface: ON_PATHS, count: 8, length: [0.9, 1.4], aspect: [0.55, 0.85] },
    { kind: 'litter', surface: ON_RING, count: 8, length: [0.25, 0.45], aspect: [1, 1] },
    { kind: 'litter', surface: ON_PATHS, count: 6, length: [0.25, 0.45], aspect: [1, 1] },
  ],
  walls: [{ kind: 'poster', walls: [BOARD], count: 3, width: [0.42, 0.55], height: [0.55, 0.7] }],
  weeds: [{ edges: WEED_EDGES, count: 40 }],
};

/** Builds the park's clutter for this slider setting. */
export function buildParkClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of PARK_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, { y: LAWN_Y, ...at }));
  }
  const meshes = decalMeshes(ctx.decals, scatter(PARK_RULES, PARK_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
