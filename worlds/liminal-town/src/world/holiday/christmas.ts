import type { Facing } from '../kit';
import { KERB_HEIGHT, TURNING_CIRCLE, ZONES, type Rect } from '../layout';
import { BLOCKS, FLOOR_HEIGHT, WINDOW as FLAT_WINDOW, faceAt, panelCentre, type Block } from '../zones/apartments-layout';
import { DINER } from '../zones/diner';
import { DOOR as MOTEL_DOOR, EAVE_Y, FLOOR_Y as MOTEL_FLOOR_Y, OFFICE, OVERHANG, WALK_WEST } from '../zones/motel-layout';
import { GAZEBO, LAWN_Y as PARK_LAWN_Y } from '../zones/park-layout';
import { FLOOR_Y as SCHOOL_WINDOW_Y, LIT_ROOM, ROOM_WINDOWS, WINDOW as SCHOOL_WINDOW, WING } from '../zones/school-layout';
import { DOOR_CLEARANCE, FLOOR_Y, STOREY, WINDOW as HOUSE_WINDOW, frontSlots, house, spans, toWorld, type House } from '../zones/suburbs-layout';
import { CHRISTMAS_ROOMS } from './christmas-rooms';
import type { Decoration, Garland, HolidayRules, LightString, Point, Wreath } from './scatter';

/**
 * Christmas, area by area (step 6.1, DESIGN §18): subtle, never tacky. A few people put a few
 * things up and nobody came back to take them down. The forest and the lake have nothing. The
 * three rooms are in christmas-rooms.ts.
 */

const boundsOf = (id: string): Rect => {
  const zone = ZONES.find((candidate) => candidate.id === id);
  if (!zone) throw new Error(`There's no area called ${id}.`);
  return zone.bounds;
};

const wreath = (at: Point, facing: Facing, size = 0.62): Wreath => ({ kind: 'wreath', at, facing, size });
/** Evenly spaced hooks from one point to another. */
const strung = (from: Point, to: Point, swags: number, droop: number): LightString => ({
  kind: 'string',
  droop,
  hooks: Array.from({ length: swags + 1 }, (_, i) => {
    const t = i / swags;
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, from[2] + (to[2] - from[2]) * t] as const;
  }),
});

/* ---------------------------------------------------------------- downtown */

/** Shop walls stand at z ±7 (downtown.ts). Things hang this far in front of them. */
const NORTH_FRONT = -7 + 0.08;
const SOUTH_FRONT = 7 - 0.08;
/** Just over the shopfronts, whose glass tops out at 2.55 m. */
const SHOP_STRING_Y = 2.74;

/** On one of downtown's lamp posts. Its bow faces the traffic coming into town from the east. */
const lampPost = (x: number, side: 1 | -1): Garland => ({ kind: 'garland', x, z: side * 4.6, bottom: 1.9, top: 3.3, post: 0.09, facing: 'px' });

const DOWNTOWN: HolidayRules = {
  area: 'downtown',
  bounds: boundsOf('downtown'),
  // Its one indoor piece, the string inside the diner's glass.
  building: DINER,
  seed: 6101,
  placed: [
    { id: 'diner-door-wreath', rank: 0, piece: wreath([4, 1.62, 6.96], 'nz') },
    // Under the neon, over part of the laundromat's window. It stops short of both ends.
    { id: 'laundromat-string', rank: 0, piece: strung([-15.8, 2.92, NORTH_FRONT], [-8.9, 2.88, NORTH_FRONT], 4, 0.17) },
    { id: 'lamp-garland', rank: 0, piece: lampPost(12, 1) },
    // On the laundromat's glass door.
    { id: 'laundromat-wreath', rank: 0.25, piece: wreath([-6.9, 1.62, -7.03], 'pz') },
    // Inside the diner's glass, along the top, past the CLOSED sign's cord.
    { id: 'diner-window-string', rank: 0.1, piece: strung([-4.6, 2.84, 7.3], [2.3, 2.8, 7.3], 4, 0.2), indoors: true },
  ],
  pools: [
    // Never the post outside the laundromat (x = −8): from across the street it stands in front
    // of the neon sign, which has to stay clear (D60).
    { id: 'garland', count: 3, spots: ([[22, -1], [40, 1], [-28, -1], [-22, 1], [62, -1]] as const).map(([x, side]) => [lampPost(x, side)]) },
    {
      id: 'shop-string',
      count: 2,
      spots: [
        [strung([3.6, SHOP_STRING_Y, NORTH_FRONT], [8.4, SHOP_STRING_Y, NORTH_FRONT], 3, 0.16)],
        [strung([-27.4, SHOP_STRING_Y, NORTH_FRONT], [-22.6, SHOP_STRING_Y, NORTH_FRONT], 3, 0.16)],
        [strung([42, SHOP_STRING_Y, NORTH_FRONT], [47, SHOP_STRING_Y, NORTH_FRONT], 3, 0.16)],
        [strung([-19, SHOP_STRING_Y, SOUTH_FRONT], [-24, SHOP_STRING_Y, SOUTH_FRONT], 3, 0.16)],
        [strung([-46, SHOP_STRING_Y, SOUTH_FRONT], [-51, SHOP_STRING_Y, SOUTH_FRONT], 3, 0.16)],
      ],
    },
    {
      id: 'shop-wreath',
      count: 2,
      spots: [
        [wreath([11.6, 1.75, NORTH_FRONT + 0.02], 'pz')],
        [wreath([59, 1.75, NORTH_FRONT + 0.02], 'pz')],
        [wreath([-52, 1.75, NORTH_FRONT + 0.02], 'pz')],
        [wreath([53, 1.75, SOUTH_FRONT - 0.02], 'nz')],
      ],
    },
    // One of the two houses at downtown's east end.
    { id: 'house-wreath', count: 1, spots: [[wreath([24.5, 1.6, 10.94], 'nz')], [wreath([37.5, 1.6, 10.94], 'nz')]] },
  ],
};

