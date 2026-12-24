import { GROUND_Y, KERB_HEIGHT, ZONES, type Rect } from '../layout';
import type { ParkTree } from './park-layout';

/**
 * Where everything at the school stands (step 4.7, DESIGN §14, SPEC §9): plain data, so the
 * tests can check it without drawing. The school fronts Elm St (x = −36) south of downtown.
 * North to south: the two-storey brick school with its gym at the east end, the front walk and
 * the flagpole, the parking lot (entered from Elm), then the fenced field with its bleachers.
 * The bus shelter stands on Elm's sidewalk, which the plot takes in (D52).
 */

export const SCHOOL_BOUNDS = ZONES.find((zone) => zone.id === 'school')?.bounds as Rect;

/** The lawn, a little above the bare ground, as the suburbs' is. */
export const LAWN_Y = GROUND_Y + 0.02;
/** The lot, the front walk and the paths, flush with Elm's sidewalk. */
export const PAVED_Y = KERB_HEIGHT;
/** Where the sidewalk ends and the school's own ground starts. */
export const SIDEWALK_BACK = -29;

/** Two storeys of red brick, 3.2 m floor to floor (DESIGN §6), under a flat roof. */
export const WING = { x0: -14, x1: 32, z0: 49, z1: 62, top: 7.0 } as const;
/** The entrance, stepped out from the middle of the front and a storey's parapet higher. */
export const BAY = { x0: 4, x1: 12, z0: 62, z1: 63.2, top: 8.0 } as const;
export const DOORS = { x0: 6.3, x1: 9.7, top: 2.4 } as const;
export const CANOPY = { x0: 3.5, x1: 12.5, z1: 66.2, y: 3.0 } as const;
/** The gym: brown brick, taller, with high windows, at the east end. */
export const GYM = { x0: 32, x1: 48, z0: 47, z1: 74, top: 8.6 } as const;
export const GYM_DOORS = { x0: 36.4, x1: 39.6, top: 2.4 } as const;
/** The boiler's brick stack, behind the wing's east end. */
export const CHIMNEY = { x: 28.5, z: 50.6, size: 1.4, top: 10.6 } as const;

/** Classrooms along each long face: 8 m each, three windows apiece. */
export const SOUTH_ROOMS = [-14, -6, 14, 22] as const;
export const NORTH_ROOMS = [-14, -6, 2, 10, 18] as const;
export const ROOM_WIDTH = 8;
/** Window offsets in a classroom, and their size. */
export const ROOM_WINDOWS = [1.6, 4.0, 6.4] as const;
export const WINDOW = { width: 1.8, height: 1.7 } as const;
/** Window centres per floor (DESIGN §6: 1.9 m above the floor). */
export const FLOOR_Y = [1.9, 5.1] as const;
/** The one classroom with its light left on (DESIGN §14): upstairs, behind the flagpole. */
export const LIT_ROOM = { x0: -6, floor: 1 } as const;

/** The front walk along the wing, from Elm's sidewalk, and the plaza from the doors to the lot. */
export const WALK = { x0: SIDEWALK_BACK, x1: 32, z0: 62, z1: 64.6 } as const;
/** A step of concrete from the walk to the door in the wing's west end. */
export const WEST_STEP = { x0: -15.5, x1: -14, z0: 60.2, z1: 62 } as const;
export const PLAZA = { x0: 2, x1: 14, z0: 64.6, z1: 68 } as const;

/** The parking lot and its way in from Elm St. */
export const LOT = { x0: -26, x1: 26, z0: 68, z1: 88 } as const;
export const LOT_ENTRY = { x0: SIDEWALK_BACK, x1: -26, z0: 75, z1: 82 } as const;
/** Bays 2.5 × 5 m (DESIGN §6): a row along each side of the lot, facing across the aisle. */
export const BAY_LINES = {
  xs: Array.from({ length: 20 }, (_, i) => -24 + i * 2.5),
  north: [68.3, 73.3],
  south: [82.7, 87.7],
} as const;
/** The lot's one car, alone at the far end of the south row. */
export const CAR = { x: 19.75, z: 85.2, turn: 0.04 } as const;

