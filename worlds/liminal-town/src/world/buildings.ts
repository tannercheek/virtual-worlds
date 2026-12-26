import type { Facing } from './kit';
import { distanceToRect, type Rect, type Vec2 } from './layout';
import {
  BLOCKS,
  GARAGES as APARTMENT_GARAGES,
  faceAt,
  panelCentre,
} from './zones/apartments-layout';
import { BANK, CAR_PARK, HALL } from './zones/downtown-landmarks';
import { STORE } from './zones/gas-store';
import { NORTH_WING, OFFICE, WEST_WING, doorAt, rooms } from './zones/motel-layout';
import { BAY, DOORS, GYM, GYM_DOORS, WING } from './zones/school-layout';
import { GARAGE, HOUSES, spans, toWorld, worldRect } from './zones/suburbs-layout';

/**
 * Every building's outline and its doors (step 7.4), so a click on a roof in the town map can
 * land outside the door instead of inside the walls. Plain data. A browser test walks a grid
 * over the whole town, so a building missing from here is found.
 */
export interface Building {
  readonly id: string;
  readonly rect: Rect;
  /** Where its doors are, at the foot of the wall, and the way they face. */
  readonly doors: readonly Door[];
}

export interface Door {
  readonly at: Vec2;
  readonly facing: Facing;
}

/** Downtown's plain boxes: [west, east, north, south], the way the front faces, the door's x. */
type Box = readonly [id: string, x0: number, x1: number, z0: number, z1: number, front: 'pz' | 'nz', doorX?: number];

/** As built in `downtown.ts` and `downtown-blocks.ts`. */
const DOWNTOWN: readonly Box[] = [
  // Main St's north side, west to east.
  ['corner-shop-west', -89.5, -80, -19, -7, 'pz'],
  ['stucco-shop-west', -80, -62, -19, -7, 'pz'],
  ['brick-shop-west', -60, -44, -21, -7, 'pz'],
  ['brick-shop-elm', -29, -18, -19, -7, 'pz'],
  ['laundromat', -18, -6, -19, -7, 'pz', -6.9],
  ['alley-end', -6, 2, -34, -22, 'pz'],
  ['brown-brick-shop', 2, 16, -21, -7, 'pz'],
  ['behind-the-vacant-lot', 16, 26, -40, -26, 'pz'],
  ['warehouse', 26, 40, -23, -7, 'pz', 29],
  ['stucco-shop-east', 40, 52, -19, -7, 'pz'],
  ['brick-shop-east', 52, 66, -21, -7, 'pz'],
  ['green-shop-east', 70, 84, -19, -7, 'pz'],
  ['corner-shop-east', 84, 89.5, -18, -7, 'pz'],
  // Main St's south side.
  ['south-corner-west', -89.5, -78, 7, 19, 'nz'],
  ['south-brown-brick', -78, -62, 7, 19, 'nz'],
  ['south-stucco', -60, -44, 7, 19, 'nz'],
  ['south-brick-elm', -29, -17, 7, 19, 'nz'],
  ['south-shutters', -17, -6, 7, 19, 'nz'],
  ['diner', -6, 6, 7, 17, 'nz', 4],
  ['blue-house', 20, 29, 11, 19, 'nz'],
  ['beige-house', 33, 42, 11, 19, 'nz'],
  ['south-green', 46, 60, 7, 19, 'nz'],
  ['bank', BANK.x0, BANK.x1, BANK.front, BANK.back, 'nz'],
  ['south-corner-east', 80.5, 89.5, 7, 18, 'nz'],
  // Behind them, facing the back alleys.
  ['lock-ups', -86, -58, -37, -26, 'pz'],
  ['back-building', -29, -17, -38, -24.5, 'pz', -23],
  ['back-store', -15.5, -6.5, -36, -24.5, 'pz'],
  ['workshop', 2.5, 14.5, -37.3, -26.3, 'pz'],
  ['brick-block', 28, 44, -38.8, -26.3, 'pz', 36],
  ['tin-shed', 46, 60, -36, -26.3, 'pz', 48.5],
  ['south-back-store', -10, 4, 25, 35.5, 'nz'],
];

function fromBox([id, x0, x1, z0, z1, front, doorX = (x0 + x1) / 2]: Box): Building {
  return {
    id,
    rect: { x0, x1, z0, z1 },
    doors: [{ at: [doorX, front === 'pz' ? z1 : z0], facing: front }],
  };
}

