import { Group, type Material } from 'three';
import { aimAt } from '../../engine/camera';
import { psxMaterial } from '../../engine/psx-material';
import { box, boxBetween as between, ground, shell } from '../kit';
import { glowing } from '../materials';
import { PROPS, type PropId } from '../props';
import { labelTexture, type LabelStyle } from '../textures/labels';
import { constant } from './downtown';
import type { ZoneContext } from './zone';

/**
 * Prop gallery (step 2.4): every prop in the library, in bays by kind, under steady neutral
 * fluorescent light, so the owner can look each one over in any mood. It's far south of the
 * town, where the fog hides it, and well east of the Model check: rooms take a thinner fog,
 * so the two areas' open-fronted rooms must never be in each other's shots. Each bay has a
 * built-in shot.
 */

/** The front edge of every bay, and the middle of the row of bays. */
export const PROP_GALLERY_ORIGIN = { x: 470, z: 700 } as const;
const Z = PROP_GALLERY_ORIGIN.z;

export type BayKind = 'outdoor' | 'wall' | 'room';

export interface Bay {
  id: string;
  name: string;
  kind: BayKind;
  /** What it stands on, outdoors. */
  floor?: 'asphalt' | 'grass' | 'concrete';
  /** Front row first. Each row is laid out west to east. */
  rows: readonly (readonly PropId[])[];
}

export const BAYS: readonly Bay[] = [
  {
    id: 'street',
    name: 'Street',
    kind: 'outdoor',
    floor: 'asphalt',
    rows: [
      ['manhole', 'storm-drain', 'hydrant', 'cone', 'parking-meter'],
      ['litter-bin', 'newspaper-box', 'mailbox', 'wheelie-bin', 'shopping-cart'],
      ['bench', 'barrier', 'utility-box', 'payphone'],
    ],
  },
  { id: 'street-big', name: 'Street, bigger', kind: 'outdoor', floor: 'asphalt', rows: [['phone-booth', 'dumpster', 'bus-shelter']] },
  {
    id: 'signs',
    name: 'Signs and lamps',
    kind: 'outdoor',
    floor: 'asphalt',
    rows: [['street-sign', 'stop-sign', 'no-parking-sign', 'globe-lamp', 'cobra-lamp', 'flagpole']],
  },
  {
    id: 'walls',
    name: 'On the walls',
    kind: 'wall',
    floor: 'concrete',
    rows: [['porch-light', 'ac-unit', 'vent', 'satellite-dish', 'downpipe', 'fire-escape']],
  },
  {
    id: 'yard',
    name: 'Yards',
    kind: 'outdoor',
    floor: 'grass',
    rows: [
      ['mailbox-post', 'hedge', 'basketball-hoop'],
      ['picket-fence', 'wood-fence', 'chain-link-fence'],
    ],
  },
  { id: 'playground', name: 'Playground', kind: 'outdoor', floor: 'grass', rows: [['picnic-table', 'climbing-frame', 'slide', 'swings']] },
  { id: 'park', name: 'Park and field', kind: 'outdoor', floor: 'grass', rows: [['gazebo', 'bleachers'], ['goalposts']] },
  {
    id: 'gas',
    name: 'Gas station',
    kind: 'outdoor',
    floor: 'concrete',
    rows: [['gas-pump', 'ice-machine', 'vending-machine'], ['gas-canopy']],
  },
  {
    id: 'room',
    name: 'Room',
    kind: 'room',
    rows: [
      ['dresser', 'desk', 'chair'],
      ['bed', 'nightstand', 'picture-frame', 'curtains', 'radiator'],
    ],
  },
  {
    id: 'desk',
    name: 'On the desk',
    kind: 'room',
    rows: [['crt-tv', 'crt-monitor', 'keyboard', 'pc-tower', 'mug', 'books', 'table-lamp']],
  },
  { id: 'nature', name: 'Rocks and trees', kind: 'outdoor', floor: 'grass', rows: [['rock', 'log', 'stump', 'bush'], ['pine']] },
  { id: 'cars', name: 'Parked cars', kind: 'outdoor', floor: 'asphalt', rows: [['sedan', 'suv', 'van', 'pickup']] },
  { id: 'landmark', name: 'Water tower', kind: 'outdoor', floor: 'grass', rows: [['water-tower']] },
];

