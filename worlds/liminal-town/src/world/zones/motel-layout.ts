import type { Facing } from '../kit';

/**
 * Where everything in the motel is (step 4.3, SPEC §9): plain numbers the builders, the
 * clutter and the tests share. Metres; +x is east, −z is north.
 */

/** Room fronts face the lot: the west wing's look east, the north wing's south. */
export const WEST_WING = { x0: -228, x1: -220, z0: -37, z1: -13 } as const;
/** From the corner it shares with the west wing, east past the alcove. */
export const NORTH_WING = { x0: -228, x1: -193, z0: -45, z1: -37 } as const;
/** The ice and vending alcove, a recess in the north wing between rooms 12 and 13. */
export const ALCOVE = { x0: -204, x1: -201, z0: -39.5, z1: -37 } as const;
/** In line with the walk's edge, so room 1's window sees past it to the sign. */
export const OFFICE = { x0: -228, x1: -218, z0: -13, z1: -5, top: 3.5 } as const;
/** The covered walks in front of the doors, one kerb high. */
export const WALK_WEST = { x0: -220, x1: -218, z0: -35, z1: -13 } as const;
export const WALK_NORTH = { x0: -220, x1: -193, z0: -37, z1: -35 } as const;
export const OFFICE_WALK = { x0: -218, x1: -216.5, z0: -13, z1: -5 } as const;
/** The lot: west of the office's walk it stops at the walkway, and it meets Route 9. */
export const LOT = { x0: -218, x1: -181, z0: -35, z1: -4 } as const;
export const LOT_Y = 0.04;
export const FLOOR_Y = 0.15;
/** The walls stop under the roof slab, which runs on out over the walks. */
export const EAVE_Y = 2.8;
export const ROOF_Y = 3.05;
/** How far the walk roof reaches past the walk's edge. */
export const OVERHANG = 0.2;

export const DOOR = { width: 1.0, height: 2.1 } as const;
export const WINDOW = { width: 2.0, y0: 1.0, y1: 2.2 } as const;
/** From the line two rooms share: each pair's doors sit either side of one porch lamp. */
export const DOOR_OFFSET = 0.8;
export const WINDOW_OFFSET = 2.5;

/** The pole sign at the lot's front corner, its faces to the traffic both ways on Route 9. */
export const SIGN = { x: -205, z: -8, vacancy: [4.6, 5.45], box: [5.65, 6.75], width: 3.4 } as const;

/**
 * Room 1, by the office, is the one with an inside: from it the neon is near enough to see through
 * the fog. Rooms 4 and 9 have a lamp on behind their curtains.
 */
export const ROOM_INSIDE = 1;
export const LIT_ROOMS = [4, 9];
/** The porch lamp that has died, counted from the office, so the walks aren't evenly lit (DESIGN §5). */
export const DEAD_PORCHES = [4];

/**
 * Where each room is and which way it faces. `along` runs across its front, from the end
 * nearer the line it shares with its pair. Rooms 1–6 run north up the west wing from the
 * office; 7–12 run east along the north wing, either side of the alcove.
 */
export interface Room {
  number: number;
  facing: Facing;
  /** Its front wall's outer face: an x for the west wing, a z for the north wing. */
  front: number;
  /** The front's span, as [from, to] along the wall. */
  span: readonly [number, number];
  /** The pair line, and which way along the wall the room lies from it (+1 or −1). */
  pairLine: number;
  away: 1 | -1;
}

export function rooms(): Room[] {
  const list: Room[] = [];
  for (let i = 0; i < 6; i++) {
    const z1 = WEST_WING.z1 - i * 4;
    const odd = i % 2 === 0;
    list.push({
      number: i + 1,
      facing: 'px',
      front: WEST_WING.x1,
      span: [z1 - 4, z1],
      // Rooms 1 and 2 share the line at z −17: room 1 lies south of it, room 2 north.
      pairLine: odd ? z1 - 4 : z1,
      away: odd ? 1 : -1,
    });
  }
  const starts = [-220, -216, -212, -208, -201, -197];
  starts.forEach((x0, i) => {
    const odd = i % 2 === 0;
    list.push({
      number: i + 7,
      facing: 'pz',
      front: NORTH_WING.z1,
      span: [x0, x0 + 4],
      pairLine: odd ? x0 + 4 : x0,
      away: odd ? -1 : 1,
    });
  });
  return list;
}

/** Where along its front a room's door and window are centred. */
export function doorAt(room: Room): number {
  return room.pairLine + room.away * DOOR_OFFSET;
}
export function windowAt(room: Room): number {
  return room.pairLine + room.away * WINDOW_OFFSET;
}