/** The hall and its tower share one door, at the tower's foot on Elm St's side (`buildHall`). */
const HALL_DOOR: Door = { at: [-29, 30.5], facing: 'nx' };

function motel(): Building[] {
  const doors = (facing: Facing): Door[] =>
    rooms()
      .filter((room) => room.facing === facing)
      .map((room) => ({ at: facing === 'px' ? [room.front, doorAt(room)] : [doorAt(room), room.front], facing }));
  return [
    { id: 'motel-office', rect: OFFICE, doors: [{ at: [OFFICE.x1, -6.8], facing: 'px' }] },
    { id: 'motel-west-wing', rect: WEST_WING, doors: doors('px') },
    { id: 'motel-north-wing', rect: NORTH_WING, doors: doors('pz') },
  ];
}

function apartments(): Building[] {
  const blocks = BLOCKS.map((block): Building => {
    const front = faceAt(block, 'front');
    const alongX = block.front === 'pz' || block.front === 'nz';
    return {
      id: `apartments-${block.id}`,
      rect: block,
      doors: block.entrances.map((panel) => {
        const along = panelCentre(block, panel);
        return { at: alongX ? [along, front] : [front, along], facing: block.front };
      }),
    };
  });
  const { x0, x1, z1, width } = APARTMENT_GARAGES;
  const doors = Array.from({ length: Math.round((x1 - x0) / width) }, (_, i): Door => ({
    at: [x0 + (i + 0.5) * width, z1],
    facing: 'pz',
  }));
  return [...blocks, { id: 'apartments-garages', rect: APARTMENT_GARAGES, doors }];
}

function suburbs(): Building[] {
  return HOUSES.flatMap((h) => {
    const { body, garage, door } = spans(h);
    const doors: Door[] = [{ at: toWorld(h, door, 0), facing: h.facing }];
    const home: Building = { id: `house-${h.id}`, rect: worldRect(h, body.x0, body.x1, -h.depth, 0), doors };
    if (!garage) return [home];
    // A garage's way in, for the map, is the house's front door beside it.
    return [home, { id: `garage-${h.id}`, rect: worldRect(h, garage.x0, garage.x1, -GARAGE.depth, 0), doors }];
  });
}

const middle = ({ x0, x1 }: { x0: number; x1: number }): number => (x0 + x1) / 2;

export const BUILDINGS: readonly Building[] = [
  ...DOWNTOWN.map(fromBox),
  { id: 'hall', rect: HALL, doors: [HALL_DOOR] },
  { id: 'hall-tower', rect: { x0: -29, x1: -26, z0: 29, z1: 32 }, doors: [HALL_DOOR] },
  // Only its blank back shows, along the car park, so that's where a click on it lands.
  {
    id: 'car-park-building',
    rect: { x0: CAR_PARK.x0 - 6, x1: CAR_PARK.x0, z0: CAR_PARK.z0, z1: CAR_PARK.z1 + 0.5 },
    doors: [{ at: [CAR_PARK.x0, 26], facing: 'px' }],
  },
  { id: 'gas-store', rect: STORE, doors: [{ at: [-153.9, STORE.z0], facing: 'nz' }] },
  ...motel(),
  ...apartments(),
  ...suburbs(),
  { id: 'school', rect: WING, doors: [{ at: [middle(DOORS), BAY.z1], facing: 'pz' }] },
  { id: 'school-entrance', rect: BAY, doors: [{ at: [middle(DOORS), BAY.z1], facing: 'pz' }] },
  { id: 'school-gym', rect: GYM, doors: [{ at: [middle(GYM_DOORS), GYM.z1], facing: 'pz' }] },
];

export function buildingAt(x: number, z: number): Building | undefined {
  return BUILDINGS.find(({ rect }) => distanceToRect(x, z, rect) === 0);
}

/** The building's door nearest to a point: at the motel, the room that was clicked. */
export function nearestDoor(building: Building, x: number, z: number): Door {
  const [first, ...rest] = building.doors;
  if (!first) throw new Error(`${building.id} has no door.`);
  const away = ({ at }: Door): number => Math.hypot(at[0] - x, at[1] - z);
  return rest.reduce((nearest, door) => (away(door) < away(nearest) ? door : nearest), first);
}
