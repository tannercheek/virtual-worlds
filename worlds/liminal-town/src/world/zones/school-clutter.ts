import { decalMeshes, scatter, type Edge, type Keepout, type ScatterRules, type Surface, type Wall } from '../decals';
import { KERB_HEIGHT } from '../layout';
import type { PropId, PropPlacement } from '../props';
import {
  BLEACHERS,
  CAR,
  ELM_LAMPS,
  ELM_LAMP_X,
  FENCE,
  FIELD_PATH,
  FLAGPOLE,
  FIELD_LAMP,
  GYM,
  GYM_DOORS,
  LAWN_Y,
  LOT,
  LOT_ENTRY,
  LOT_LAMPS,
  PAVED_Y,
  PLAZA,
  SCHOOL_BOUNDS,
  SHELTER,
  SIDEWALK_BACK,
  WALK,
  WING,
} from './school-layout';
import type { ClutterContext } from './zone';

/**
 * The school's clutter layer (step 4.7, DESIGN §8 and §14): cones left in the lot, bins by the
 * doors, the bleachers and the bus stop, and the cracks, oil, puddles, leaves, litter, weeds and
 * stains of a place nobody has tidied for a while. Like the other layers it builds nothing at
 * Clutter 0.
 */

export const SCHOOL_CLUTTER_SEED = 4747;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

export const SCHOOL_PROPS: readonly Placed[] = [
  // Cones across the aisle by the way in, left from some morning's drop-off.
  { id: 'cone', x: -21.5, z: 77.2, y: PAVED_Y, rank: 0.05 },
  { id: 'cone', x: -21.5, z: 79.4, y: PAVED_Y, rank: 0.2, turn: 0.4 },
  { id: 'cone', x: -21.2, z: 81.3, y: PAVED_Y, rank: 0.45, turn: 1.1 },
  { id: 'litter-bin', x: 1.0, z: 63.9, y: PAVED_Y, rank: 0.08 },
  { id: 'litter-bin', x: 14.9, z: 63.9, y: PAVED_Y, rank: 0.3 },
  { id: 'litter-bin', x: 22.6, z: 96.2, y: LAWN_Y, rank: 0.15 },
  { id: 'litter-bin', x: -30.5, z: 101.4, y: KERB_HEIGHT, rank: 0.25 },
];

/* ---------------------------------------------------------------- surfaces */

/** The lot's bay lines lie on the asphalt, so its decals clear them. */
const LOT_SURFACE: Surface = { id: 'school-lot', top: PAVED_Y + 0.015, areas: [LOT, LOT_ENTRY] };
const PAVING: Surface = { id: 'school-paving', top: PAVED_Y, areas: [WALK, PLAZA, FIELD_PATH] };
const SIDEWALK: Surface = { id: 'school-sidewalk', top: KERB_HEIGHT, areas: [{ x0: SCHOOL_BOUNDS.x0, x1: SIDEWALK_BACK, z0: SCHOOL_BOUNDS.z0, z1: SCHOOL_BOUNDS.z1 }] };
/** Along the lot's kerbs, where leaves and litter blow. */
const LOT_EDGES = [
  { x0: LOT.x0, x1: LOT.x1, z0: LOT.z0, z1: LOT.z0 + 1.2 },
  { x0: LOT.x0, x1: LOT.x1, z0: LOT.z1 - 1.2, z1: LOT.z1 },
  { x0: LOT.x1 - 1.2, x1: LOT.x1, z0: LOT.z0, z1: LOT.z1 },
] as const;

const KEEPOUTS: readonly Keepout[] = [
  ...SCHOOL_PROPS.map(({ x, z }) => ({ x, z, r: 0.6 })),
  ...ELM_LAMPS.map(({ z }) => ({ x: ELM_LAMP_X + 0.85, z, r: 0.4 })),
  ...[...LOT_LAMPS, FIELD_LAMP].map(({ x, z }) => ({ x, z, r: 0.4 })),
  { x: SHELTER.x, z: SHELTER.z, r: 2.1 },
  { x: CAR.x, z: CAR.z, r: 2.7 },
  { x: FLAGPOLE.x, z: FLAGPOLE.z, r: 1.2 },
  ...BLEACHERS.map(({ x, z }) => ({ x, z, r: 3.4 })),
];

const edge = (x0: number, z0: number, x1: number, z1: number, y = LAWN_Y): Edge => ({ x0, z0, x1, z1, y });

