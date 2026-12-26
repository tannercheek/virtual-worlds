import { decalMeshes, scatter, type Keepout, type ScatterRules, type Surface } from '../decals';
import { GROUND_Y } from '../layout';
import type { PropId, PropPlacement } from '../props';
import { BIN, CAR, LAKE_WALL, LAMPS, PAD, VIEWER, WALL, WALL_FACE_Z } from './lakeside-layout';
import type { ClutterContext } from './zone';

/**
 * The overlook's clutter layer (step 4.9, DESIGN §8 and §14): puddles over the wet pad (they
 * spread with Wet streets), cracks, pine needles blown in at its edges, a little litter, weeds
 * along the foot of the wall, and rocks among the pines. No stains on the wall: at its low
 * height they read as noise in the hero shots. Like the
 * other layers it builds nothing at Clutter 0.
 */

export const LAKESIDE_CLUTTER_SEED = 4949;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

/** Rocks among the pines either side of the pad, never on it. */
export const LAKESIDE_PROPS: readonly Placed[] = [
  { id: 'rock', x: 19.6, z: -316.4, turn: 0.6, rank: 0.15 },
  { id: 'rock', x: 68.8, z: -320.2, turn: 2.1, rank: 0.3 },
  { id: 'rock', x: 20.8, z: -325.1, turn: 4.0, rank: 0.5 },
  { id: 'rock', x: 69.4, z: -311.6, turn: 1.2, rank: 0.7 },
];

/** The pad, all but a strip along its edges and the wall's foot, so a decal never hangs over. */
const ON_PAD: Surface = {
  id: 'lakeside-pad:asphalt',
  top: PAD.top,
  areas: [{ x0: PAD.x0 + WALL.thick + 0.6, x1: PAD.x1 - WALL.thick - 0.6, z0: WALL_FACE_Z + 0.4, z1: PAD.z1 - 0.6 }],
};

/** Where wind leaves pine needles: in drifts along the pad's west and east ends. */
const PAD_ENDS = [
  { x0: PAD.x0 + WALL.thick + 0.6, x1: PAD.x0 + 6, z0: WALL_FACE_Z + 0.4, z1: PAD.z1 - 0.6 },
  { x0: PAD.x1 - 6, x1: PAD.x1 - WALL.thick - 0.6, z0: WALL_FACE_Z + 0.4, z1: PAD.z1 - 0.6 },
];

const KEEPOUTS: readonly Keepout[] = [
  // The car, its whole length, so nothing shows through its floor.
  { x: CAR.x - 1.4, z: CAR.z, r: 1.4 },
  { x: CAR.x, z: CAR.z, r: 1.4 },
  { x: CAR.x + 1.4, z: CAR.z, r: 1.4 },
  { x: LAMPS.wall.x, z: LAMPS.wall.z - 0.85, r: 0.4 },
  { x: VIEWER.x, z: VIEWER.z, r: 0.5 },
  { x: BIN.x, z: BIN.z, r: 0.6 },
  { x: LAKE_WALL.x, z: LAKE_WALL.z, r: 0.5 },
  ...LAKESIDE_PROPS.map(({ x, z }) => ({ x, z, r: 1.2 })),
];

export const LAKESIDE_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    { kind: 'puddle', surface: ON_PAD, count: 16, length: [1.2, 2.4], aspect: [0.5, 0.85] },
    { kind: 'crack', surface: ON_PAD, count: 16, length: [0.9, 1.6], aspect: [0.4, 0.6] },
    { kind: 'leaves', surface: ON_PAD, within: PAD_ENDS, count: 14, length: [0.7, 1.3], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: ON_PAD, count: 5, length: [0.25, 0.45], aspect: [1, 1] },
    { kind: 'oil', surface: ON_PAD, count: 3, length: [0.8, 1.3], aspect: [0.5, 0.8] },
  ],
  walls: [],
  weeds: [
    {
      edges: [
        { x0: PAD.x0 + WALL.thick + 0.1, z0: WALL_FACE_Z + 0.08, x1: PAD.x1 - WALL.thick - 0.1, z1: WALL_FACE_Z + 0.08, y: PAD.top },
        { x0: PAD.x0 - 0.2, z0: PAD.z1 - 1, x1: PAD.x0 - 0.2, z1: WALL_FACE_Z + 1, y: GROUND_Y },
        { x0: PAD.x1 + 0.2, z0: PAD.z1 - 1, x1: PAD.x1 + 0.2, z1: WALL_FACE_Z + 1, y: GROUND_Y },
      ],
      count: 36,
    },
  ],
};

/** Builds the overlook's clutter for this slider setting. */
export function buildLakesideClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of LAKESIDE_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, { y: GROUND_Y - 0.1, ...at }));
  }
  const meshes = decalMeshes(ctx.decals, scatter(LAKESIDE_RULES, LAKESIDE_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
