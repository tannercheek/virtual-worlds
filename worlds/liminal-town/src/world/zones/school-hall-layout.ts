import type { Vector3 } from 'three';
import type { Rect } from '../layout';
import type { RoomBuilding } from '../room-fog';
import { BAY, DOORS, FLOOR_Y as WINDOW_CENTRES, LIT_ROOM, PAVED_Y, ROOM_WINDOWS, WINDOW, WING } from './school-layout';

/**
 * Where everything inside the school stands (step 7.9): plain data, so the tests can check it
 * without drawing. One corridor runs the length of the wing, with the lobby opening off it
 * behind the front doors and one classroom left open. Every other door is shut, and nothing is
 * behind it.
 */

/**
 * The building the rooms are in, its entrance included. They fade with it (D76), and more than
 * other rooms do: at the usual share, the doorway hung alone in White fog across the car park.
 */
export const SCHOOL_WING: RoomBuilding = { x0: WING.x0, x1: WING.x1, z0: WING.z0, z1: BAY.z1, mostFog: 0.7 };

/** A mat's thickness above the front walk, which runs on under the lobby: level, they'd flicker. */
export const FLOOR_Y = PAVED_Y + 0.02;
export const CEILING_Y = 2.95;

export const CORRIDOR: Rect = { x0: -13.75, x1: 31.7, z0: 53.8, z1: 57.2 };
/** Open to the corridor on its north side, the front doors on its south. */
export const LOBBY: Rect = { x0: 4.2, x1: 11.8, z0: 57.2, z1: 62.95 };
/** The open classroom, right below the one that's lit upstairs, its windows onto the flagpole. */
export const CLASSROOM: Rect = { x0: LIT_ROOM.x0 + 0.1, x1: 1.9, z0: 57.35, z1: 61.75 };

/** Doors are 1.0 × 2.1 m (DESIGN §6). */
export const DOOR = { width: 1.0, height: 2.1 } as const;
/** The way into the classroom: its edges along the corridor. Its door stands open. */
export const DOORWAY = { x0: -5.2, x1: -4.2, top: FLOOR_Y + DOOR.height } as const;
/** The shut doors' middles along the corridor's north and south walls. */
export const SHUT_DOORS = { north: [-12.7, -4.7, 3.3, 12.7, 19.3, 27.3], south: [-7.3, 15.2, 23.2] } as const;

/** Rows of lockers against each wall: whole lockers, 0.3 m each. */
export const LOCKER = { width: 0.3, depth: 0.32, bottom: 0.1, height: 1.8 } as const;
export const LOCKERS = {
  north: [[-11.9, -5.6], [-3.9, -2.7], [-2.4, 2.4], [13.6, 18.4], [20.2, 26.2], [28.1, 31.1]],
  south: [[-13.4, -8.3], [-3.8, 3.7], [16.2, 22.2], [24.1, 31.0]],
} as const;
/** The locker somebody left open, in the gap between two rows on the north wall. */
export const OPEN_LOCKER = { x0: -2.7, x1: -2.4 } as const;

/** Holes in the walls where the school's painted windows are outside: edges along the wall. */
const [sill, head] = [WINDOW_CENTRES[0] - WINDOW.height / 2, WINDOW_CENTRES[0] + WINDOW.height / 2];
export const SILL_Y = sill;
export const HEAD_Y = head;
export const CLASSROOM_WINDOWS = ROOM_WINDOWS.map((dx) => {
  const middle = LIT_ROOM.x0 + dx;
  return [middle - WINDOW.width / 2, middle + WINDOW.width / 2] as const;
});
/** At the corridor's west end, onto Elm St. */
export const END_WINDOW = [55.5 - WINDOW.width / 2, 55.5 + WINDOW.width / 2] as const;

/** Pupils' desks, facing the board on the west wall. Their chairs are up on them, all but one. */
export const DESKS = { xs: [-2.7, -1.5, -0.3, 0.9], zs: [58.35, 59.55, 60.75], width: 0.6, depth: 0.45, height: 0.72 } as const;
export const CHAIR_LEFT_DOWN = { row: 2, column: 2 } as const;

/**
 * Whether any of it can be seen from here: from inside the wing, give or take the camera's near
 * edge, or from south of the front doors, whose glass is the only way to see in. Anywhere else
 * the school's own walls hide it, so it isn't drawn and its lights take no slots (D49, D77).
 */
export function canSeeHall(eye: Pick<Vector3, 'x' | 'y' | 'z'>): boolean {
  const margin = 0.5;
  if (eye.z > BAY.z1) return true;
  const { x0, x1, z0 } = SCHOOL_WING;
  return eye.x > x0 - margin && eye.x < x1 + margin && eye.z > z0 - margin && eye.y > -margin && eye.y < WING.top + margin;
}

export { DOORS as FRONT_DOORS };