/** Along the fence's foot, the lot's kerbs, the paths and the walls that stand in grass. */
const WEED_EDGES: readonly Edge[] = [
  edge(FENCE.x0 + 0.1, FENCE.z0 + 0.1, FENCE.gate[0] - 0.2, FENCE.z0 + 0.1),
  edge(FENCE.gate[1] + 0.2, FENCE.z0 - 0.1, FENCE.x1 - 0.1, FENCE.z0 - 0.1),
  edge(FENCE.x0 + 0.1, FENCE.z1 - 0.1, FENCE.x1 - 0.1, FENCE.z1 - 0.1),
  edge(FENCE.x0 + 0.1, FENCE.z0 + 0.2, FENCE.x0 + 0.1, FENCE.z1 - 0.2),
  edge(FENCE.x1 - 0.1, FENCE.z0 + 0.2, FENCE.x1 - 0.1, FENCE.z1 - 0.2),
  edge(LOT.x0 + 0.5, LOT.z1 + 0.08, LOT.x1, LOT.z1 + 0.08),
  edge(LOT.x1 + 0.08, LOT.z0, LOT.x1 + 0.08, LOT.z1),
  edge(FIELD_PATH.x1 + 0.08, GYM.z1 + 0.5, FIELD_PATH.x1 + 0.08, FIELD_PATH.z1 - 0.3),
  edge(GYM.x1 + 0.08, GYM.z0 + 0.5, GYM.x1 + 0.08, GYM.z1 - 0.3),
  edge(WING.x0 + 0.5, WING.z0 - 0.08, GYM.x0 - 0.3, WING.z0 - 0.08),
  edge(WING.x0 - 0.08, WING.z0 + 0.4, WING.x0 - 0.08, 60),
];

/** Brick faces seen from the lot, the path and Elm St: stains only, kept under the sills. */
const LOW_WALLS: readonly Wall[] = [
  { id: 'school-wing-south-west', facing: 'pz', at: WING.z1, from: -13.6, to: 3.6, bottom: PAVED_Y + 0.05, top: 0.85 },
  { id: 'school-wing-south-east', facing: 'pz', at: WING.z1, from: 12.6, to: 31.6, bottom: PAVED_Y + 0.05, top: 0.85 },
  { id: 'school-wing-west', facing: 'nx', at: WING.x0, from: WING.z0 + 0.3, to: 60.0, bottom: 0.05, top: 0.85 },
];
/** The gym's high windows leave its walls bare below. */
const GYM_WALLS: readonly Wall[] = [
  { id: 'school-gym-south-a', facing: 'pz', at: GYM.z1, from: GYM.x0 + 0.3, to: GYM_DOORS.x0 - 0.3, bottom: 0.05, top: 4.6 },
  { id: 'school-gym-south-b', facing: 'pz', at: GYM.z1, from: GYM_DOORS.x1 + 0.3, to: GYM.x1 - 0.3, bottom: 0.05, top: 4.6 },
  { id: 'school-gym-west', facing: 'nx', at: GYM.x0, from: WING.z1 + 0.4, to: GYM.z1 - 0.3, bottom: 0.05, top: 4.6 },
  { id: 'school-gym-east', facing: 'px', at: GYM.x1, from: GYM.z0 + 0.3, to: GYM.z1 - 0.3, bottom: 0.05, top: 4.6 },
];

export const SCHOOL_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    { kind: 'crack', surface: LOT_SURFACE, count: 34, length: [1.2, 2.4], aspect: [0.45, 0.6] },
    { kind: 'oil', surface: LOT_SURFACE, count: 12, length: [0.8, 1.4], aspect: [0.7, 1], within: [{ x0: LOT.x0, x1: LOT.x1, z0: 68.6, z1: 73 }, { x0: LOT.x0, x1: LOT.x1, z0: 83, z1: 87.4 }] },
    { kind: 'puddle', surface: LOT_SURFACE, count: 10, length: [1.6, 3.0], aspect: [0.55, 0.85] },
    { kind: 'leaves', surface: LOT_SURFACE, count: 24, length: [0.8, 1.5], aspect: [0.45, 0.65], within: LOT_EDGES },
    { kind: 'litter', surface: LOT_SURFACE, count: 8, length: [0.45, 0.7], aspect: [1, 1] },
    { kind: 'crack', surface: PAVING, count: 22, length: [0.9, 1.6], aspect: [0.45, 0.6] },
    { kind: 'leaves', surface: PAVING, count: 18, length: [0.7, 1.2], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: PAVING, count: 5, length: [0.45, 0.7], aspect: [1, 1] },
    { kind: 'crack', surface: SIDEWALK, count: 22, length: [0.9, 1.6], aspect: [0.45, 0.6] },
    { kind: 'leaves', surface: SIDEWALK, count: 16, length: [0.7, 1.2], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: SIDEWALK, count: 5, length: [0.45, 0.7], aspect: [1, 1] },
  ],
  walls: [
    { kind: 'stain', walls: LOW_WALLS, count: 8, width: [0.6, 1.1], height: [0.4, 0.7] },
    { kind: 'stain', walls: GYM_WALLS, count: 7, width: [0.7, 1.2], height: [1.4, 3.0] },
  ],
  weeds: [{ edges: WEED_EDGES, count: 80 }],
};

/** Builds the school's clutter for this slider setting. */
export function buildSchoolClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of SCHOOL_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, at));
  }
  const meshes = decalMeshes(ctx.decals, scatter(SCHOOL_RULES, SCHOOL_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