/* ---------------------------------------------------------------- Route 9 */

const GAS_STATION: HolidayRules = {
  area: 'gas-station',
  bounds: boundsOf('gas-station'),
  seed: 6102,
  // Hung from the underside of the canopy's front edge, facing Route 9.
  placed: [{ id: 'canopy-string', rank: 0, piece: strung([-155.4, 4.76, 12.98], [-146.2, 4.76, 12.98], 5, 0.24) }],
  pools: [],
};

/** The edge of the roof over the west walk. The walk has no rail, so the string hangs there. */
const WALK_EDGE = WALK_WEST.x1 + OVERHANG + 0.03;

const MOTEL: HolidayRules = {
  area: 'motel',
  bounds: boundsOf('motel'),
  seed: 6103,
  placed: [
    { id: 'walkway-string', rank: 0, piece: strung([WALK_EDGE, EAVE_Y + 0.02, -13.5], [WALK_EDGE, EAVE_Y + 0.02, -20.6], 4, 0.2) },
    { id: 'office-wreath', rank: 0.1, piece: wreath([OFFICE.x1 + 0.04, MOTEL_FLOOR_Y + MOTEL_DOOR.height * 0.7, -6.8], 'px') },
  ],
  pools: [],
};

/* ---------------------------------------------------------------- apartments */

/** On the front edge of an entrance's canopy, 1.5 m out from the wall (apartments.ts). */
function canopyWreath(block: Block, panel: number): Wreath {
  const along = panelCentre(block, panel);
  const at = faceAt(block, 'front');
  const out = 1.52;
  const y = 2.62;
  switch (block.front) {
    case 'pz': return wreath([along, y, at + out], 'pz');
    case 'nz': return wreath([along, y, at - out], 'nz');
    case 'px': return wreath([at + out, y, along], 'px');
    case 'nx': return wreath([at - out, y, along], 'nx');
  }
}

/** A single window on a block's courtyard side. */
function flatWindow(id: Block['id'], panel: number, floor: number) {
  const block = BLOCKS.find((candidate) => candidate.id === id) as Block;
  const along = panelCentre(block, panel);
  const at = faceAt(block, 'front');
  const y = floor * FLOOR_HEIGHT + FLAT_WINDOW.centre;
  const middle: Point = block.front === 'pz' || block.front === 'nz' ? [along, y, at] : [at, y, along];
  return { at: middle, facing: block.front, width: FLAT_WINDOW.single, height: FLAT_WINDOW.height };
}

const APARTMENTS: HolidayRules = {
  area: 'apartments',
  bounds: boundsOf('apartments'),
  seed: 6104,
  // Over the playground, on its left as the playground shot sees it.
  placed: [
    { id: 'window-tree', rank: 0, piece: { kind: 'window-tree', ...flatWindow('north', 6, 1) } },
    { id: 'window-string', rank: 0.15, piece: { kind: 'window-string', ...flatWindow('north', 8, 2) } },
  ],
  pools: [
    { id: 'entrance-wreath', count: 3, spots: BLOCKS.flatMap((block) => block.entrances.map((panel) => [canopyWreath(block, panel)])) },
    {
      id: 'window-tree',
      count: 2,
      spots: [['north', 5, 3], ['north', 11, 1], ['east', 1, 1], ['south', 5, 1], ['west', 3, 2]].map(([id, panel, floor]) => [
        { kind: 'window-tree', ...flatWindow(id as Block['id'], panel as number, floor as number) } as const,
      ]),
    },
    {
      id: 'window-string',
      count: 2,
      spots: [['north', 3, 1], ['north', 9, 3], ['east', 3, 2], ['south', 8, 2]].map(([id, panel, floor]) => [
        { kind: 'window-string', ...flatWindow(id as Block['id'], panel as number, floor as number) } as const,
      ]),
    },
  ],
};

/* ---------------------------------------------------------------- suburbs */

const at = (h: House, lx: number, y: number, lz: number): Point => {
  const [x, z] = toWorld(h, lx, lz);
  return [x, y, z];
};

