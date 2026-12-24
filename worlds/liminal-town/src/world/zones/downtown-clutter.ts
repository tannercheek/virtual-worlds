import { decalMeshes, scatter, type Edge, type Keepout, type ScatterRules, type Surface, type Wall } from '../decals';
import { KERB_HEIGHT, PAINT_Y, ROAD_Y, type Rect } from '../layout';
import type { PropId, PropPlacement } from '../props';
import { buildDowntownRearClutter } from './downtown-rear-clutter';
import type { ClutterContext } from './zone';

/**
 * Downtown's clutter layer (step 2.5, DESIGN §8 and §14): DESIGN's additions (a bus shelter,
 * a phone booth, a storm drain on each block, a fire escape, a cart in the alley) and the
 * scattered detail (cracks, oil, puddles, leaves, litter, weeds, posters and stains).
 *
 * Everything here follows the Clutter slider, and at 0 nothing is built, so downtown is the
 * approved prototype exactly (SPEC §13, D36). DESIGN's additions come in first, all of them by
 * 0.15; the rest fills in toward 1.
 */

/** Downtown's scatter seed. Change it and every scattered piece moves. */
export const DOWNTOWN_CLUTTER_SEED = 2505;

/** A prop that shows once the slider reaches `rank`. */
interface Placed extends PropPlacement {
  id: PropId;
  rank: number;
}

const SOUTH = Math.PI;
const EAST_FACING = Math.PI / 2;

/** Storm drains in the gutter, one or two to each block, as DESIGN §14 asks. */
const DRAINS: readonly [x: number, side: 1 | -1][] = [
  [-64, -1], [-24, -1], [24, -1], [58, -1], [-52, 1], [-12, 1], [34, 1], [70, 1],
];
const DRAIN_Z = 3.78;

/** Manhole covers in the traffic lanes. */
const MANHOLES: readonly [x: number, z: number][] = [[-55, -2], [-8, 2.1], [28, -2], [70, 2], [-36, -20]];

export const DOWNTOWN_PROPS: readonly Placed[] = [
  // DESIGN §14's additions.
  ...DRAINS.map(([x, side], i): Placed => ({ id: 'storm-drain', x, z: side * DRAIN_Z, y: ROAD_Y, rank: 0.01 + i * 0.01 })),
  // Where the suburbs start, on the south side, open to the street.
  { id: 'bus-shelter', x: 29, z: 4.85, turn: SOUTH, rank: 0.03 },
  { id: 'phone-booth', x: -15.5, z: 5.6, turn: SOUTH, rank: 0.05 },
  // On the 3-storey brick building's front, serving its two east windows on each upper floor,
  // clear of the street tree and the power pole.
  { id: 'fire-escape', x: 13.2, z: -6.37, y: 2.2, rank: 0.04 },
  { id: 'shopping-cart', x: -0.9, z: -14.2, turn: 0.6, rank: 0.1 },
  ...MANHOLES.map(([x, z], i): Placed => ({ id: 'manhole', x, z, y: ROAD_Y, rank: 0.12 + i * 0.04 })),

  // Mid props (DESIGN §8), coming in as the slider rises.
  // A bench outside the laundromat, under its window, and a paper box by its door.
  { id: 'bench', x: -14.6, z: -6.45, rank: 0.15 },
  { id: 'utility-box', x: 19.5, z: 6.5, turn: SOUTH, rank: 0.2 },
  // Bins at the alley's mouth, against the brick building.
  { id: 'wheelie-bin', x: 1.35, z: -7.9, turn: -EAST_FACING, seed: 3, rank: 0.25 },
  { id: 'newspaper-box', x: -9.4, z: -6.5, seed: 5, rank: 0.3 },
  { id: 'wheelie-bin', x: 1.35, z: -8.8, turn: -EAST_FACING, seed: 4, rank: 0.55 },
  { id: 'parking-meter', x: 50, z: 4.45, turn: SOUTH, rank: 0.3 },
  { id: 'cone', x: 29.2, z: -2.7, rank: 0.35 },
  { id: 'mailbox', x: -24.5, z: -5.5, rank: 0.4 },
  { id: 'parking-meter', x: 53, z: 4.45, turn: SOUTH, rank: 0.45 },
  { id: 'newspaper-box', x: 31.8, z: 5.2, turn: SOUTH, seed: 2, rank: 0.5 },
  { id: 'litter-bin', x: 12.6, z: -5.3, rank: 0.55 },
  { id: 'parking-meter', x: 56, z: 4.45, turn: SOUTH, rank: 0.7 },
  { id: 'cone', x: -3.1, z: -19.6, rank: 0.8 },
];