/** Space between props in a row, between rows, and between bays. */
const GAP = { prop: 1.2, table: 0.45, row: 1.8, bay: 16 } as const;
/** The room's display table, and its walls. */
const TABLE = { height: 0.75, depth: 0.7 } as const;
const ROOM = { height: 2.7, margin: 1 } as const;
/** How high the wall behind each fixture goes: the fire escape's building is three storeys. */
/** The water tower's view: eye and aim heights and distance from its middle, in metres, and the lens. */
const LANDMARK = { eye: 15, aim: 14, distance: 20, fov: 80, lights: 20 } as const;
const WALL_HEIGHT = { 'fire-escape': 9.6, default: 6.5 } as const;

/** Where one prop stands in the gallery. */
export interface Spot {
  id: PropId;
  bay: string;
  x: number;
  y: number;
  z: number;
  /** The front edge of its row, where its name board goes. */
  rowFront: number;
}

/** A bay's ground, from west to east and north (back) to south (front), and its tallest prop. */
export interface BayBounds {
  bay: Bay;
  x0: number;
  x1: number;
  back: number;
  front: number;
  tallest: number;
  /** The display table's middle, front to back, in a room that has one. */
  tableZ?: number;
}

const rests = (id: PropId, rest: 'table' | 'wall') => {
  const spec = PROPS[id];
  return 'rest' in spec && spec.rest === rest;
};
/** A row of things that all stand on the room's display table. */
const isTableRow = (row: readonly PropId[]) => row.every((id) => rests(id, 'table'));
const rowGap = (row: readonly PropId[]) => (isTableRow(row) ? GAP.table : GAP.prop);
const rowWidth = (row: readonly PropId[]) =>
  row.reduce((sum, id) => sum + PROPS[id].size.width, 0) + rowGap(row) * (row.length - 1);
const bayWidth = (bay: Bay) => Math.max(...bay.rows.map(rowWidth));

/** Every bay laid out side by side, west to east, centred on the origin. */
export function galleryLayout(): { bays: BayBounds[]; spots: Spot[] } {
  const widths = BAYS.map(bayWidth);
  const total = widths.reduce((sum, width) => sum + width, 0) + GAP.bay * (BAYS.length - 1);
  let west = PROP_GALLERY_ORIGIN.x - total / 2;
  const bays: BayBounds[] = [];
  const spots: Spot[] = [];
  BAYS.forEach((bay, b) => {
    const width = widths[b] ?? 0;
    const middle = west + width / 2;
    let front = Z - (bay.kind === 'room' ? ROOM.margin : 0);
    let tallest = 0;
    let tableZ: number | undefined;
    bay.rows.forEach((row, r) => {
      const onTable = isTableRow(row);
      const depth = onTable ? TABLE.depth : Math.max(...row.map((id) => PROPS[id].size.length));
      if (onTable) tableZ = front - depth / 2;
      // A room's last row stands against its back wall, as a wall bay's only row does.
      const lastInRoom = bay.kind === 'room' && r === bay.rows.length - 1;
      let x = middle - rowWidth(row) / 2;
      for (const id of row) {
        const spec = PROPS[id];
        const { width, length, height } = spec.size;
        const onWall = rests(id, 'wall');
        const againstBack = onWall || bay.kind === 'wall' || (lastInRoom && !onTable);
        const z = againstBack ? front - depth + length / 2 : front - depth / 2;
        const y = onTable ? TABLE.height : onWall ? ('mount' in spec ? spec.mount : 0) : 0;
        spots.push({ id, bay: bay.id, x: x + width / 2, y, z, rowFront: front });
        tallest = Math.max(tallest, y + height);
        x += width + rowGap(row);
      }
      front -= depth + GAP.row;
    });
    const back = front + GAP.row;
    bays.push({ bay, x0: west, x1: west + width, back, front: Z, tallest, ...(tableZ === undefined ? {} : { tableZ }) });
    west += width + GAP.bay;
  });
  return { bays, spots };
}

type Vec3 = [number, number, number];
// Adding 0 turns −0 into 0, which is what the shots file stores.
const round = (value: number, places: number) => Number(value.toFixed(places)) + 0;

