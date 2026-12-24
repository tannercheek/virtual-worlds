import { decalMeshes, scatter, type Edge, type Keepout, type ScatterRules, type Surface, type Wall } from '../decals';
import { GROUND_Y } from '../layout';
import type { PropId, PropPlacement } from '../props';
import {
  BAYS,
  BLOCKS,
  BIN_PEN,
  COURT_LAMP,
  GARAGES,
  GARAGE_CAR,
  GARAGE_LANE,
  LANE_LAMP,
  PARKING_LANE,
  PATHS,
  bayCentre,
  PARKED,
} from './apartments-layout';
import type { ClutterContext } from './zone';

/**
 * The apartment blocks' clutter layer (step 4.4, DESIGN §8 and §14): bins by the entrances, a
 * shopping cart left in the courtyard, a cone in the garage lane, and the oil, cracks, puddles,
 * leaves, litter, stains and weeds that go with them. Like the other layers it builds nothing
 * at Clutter 0.
 */

export const APARTMENTS_CLUTTER_SEED = 4444;

interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

const LANE_Y = 0.02;
const PATH_Y = 0.01;

export const APARTMENTS_PROPS: readonly Placed[] = [
  { id: 'litter-bin', x: -86.6, z: -118.9, y: PATH_Y, rank: 0.1 },
  { id: 'litter-bin', x: -72.6, z: -99.1, y: PATH_Y, rank: 0.2 },
  { id: 'shopping-cart', x: -91.8, z: -106.6, turn: 0.7, rank: 0.3 },
  { id: 'cone', x: -96.5, z: -139.2, y: LANE_Y, rank: 0.4 },
  { id: 'wheelie-bin', x: -64.6, z: -141.9, y: LANE_Y, turn: Math.PI, seed: 4, rank: 0.5 },
  { id: 'litter-bin', x: -95.2, z: -104.4, y: PATH_Y, rank: 0.6 },
  { id: 'utility-box', x: -52.8, z: -96.6, turn: -Math.PI / 2, rank: 0.7 },
];

const surface = (id: string, top: number, areas: Surface['areas']): Surface => ({ id, top, areas });
const LANES = surface('apartments-lanes', LANE_Y + 0.01, [
  { x0: GARAGE_LANE.x0 + 0.3, x1: GARAGE_LANE.x1 - 0.3, z0: GARAGE_LANE.z0 + 0.3, z1: GARAGE_LANE.z1 - 0.3 },
  { x0: PARKING_LANE.x0 + 0.3, x1: PARKING_LANE.x1 - 0.3, z0: PARKING_LANE.z0 + 0.3, z1: BAYS.z1 - 0.3 },
]);
const WALKS = surface(
  'apartments-paths',
  PATH_Y,
  PATHS.map((path) => ({ x0: path.x0 + 0.2, x1: path.x1 - 0.2, z0: path.z0 + 0.2, z1: path.z1 - 0.2 })),
);

/** The lamp poles, the car at the garage, the props this layer places and the entrance steps. */
const KEEPOUTS: readonly Keepout[] = [
  { x: COURT_LAMP.x, z: COURT_LAMP.z, r: 0.5 },
  { x: LANE_LAMP.x, z: LANE_LAMP.z, r: 0.5 },
  { x: GARAGE_CAR.x, z: GARAGE_CAR.z, r: 2.6 },
  ...APARTMENTS_PROPS.map(({ x, z }) => ({ x, z, r: 0.6 })),
];

/** The blocks' outer faces away from the courtyard, the garages' back and the bin pen. */
const WALLS: readonly Wall[] = [
  ...BLOCKS.flatMap((block): Wall[] => {
    const { x0, x1, z0, z1 } = block;
    const ends: Wall[] =
      block.front === 'pz' || block.front === 'nz'
        ? [
            { id: `${block.id}-west-end`, facing: 'nx', at: x0, from: z0 + 0.5, to: z1 - 0.5, bottom: 0.5, top: 3 },
            { id: `${block.id}-east-end`, facing: 'px', at: x1, from: z0 + 0.5, to: z1 - 0.5, bottom: 0.5, top: 3 },
          ]
        : [
            { id: `${block.id}-north-end`, facing: 'nz', at: z0, from: x0 + 0.5, to: x1 - 0.5, bottom: 0.5, top: 3 },
            { id: `${block.id}-south-end`, facing: 'pz', at: z1, from: x0 + 0.5, to: x1 - 0.5, bottom: 0.5, top: 3 },
          ];
    return ends;
  }),
  { id: 'garages-back', facing: 'nz', at: GARAGES.z0, from: GARAGES.x0 + 0.5, to: GARAGES.x1 - 0.5, bottom: 0.2, top: 2.2 },
  { id: 'garages-west', facing: 'nx', at: GARAGES.x0, from: GARAGES.z0 + 0.5, to: GARAGES.z1 - 0.5, bottom: 0.2, top: 2.2 },
  { id: 'bin-pen', facing: 'nz', at: BIN_PEN.z0, from: BIN_PEN.x0 + 0.3, to: BIN_PEN.x1 - 0.3, bottom: 0.1, top: 1.1 },
];