/** Keep scattered pieces clear of these: what's in the road, and what stands by a wall. */
const KEEPOUTS: readonly Keepout[] = [
  ...DRAINS.map(([x, side]) => ({ x, z: side * DRAIN_Z, r: 0.55 })),
  ...MANHOLES.map(([x, z]) => ({ x, z, r: 0.5 })),
  { x: 29.2, z: -2.7, r: 0.35 },
  { x: 1.35, z: -8.35, r: 0.9 },
  { x: -14.6, z: -6.45, r: 1.0 },
  { x: -9.4, z: -6.5, r: 0.35 },
];

const road = (id: string, areas: readonly Rect[]): Surface => ({ id, top: PAINT_Y, areas });

/** Main St and the bit of Elm St in downtown. Above the painted lines, so decals clear them. */
const MAIN: Surface = road('road-main', [{ x0: -89.5, x1: 90, z0: -4, z1: 4 }]);
const ELM: Surface = road('road-elm', [
  { x0: -40, x1: -32, z0: -40, z1: -4 },
  { x0: -40, x1: -32, z0: 4, z1: 40 },
]);
const SIDEWALK: Surface = {
  id: 'sidewalk',
  top: KERB_HEIGHT,
  areas: [
    { x0: -89.5, x1: -40, z0: 4, z1: 7 },
    { x0: -89.5, x1: -40, z0: -7, z1: -4 },
    { x0: -32, x1: 90, z0: 4, z1: 7 },
    { x0: -32, x1: 90, z0: -7, z1: -4 },
    { x0: -43, x1: -40, z0: 7, z1: 40 },
    { x0: -32, x1: -29, z0: 7, z1: 40 },
    { x0: -43, x1: -40, z0: -40, z1: -7 },
    { x0: -32, x1: -29, z0: -40, z1: -7 },
  ],
};
/** The diner's lot: its top, then its painted bays. */
const LOT: Surface = { id: 'lot', top: 0.165, areas: [{ x0: 6, x1: 18, z0: 7, z1: 22 }] };
const ALLEY: Surface = { id: 'alley', top: 0.03, areas: [{ x0: -6, x1: 2, z0: -22, z1: -7 }] };
const VACANT_LOT: Surface = { id: 'vacant-lot', top: 0.08, areas: [{ x0: 16, x1: 26, z0: -22, z1: -7.5 }] };

/** Where water and leaves collect: along each kerb. */
const GUTTERS: readonly Rect[] = [
  { x0: -89.5, x1: 90, z0: -3.95, z1: -2.9 },
  { x0: -89.5, x1: 90, z0: 2.9, z1: 3.95 },
];
const NORTH_GUTTER: readonly Rect[] = [{ x0: -89.5, x1: 90, z0: -3.95, z1: -3.1 }];
const SOUTH_GUTTER: readonly Rect[] = [{ x0: -89.5, x1: 90, z0: 3.1, z1: 3.95 }];

/** Shop buildings (downtown.ts), whose shopfronts leave 1.2 m of wall at each end. */
const NORTH_SHOPS: readonly [number, number][] = [[-29, -18], [2, 16], [40, 52], [52, 66], [70, 84], [-60, -44], [-80, -62]];
const SOUTH_SHOPS: readonly [number, number][] = [[-29, -17], [-17, -6], [-60, -44], [-78, -62], [46, 60]];

/** The wall either side of each shopfront: where flyposters go. */
function piers(shops: readonly [number, number][], facing: 'pz' | 'nz', at: number): Wall[] {
  return shops.flatMap(([x0, x1]) => [
    { id: `${facing}-${x0}-w`, facing, at, from: x0 + 0.08, to: x0 + 1.12, bottom: 0.6, top: 2.4 },
    { id: `${facing}-${x1}-e`, facing, at, from: x1 - 1.12, to: x1 - 0.08, bottom: 0.6, top: 2.4 },
  ]);
}