/**
 * Mercury lamps for the lot (DESIGN §4.2), one on each side, their pools apart: the first
 * stands by the flagpole, the hero light of the lot's shot.
 */
export const LOT_LAMPS = [
  { x: -6, z: 67.3, reach: 1 },
  { x: 12, z: 88.6, reach: -1 },
] as const;
export const LOT_LAMP = { height: 6.8, arm: 1.6 } as const;

export const FLAGPOLE = { x: -2, z: 66.1 } as const;
/** Hoop racks on the walk, east of the doors. */
export const BIKE_RACKS = { x0: 16, count: 6, pitch: 0.9, z: 63.6 } as const;

/** The path from the walk down the side of the lot to the field gate. */
export const FIELD_PATH = { x0: 27.5, x1: 30.5, z0: WALK.z1, z1: 94.5 } as const;

/** The field and its chain-link fence (DESIGN §14), with a gate where the path meets it. */
export const FENCE = { x0: -24, x1: 46, z0: 94.5, z1: 128, height: 2.4, gate: [27.5, 30.5] } as const;
/** The pitch's lines: touchlines, goal lines, halfway, and a box at each end. */
export const PITCH = { x0: -16, x1: 40, z0: 99.5, z1: 125, box: { depth: 6, width: 13 }, circle: 5 } as const;
export const PITCH_MIDDLE = { x: (PITCH.x0 + PITCH.x1) / 2, z: (PITCH.z0 + PITCH.z1) / 2 } as const;
/** Three runs of bleachers along the north touchline, facing the pitch. */
export const BLEACHERS = [5.9, 12, 18.1].map((x) => ({ x, z: 97 }));
/** The scoreboard behind the east goal, facing up the pitch. Blank. */
export const SCOREBOARD = { x: 44, z: PITCH_MIDDLE.z, width: 4.8, bottom: 2.8, height: 2.2 } as const;
/** The field's only light: a lamp behind the bleachers, its arm reaching out over them. */
export const FIELD_LAMP = { x: 9, z: 94.95, reach: 1 } as const;

/** The bus shelter on Elm's sidewalk, its open front to the road, and the lamps along Elm. */
export const SHELTER = { x: -30.6, z: 104, turn: -Math.PI / 2 } as const;
export const ELM_LAMPS = [{ z: 70 }, { z: 109 }] as const;
/** The cobra lamp's middle, so its pole stands on the sidewalk and its head over the kerb. */
export const ELM_LAMP_X = -30.9;
/** A low brick wall with the school's name, at the way in. */
export const NAME_WALL = { x: -27.6, z: 72.2, width: 3.2, height: 1.1 } as const;

/** Street trees on the verge and along the lot's south edge, between it and the field. */
export const TREES: readonly ParkTree[] = [
  { x: -27.4, z: 52, size: 1.05, turn: 0.2 },
  { x: -27.4, z: 60, size: 0.9, turn: 0.7 },
  { x: -27.4, z: 92, size: 1.0, turn: 0.4 },
  { x: -18, z: 91.2, size: 0.95, turn: 0.9 },
  { x: -4, z: 91.2, size: 1.1, turn: 0.1 },
  { x: 10, z: 91.2, size: 0.9, turn: 0.55 },
  { x: 22, z: 91.2, size: 1.0, turn: 0.3 },
  { x: -20, z: 65.2, size: 0.85, turn: 0.65 },
];

/** Every built thing's footprint, for the tests: nothing may stand in another, or in the lot. */
export const FOOTPRINTS: Readonly<Record<string, Rect>> = {
  wing: WING,
  bay: BAY,
  gym: GYM,
  lot: LOT,
  field: FENCE,
};