const edge = (x0: number, z0: number, x1: number, z1: number, y: number): Edge => ({ x0, z0, x1, z1, y });
const LAWN_Y = GROUND_Y + 0.02;
/** Along each block's plinth, the garages' front and back, and the lanes' grass edges. */
const WEED_EDGES: readonly Edge[] = [
  ...BLOCKS.flatMap((block) => {
    const { x0, x1, z0, z1 } = block;
    const o = 0.1;
    return [
      edge(x0 - o, z0 - o, x1 + o, z0 - o, LAWN_Y),
      edge(x0 - o, z1 + o, x1 + o, z1 + o, LAWN_Y),
      edge(x0 - o, z0, x0 - o, z1, LAWN_Y),
      edge(x1 + o, z0, x1 + o, z1, LAWN_Y),
    ];
  }),
  edge(GARAGES.x0, GARAGES.z0 - 0.1, GARAGES.x1, GARAGES.z0 - 0.1, LAWN_Y),
  edge(GARAGES.x0 + 0.5, GARAGES.z1 + 0.05, GARAGES.x1 - 0.5, GARAGES.z1 + 0.05, LANE_Y),
  edge(GARAGE_LANE.x0, GARAGE_LANE.z1 + 0.1, GARAGE_LANE.x1, GARAGE_LANE.z1 + 0.1, LAWN_Y),
  edge(PARKING_LANE.x0, PARKING_LANE.z0 - 0.1, PARKING_LANE.x1, PARKING_LANE.z0 - 0.1, LAWN_Y),
];

/** Oil where the cars stand: under each parked car and in the empty bays too. */
const BAY_OIL = PARKED.map(({ bay }) => ({ x0: bayCentre(bay) - 0.9, x1: bayCentre(bay) + 0.9, z0: BAYS.z0 + 0.6, z1: BAYS.z1 - 1 }));

export const APARTMENTS_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    { kind: 'oil', surface: LANES, count: 8, length: [0.8, 1.5], aspect: [0.6, 1], within: BAY_OIL },
    { kind: 'oil', surface: LANES, count: 6, length: [0.8, 1.4], aspect: [0.6, 1], within: [{ x0: BAYS.x0, x1: BAYS.x0 + BAYS.count * BAYS.width, z0: BAYS.z0, z1: BAYS.z1 }] },
    { kind: 'oil', surface: LANES, count: 5, length: [0.8, 1.4], aspect: [0.6, 1], within: [{ x0: GARAGES.x0, x1: GARAGES.x1, z0: GARAGE_LANE.z0, z1: GARAGE_LANE.z0 + 2.5 }] },
    { kind: 'crack', surface: LANES, count: 30, length: [1.2, 2.8], aspect: [0.45, 0.6] },
    { kind: 'crack', surface: WALKS, count: 16, length: [0.8, 1.6], aspect: [0.4, 0.6] },
    { kind: 'puddle', surface: LANES, count: 12, length: [1.6, 3.4], aspect: [0.55, 0.85] },
    { kind: 'puddle', surface: WALKS, count: 6, length: [0.8, 1.6], aspect: [0.55, 0.85] },
    { kind: 'leaves', surface: WALKS, count: 12, length: [0.6, 1.1], aspect: [0.5, 0.8] },
    { kind: 'leaves', surface: LANES, count: 8, length: [0.8, 1.4], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: WALKS, count: 10, length: [0.25, 0.5], aspect: [1, 1] },
    { kind: 'litter', surface: LANES, count: 8, length: [0.3, 0.6], aspect: [1, 1] },
  ],
  walls: [
    { kind: 'stain', walls: WALLS, count: 16, width: [0.6, 1.2], height: [1.2, 2.4] },
    { kind: 'poster', walls: WALLS.filter((wall) => wall.id === 'garages-back' || wall.id === 'bin-pen'), count: 3, width: [0.45, 0.6], height: [0.6, 0.8] },
  ],
  weeds: [{ edges: WEED_EDGES, count: 70 }],
};

/** Builds the apartment blocks' clutter for this slider setting. */
export function buildApartmentsClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of APARTMENTS_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, { y: GROUND_Y + 0.02, ...at }));
  }
  const meshes = decalMeshes(ctx.decals, scatter(APARTMENTS_RULES, APARTMENTS_CLUTTER_SEED, clutter));
  if (meshes.length > 0) ctx.add(...meshes);
}