/** Blank walls seen from the street: the ends facing Elm St, the warehouse, the alley. */
const BLANK_WALLS: readonly Wall[] = [
  { id: 'elm-nw', facing: 'nx', at: -29, from: -18.8, to: -7.2, bottom: 0.4, top: 6.2 },
  { id: 'elm-sw', facing: 'nx', at: -29, from: 7.2, to: 18.8, bottom: 0.4, top: 6.4 },
  { id: 'elm-ne', facing: 'px', at: -44, from: -20.8, to: -7.2, bottom: 0.4, top: 7.6 },
  { id: 'elm-se', facing: 'px', at: -44, from: 7.2, to: 18.8, bottom: 0.4, top: 5.6 },
  { id: 'warehouse-w', facing: 'pz', at: -7, from: 26.1, to: 28.4, bottom: 0.4, top: 4.8 },
  { id: 'warehouse-m', facing: 'pz', at: -7, from: 29.7, to: 32.7, bottom: 0.4, top: 2.9 },
  { id: 'warehouse-e', facing: 'pz', at: -7, from: 37.3, to: 39.9, bottom: 0.4, top: 4.8 },
  { id: 'alley-end', facing: 'pz', at: -22, from: -5.9, to: 1.9, bottom: 0.3, top: 7.2 },
  { id: 'alley-west', facing: 'px', at: -6, from: -18.8, to: -7.2, bottom: 0.3, top: 4.1 },
  { id: 'alley-east', facing: 'nx', at: 2, from: -21.8, to: -7.2, bottom: 0.3, top: 9.6 },
];

/** Flyposters go up at arm's height: the piers, and the foot of each blank wall. */
const POSTER_WALLS: readonly Wall[] = [
  ...piers(NORTH_SHOPS, 'pz', -7),
  ...piers(SOUTH_SHOPS, 'nz', 7),
  ...BLANK_WALLS.map((wall) => ({ ...wall, bottom: Math.max(wall.bottom, 0.6), top: Math.min(wall.top, 2.5) })),
];

/** Lines weeds grow along, just out from each wall foot, fence and kerb. */
const along = (x0: number, z0: number, x1: number, z1: number, y: number): Edge => ({ x0, z0, x1, z1, y });
const WEED_EDGES: readonly Edge[] = [
  // Shop fronts, 0.22 m out from the wall. The laundromat and the diner are kept clear.
  ...NORTH_SHOPS.map(([x0, x1]) => along(x0 + 0.3, -6.78, x1 - 0.3, -6.78, KERB_HEIGHT)),
  ...SOUTH_SHOPS.map(([x0, x1]) => along(x0 + 0.3, 6.78, x1 - 0.3, 6.78, KERB_HEIGHT)),
  along(26.3, -6.78, 39.7, -6.78, KERB_HEIGHT),
  // The laundromat, up to its door.
  along(-17.7, -6.78, -7.6, -6.78, KERB_HEIGHT),
  // Kerbs, where the road meets them.
  ...[-3.92, 3.92].flatMap((z) => [along(-89, z, -40.3, z, ROAD_Y), along(-31.7, z, 89, z, ROAD_Y)]),
  // The vacant lot's fence, the diner lot's back fence, the alley's walls and fence.
  along(16.2, -7.5, 25.8, -7.5, 0.08),
  along(6.2, 21.75, 17.8, 21.75, 0.165),
  along(-5.78, -18.8, -5.78, -7.3, 0.03),
  along(1.78, -21.7, 1.78, -7.3, 0.03),
  along(-5.8, -18.3, 1.8, -18.3, 0.03),
  // The ends of the buildings along Elm St.
  along(-29.22, -18.7, -29.22, -7.3, KERB_HEIGHT),
  along(-29.22, 7.3, -29.22, 18.7, KERB_HEIGHT),
];