/** Along part of a one-storey house's front eave, from the end away from its garage. */
function eaveString(h: House): LightString {
  const { body } = spans(h);
  const y = FLOOR_Y + h.storeys * STOREY - 0.03;
  // The roof hangs 0.45 m past the front wall (suburbs-houses.ts).
  const out = 0.47;
  const [from, to] = h.garage === 1 ? [body.x0 - 0.1, body.x0 + h.width * 0.68] : [body.x1 + 0.1, body.x1 - h.width * 0.68];
  return strung(at(h, from, y, out), at(h, to, y, out), 4, 0.16);
}

/** Along the front of the hood over the door, and some way down one of its posts. */
function porchString(h: House): LightString {
  const { door } = spans(h);
  const hood = FLOOR_Y + 2.45;
  const side = h.garage ?? 1;
  const hook = (lx: number, y: number) => at(h, door + lx * side, y, 1.19);
  return { kind: 'string', droop: 0.14, hooks: [hook(-0.96, hood + 0.03), hook(0, hood + 0.03), hook(0.96, hood + 0.03), hook(0.98, FLOOR_Y + 1.1)] };
}

const doorWreath = (h: House): Wreath => wreath(at(h, spans(h).door, FLOOR_Y + 1.52, 0.05), h.facing);

/** A ground-floor window at the front, the one nearest the door. */
function frontWindow(h: House) {
  const { door } = spans(h);
  const [nearest = 0] = frontSlots(h)
    .filter((along) => Math.abs(along - door) >= DOOR_CLEARANCE)
    .sort((a, b) => Math.abs(a - door) - Math.abs(b - door));
  return { at: at(h, nearest, FLOOR_Y + HOUSE_WINDOW.centre, 0), facing: h.facing, width: HOUSE_WINDOW.width, height: HOUSE_WINDOW.height };
}

/** What a decorated house has: a string where its shape suits one, then a wreath on the door. */
const dressed = (id: string): readonly Decoration[] => {
  const h = house(id);
  return [h.storeys === 1 && h.roof === 'side' ? eaveString(h) : porchString(h), doorWreath(h)];
};

/** Dressed whatever the seed picks: the house the cul-de-sac shot sees, and one on Main St. */
const CIRCLE_HOUSE = house('e3');
const MAIN_ST_HOUSE = house('n2');

/** On the turning circle's sidewalk, past its streetlight's pool, lying along the kerb. */
const KERB_TREE = (() => {
  const angle = 0.72;
  const [cx, cz] = TURNING_CIRCLE.centre;
  const r = TURNING_CIRCLE.radius + 1.15;
  return { at: [cx + Math.cos(angle) * r, KERB_HEIGHT, cz + Math.sin(angle) * r] as const, turn: -(angle + Math.PI / 2) + 0.22 };
})();

const SUBURBS: HolidayRules = {
  area: 'suburbs',
  bounds: boundsOf('suburbs'),
  seed: 6105,
  placed: [
    { id: 'circle-house-eave', rank: 0, piece: eaveString(CIRCLE_HOUSE) },
    { id: 'kerb-tree', rank: 0, piece: { kind: 'kerb-tree', ...KERB_TREE } },
    { id: 'circle-house-wreath', rank: 0.15, piece: doorWreath(CIRCLE_HOUSE) },
    { id: 'main-st-porch', rank: 0.1, piece: porchString(MAIN_ST_HOUSE) },
    { id: 'main-st-window-tree', rank: 0.3, piece: { kind: 'window-tree', ...frontWindow(MAIN_ST_HOUSE) } },
  ],
  // With those two, six of the 21 houses: under DESIGN §18's one in three.
  pools: [{ id: 'house', count: 4, spots: ['n3', 'n5', 'n6', 's1', 's3', 's5', 's6', 'w1', 'w3', 'e1'].map(dressed) }],
};

/* ---------------------------------------------------------------- school and park */

const SCHOOL: HolidayRules = {
  area: 'school',
  bounds: boundsOf('school'),
  seed: 6106,
  placed: ROOM_WINDOWS.slice(0, 2).map((dx, i) => ({
    id: `classroom-snowflakes-${i}`,
    rank: 0.1 + i * 0.2,
    piece: {
      kind: 'snowflakes',
      at: [LIT_ROOM.x0 + dx, SCHOOL_WINDOW_Y[LIT_ROOM.floor], WING.z1 + 0.06],
      facing: 'pz',
      width: SCHOOL_WINDOW.width,
      height: SCHOOL_WINDOW.height,
      count: 4 - i,
    },
  })),
  pools: [],
};

const PARK: HolidayRules = {
  area: 'park',
  bounds: boundsOf('park'),
  seed: 6107,
  // On a post beside the gazebo's entrance, which faces west (park.ts).
  placed: [{ id: 'gazebo-wreath', rank: 0.3, piece: wreath([GAZEBO.x - 1.92, PARK_LAWN_Y + 2.05, GAZEBO.z + 0.765], 'nx', 0.5) }],
  pools: [],
};

export const CHRISTMAS: readonly HolidayRules[] = [DOWNTOWN, GAS_STATION, MOTEL, APARTMENTS, SUBURBS, SCHOOL, PARK, ...CHRISTMAS_ROOMS];
