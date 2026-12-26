import { KERB_HEIGHT, distanceToRect, type Rect } from './layout';
import { HOME_ROOM } from './zones/apartments-layout';
import { DINER, DINER_ROOM } from './zones/diner';
import { DOOR as STORE_DOOR, STORE, STORE_ROOM } from './zones/gas-store';
import { LAUNDROMAT, LAUNDROMAT_ROOM } from './zones/laundromat';
import { DOOR as MOTEL_DOOR, FLOOR_Y as MOTEL_FLOOR, ROOM_INSIDE, WEST_WING, doorAt, rooms } from './zones/motel-layout';
import { roomInside } from './zones/motel-room';
import { CLASSROOM, CORRIDOR, FLOOR_Y as SCHOOL_FLOOR, FRONT_DOORS, LOBBY, SCHOOL_WING } from './zones/school-hall-layout';

/**
 * The doors someone walking can go through (step 7.10, D78). They're all built shut, as the
 * shots were framed with them, and two are only painted on a solid wall. They swing open as
 * someone walks up to them (`door-swing.ts`), and are cut out of the town only while they do
 * (`doors.ts`). Plain data: a new walk-in room must be added here, with its door.
 */
export interface Doorway {
  readonly id: string;
  /** Its edges along the wall, and the wall's two faces. */
  readonly along: readonly [number, number];
  readonly through: readonly [number, number];
  /** The way you walk to go through it. */
  readonly axis: 'x' | 'z';
  /** The floor it opens onto. */
  readonly floor: number;
  readonly leaves: Leaves;
}

/** The part that swings: one leaf, or a pair that meet in the middle. */
export interface Leaves {
  /** Their outer edges along the wall, inside any frame, and their top. */
  readonly along: readonly [number, number];
  readonly top: number;
  readonly pair?: boolean;
  /**
   * The edge a single leaf hangs from, for someone coming from the low side of the wall and
   * from the high side. They differ where a handle is drawn on opposite edges of the two faces.
   */
  readonly hinge?: readonly [fromLow: 0 | 1, fromHigh: 0 | 1];
  /**
   * A glass leaf's frame: its two faces through the wall, and what it's made of. It lies inside
   * the fixed frame or the wall round the shut door, so it only shows once the leaf turns.
   */
  readonly faces?: readonly [number, number];
  readonly metal?: 'darkMetal' | 'interiorTrim';
  /** Or the two pictures of a door painted on a solid wall, which needs a hole behind it. */
  readonly painted?: readonly [number, number];
}

const room = rooms().find(({ number }) => number === ROOM_INSIDE);
if (!room) throw new Error('The motel has no room to go into.');
const motelDoor = doorAt(room);