export const DOWNTOWN_RULES: ScatterRules = {
  keepouts: KEEPOUTS,
  flats: [
    { kind: 'crack', surface: MAIN, count: 48, length: [1.2, 2.4], aspect: [0.45, 0.6], along: 'x' },
    { kind: 'crack', surface: ELM, count: 10, length: [1.2, 2.2], aspect: [0.45, 0.6], along: 'z' },
    { kind: 'oil', surface: MAIN, count: 14, length: [0.9, 1.6], aspect: [0.7, 1], within: GUTTERS },
    { kind: 'puddle', surface: MAIN, count: 20, length: [1.6, 3.0], aspect: [0.55, 0.8], within: GUTTERS, along: 'x' },
    { kind: 'puddle', surface: MAIN, count: 5, length: [1.4, 2.4], aspect: [0.6, 0.9] },
    { kind: 'puddle', surface: ELM, count: 4, length: [1.4, 2.2], aspect: [0.6, 0.9] },
    { kind: 'leaves', surface: MAIN, count: 26, length: [0.8, 1.5], aspect: [0.45, 0.6], within: NORTH_GUTTER, along: 'x', side: -1 },
    { kind: 'leaves', surface: MAIN, count: 26, length: [0.8, 1.5], aspect: [0.45, 0.6], within: SOUTH_GUTTER, along: 'x', side: 1 },
    { kind: 'leaves', surface: ELM, count: 8, length: [0.8, 1.4], aspect: [0.5, 0.7] },
    { kind: 'litter', surface: MAIN, count: 18, length: [0.45, 0.7], aspect: [1, 1], within: GUTTERS },
    { kind: 'crack', surface: SIDEWALK, count: 55, length: [0.9, 1.6], aspect: [0.45, 0.6] },
    { kind: 'leaves', surface: SIDEWALK, count: 26, length: [0.7, 1.2], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: SIDEWALK, count: 26, length: [0.45, 0.7], aspect: [1, 1] },
    { kind: 'oil', surface: SIDEWALK, count: 4, length: [0.5, 0.8], aspect: [0.8, 1] },
    { kind: 'oil', surface: LOT, count: 7, length: [0.9, 1.5], aspect: [0.7, 1], within: [{ x0: 7, x1: 18, z0: 13, z1: 18 }] },
    { kind: 'crack', surface: LOT, count: 6, length: [1.0, 1.8], aspect: [0.45, 0.6] },
    { kind: 'puddle', surface: LOT, count: 3, length: [1.4, 2.2], aspect: [0.6, 0.9] },
    { kind: 'leaves', surface: LOT, count: 5, length: [0.8, 1.3], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: LOT, count: 4, length: [0.3, 0.55], aspect: [1, 1] },
    { kind: 'oil', surface: ALLEY, count: 3, length: [0.8, 1.4], aspect: [0.7, 1] },
    { kind: 'puddle', surface: ALLEY, count: 3, length: [1.2, 2.0], aspect: [0.6, 0.9] },
    { kind: 'crack', surface: ALLEY, count: 4, length: [1.0, 1.8], aspect: [0.45, 0.6] },
    { kind: 'litter', surface: ALLEY, count: 8, length: [0.3, 0.55], aspect: [1, 1] },
    { kind: 'leaves', surface: ALLEY, count: 4, length: [0.8, 1.3], aspect: [0.5, 0.8] },
    { kind: 'litter', surface: VACANT_LOT, count: 8, length: [0.3, 0.55], aspect: [1, 1] },
  ],
  walls: [
    { kind: 'poster', walls: POSTER_WALLS, count: 30, width: [0.5, 0.62], height: [0.75, 0.95] },
    { kind: 'stain', walls: BLANK_WALLS, count: 14, width: [0.6, 1.0], height: [1.6, 3.2] },
  ],
  weeds: [{ edges: WEED_EDGES, count: 85 }],
};

/** Builds downtown's clutter for this slider setting. */
export function buildDowntownClutter(ctx: ClutterContext, clutter: number): void {
  for (const { id, rank, ...at } of DOWNTOWN_PROPS) {
    if (rank <= clutter) ctx.add(ctx.props.place(id, at));
  }
  const scattered = scatter(DOWNTOWN_RULES, DOWNTOWN_CLUTTER_SEED, clutter);
  const meshes = decalMeshes(ctx.decals, scattered);
  if (meshes.length > 0) ctx.add(...meshes);
  // Step 4.1's back alleys and car park, in the same group so they merge with these: one more
  // group would mean one more draw per material (SPEC §8).
  buildDowntownRearClutter(ctx, clutter);
}