/** The built-in shot of a bay: square on, from far enough back to fit it all in. */
export function bayView({ bay, x0, x1, back, front, tallest }: BayBounds) {
  if (bay.id === 'landmark') {
    // From about rooftop height and close by: from the ground and far enough back to fit it
    // all in, the night fog swallows the whole 27 m of it.
    const centre = (front + back) / 2;
    const p: Vec3 = [round((x0 + x1) / 2, 2), LANDMARK.eye, round(centre + LANDMARK.distance, 2)];
    const { yaw, pitch } = aimAt(p, [p[0], LANDMARK.aim, centre]);
    return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov: LANDMARK.fov };
  }
  const fov = bay.kind === 'room' ? 55 : 50;
  const half = Math.tan(((fov / 2) * Math.PI) / 180);
  const width = x1 - x0 + 1.5;
  // Tall poles can run out of the top.
  const height = Math.min(tallest, 12);
  const distance = Math.max(width / (2 * half * (16 / 9)), (height * 1.1) / (2 * half)) + 1;
  // Seated in a room. Over bays of several rows, high enough to see the back ones.
  const rows = bay.rows.length;
  const eye = bay.kind === 'room' ? 1.3 : Math.min(Math.max(rows > 1 ? 2.4 : 1.6, height * 0.35), 3.2);
  const middle = (x0 + x1) / 2;
  const p: Vec3 = [round(middle, 2), round(eye, 2), round(front + distance, 2)];
  const target: Vec3 = [middle, bay.kind === 'room' ? 0.7 : height * (rows > 1 ? 0.3 : 0.42), (front + back) / 2];
  const { yaw, pitch } = aimAt(p, target);
  return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov };
}

const NAME: LabelStyle = { width: 128, height: 16, paint: '#c8c4b8', ink: '#2a2826', size: 12 };
const FLUORESCENT = constant(216 / 255, 240 / 255, 224 / 255);

export function buildPropGallery(ctx: ZoneContext): void {
  const { add, materials: m } = ctx;
  const { bays, spots } = galleryLayout();
  for (const bounds of bays) {
    if (bounds.bay.kind === 'room') {
      room(ctx, bounds);
      add(ground(bounds.x0 - 3, bounds.x1 + 3, bounds.front, bounds.front + 4, 0, m.concrete, 1.5));
    } else {
      const floor = m[bounds.bay.floor ?? 'asphalt'];
      add(ground(bounds.x0 - 3, bounds.x1 + 3, bounds.back - 3, bounds.front + 4, 0, floor, 1.5));
      const camera = bayView(bounds).p[2];
      gantry(ctx, bounds, camera - 3, 6.5, 18);
      // The water tower's tank is far above the usual tubes: a second, higher row, behind the camera.
      if (bounds.bay.id === 'landmark') gantry(ctx, bounds, camera + 2, LANDMARK.lights, 26);
    }
  }
  for (const spot of spots) {
    const spec = PROPS[spot.id];
    if (BAYS.find((bay) => bay.id === spot.bay)?.kind === 'wall') wallBehind(ctx, spot);
    add(ctx.props.place(spot.id, { x: spot.x, y: spot.y, z: spot.z, seed: 7 }));
    const boardWidth = Math.min(1.6, Math.max(0.7, spec.size.width + 0.3));
    add(nameBoard(spot.x, spot.rowFront + 0.5, spec.name, boardWidth, m.wood));
  }
}

/**
 * A bar of fluorescent tubes across a bay on two posts, just in front of its shot's camera and
 * above it, so it lights the props from the front without showing in the picture.
 */
function gantry(ctx: ZoneContext, bounds: BayBounds, z: number, top: number, range: number): void {
  const { add, materials: m } = ctx;
  const { x0, x1 } = bounds;
  const [west, east] = [x0 - 1.5, x1 + 1.5];
  for (const x of [west, east]) add(box(x, 0, z, 0.14, top + 0.1, 0.14, m.darkMetal));
  add(between(west, east, top, top + 0.12, z - 0.06, z + 0.06, m.darkMetal));
  const count = Math.max(2, Math.ceil((x1 - x0) / 5) + 1);
  for (let i = 0; i < count; i++) {
    const x = x0 + ((x1 - x0) * i) / (count - 1);
    const tube = glowing.lampHead();
    add(box(x, top - 0.12, z, 1.2, 0.12, 0.3, tube));
    const light = ctx.lights.add({ kind: 'tube', pos: [x, top - 0.4, z], range, color: FLUORESCENT, intensity: () => 1.1 });
    ctx.lights.link(tube, light, { scale: 0.8 });
  }
}