export const DOORWAYS: readonly Doorway[] = [
  {
    id: 'diner', along: [3.5, 4.5], through: [DINER.z0, DINER_ROOM.z0], axis: 'z', floor: KERB_HEIGHT,
    // Hung on the side away from the window, so it never swings across the room.
    leaves: { along: [3.5, 4.5], top: 2.25, hinge: [1, 1], painted: [6.98, 7.32] },
  },
  {
    id: 'laundromat', along: [-7.4, -6.4], through: [LAUNDROMAT_ROOM.z1, LAUNDROMAT.z1], axis: 'z', floor: KERB_HEIGHT,
    leaves: { along: [-7.4, -6.4], top: 2.24, hinge: [1, 1], faces: [-7.14, -7.1], metal: 'interiorTrim' },
  },
  {
    id: 'gas-store', along: [STORE_DOOR.x0, STORE_DOOR.x1], through: [STORE.z0, STORE_ROOM.z0], axis: 'z', floor: KERB_HEIGHT,
    leaves: { along: [STORE_DOOR.x0 + 0.09, STORE_DOOR.x1 - 0.09], top: STORE_DOOR.y1 - 0.08, pair: true, faces: [30.09, 30.15], metal: 'darkMetal' },
  },
  {
    id: 'motel-room',
    along: [motelDoor - MOTEL_DOOR.width / 2, motelDoor + MOTEL_DOOR.width / 2],
    through: [WEST_WING.x1 - 0.2, WEST_WING.x1],
    axis: 'x',
    floor: MOTEL_FLOOR,
    leaves: {
      along: [motelDoor - MOTEL_DOOR.width / 2, motelDoor + MOTEL_DOOR.width / 2],
      top: MOTEL_FLOOR + MOTEL_DOOR.height,
      hinge: [0, 1],
      painted: [WEST_WING.x1 - 0.21, WEST_WING.x1 + 0.015],
    },
  },
  {
    id: 'school', along: [FRONT_DOORS.x0, FRONT_DOORS.x1], through: [LOBBY.z1, SCHOOL_WING.z1], axis: 'z', floor: SCHOOL_FLOOR,
    leaves: { along: [FRONT_DOORS.x0 + 0.05, FRONT_DOORS.x1 - 0.05], top: KERB_HEIGHT + FRONT_DOORS.top, pair: true, faces: [63.2, 63.25], metal: 'darkMetal' },
  },
];

/** The inside of a walk-in room, and its floor. Every other building is solid. */
export interface WalkInRoom {
  readonly id: string;
  readonly rect: Rect;
  readonly floor: number;
}

export const WALK_IN_ROOMS: readonly WalkInRoom[] = [
  { id: 'diner', rect: DINER_ROOM, floor: KERB_HEIGHT },
  { id: 'laundromat', rect: LAUNDROMAT_ROOM, floor: KERB_HEIGHT },
  { id: 'gas-store', rect: STORE_ROOM, floor: KERB_HEIGHT },
  { id: 'motel-room', rect: roomInside(room), floor: MOTEL_FLOOR },
  { id: 'school-corridor', rect: CORRIDOR, floor: SCHOOL_FLOOR },
  { id: 'school-lobby', rect: LOBBY, floor: SCHOOL_FLOOR },
  { id: 'school-classroom', rect: CLASSROOM, floor: SCHOOL_FLOOR },
  // Four floors up, with no stairs: only its shots lead there.
  { id: 'apartment', rect: HOME_ROOM, floor: HOME_ROOM.y0 },
];

/** Lower than any of their ceilings, higher than any shot's eye. */
const ROOM_HEIGHT = 2.6;

export function roomAt(x: number, y: number, z: number): WalkInRoom | undefined {
  return WALK_IN_ROOMS.find(({ rect, floor }) => distanceToRect(x, z, rect) === 0 && y >= floor && y <= floor + ROOM_HEIGHT);
}

/** Kept clear of at each side, so the camera never looks into the frame, nor a leaf standing open along it. */
const FRAME = 0.2;

/** How far the way through runs out past each face of the wall: `body` is the walker's half width. */
const reachOf = (body: number): number => body + 0.05;

/** The door whose way through this place is in, at about this height. */
export function doorwayAt(x: number, z: number, feet: number, body: number): Doorway | undefined {
  return DOORWAYS.find((door) => {
    const [across, on] = door.axis === 'z' ? [x, z] : [z, x];
    const reach = reachOf(body);
    return (
      across >= door.along[0] + FRAME &&
      across <= door.along[1] - FRAME &&
      on >= door.through[0] - reach &&
      on <= door.through[1] + reach &&
      Math.abs(feet - door.floor) < 0.5
    );
  });
}

/** The nearest place in the door's way through: slides along the frame instead of into it. */
export function keepInDoorway(door: Doorway, x: number, z: number): { x: number; z: number } {
  const keep = (value: number): number => Math.max(door.along[0] + FRAME, Math.min(door.along[1] - FRAME, value));
  return door.axis === 'z' ? { x: keep(x), z } : { x, z: keep(z) };
}