/** A length of brick wall behind a wall fixture, as tall as its building would be. */
function wallBehind(ctx: ZoneContext, spot: Spot): void {
  const { width, length } = PROPS[spot.id].size;
  const height = spot.id === 'fire-escape' ? WALL_HEIGHT['fire-escape'] : WALL_HEIGHT.default;
  const face = spot.z - length / 2;
  const roof = ctx.materials.gravel;
  const brick = ctx.materials.redBrick;
  const [west, east] = [spot.x - width / 2 - GAP.prop / 2, spot.x + width / 2 + GAP.prop / 2];
  ctx.add(between(west, east, 0, height, face - 0.6, face, [brick, brick, roof, brick, brick, brick]));
}

/**
 * An open-fronted room for the room things, like the Model check's: floor, ceiling, walls, a
 * skin outside them, and a display table if any of its things stand on one. One fluorescent
 * tube lights it: rooms take only four lights at once, and on the desk the lamp and the two
 * screens are the other three.
 */
function room(ctx: ZoneContext, { x0, x1, back, tableZ }: BayBounds): void {
  const { add } = ctx;
  const wall = psxMaterial({ map: ctx.textures.concrete, tile: 2, color: '#8a8478', interior: true });
  const floor = psxMaterial({ map: ctx.textures.concrete, tile: 1.5, color: '#6a645a', interior: true });
  const [west, east] = [x0 - ROOM.margin, x1 + ROOM.margin];
  const [north, south] = [back, Z];
  const midX = (west + east) / 2;
  const midZ = (north + south) / 2;
  add(between(west - 0.2, east + 0.2, -0.12, 0, north, south, floor, { seg: 1 }));
  add(between(west - 0.2, east + 0.2, ROOM.height, ROOM.height + 0.12, north, south, wall, { seg: 1 }));
  add(between(west - 0.2, east + 0.2, 0, ROOM.height, north - 0.2, north, wall, { seg: 1 }));
  for (const x of [west - 0.2, east]) add(between(x, x + 0.2, 0, ROOM.height, north, south, wall, { seg: 1 }));
  add(shell(west - 0.2, east + 0.2, north - 0.2, south, ROOM.height + 0.12, ctx.materials.trim));

  if (tableZ !== undefined) {
    const tableWidth = x1 - x0 + 0.6;
    add(box(midX, TABLE.height - 0.04, tableZ, tableWidth, 0.04, TABLE.depth, ctx.materials.formica));
    for (const x of [midX - tableWidth / 2 + 0.1, midX + tableWidth / 2 - 0.1]) {
      add(box(x, 0, tableZ, 0.05, TABLE.height - 0.04, TABLE.depth - 0.1, ctx.materials.interiorTrim));
    }
  }

  const tube = glowing.ceilingTube();
  add(box(midX, ROOM.height - 0.06, midZ, 1.6, 0.06, 0.25, tube));
  const light = ctx.lights.add({
    kind: 'tube',
    interior: true,
    pos: [midX, ROOM.height - 0.3, midZ + 0.5],
    range: 10,
    color: FLUORESCENT,
    intensity: () => 1.3,
  });
  ctx.lights.link(tube, light, { scale: 0.9 });
}

/** A low board with a prop's name, so each can be found and named. */
function nameBoard(x: number, z: number, text: string, width: number, wood: Material): Group {
  const name = psxMaterial({ map: labelTexture(text.toUpperCase(), NAME), tile: [width, 0.16], emissive: '#5a5a5a' });
  const sign = new Group();
  sign.add(box(0, 0, -0.04, 0.05, 0.22, 0.05, wood));
  // Faces in three.js order: +x, −x, top, bottom, +z (the front), −z.
  sign.add(box(0, 0.22, 0, width, 0.16, 0.03, [wood, wood, wood, wood, name, wood]));
  sign.position.set(x, 0, z);
  return sign;
}
