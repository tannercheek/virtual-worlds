import type { Facing } from '../kit';
import type { Rect } from '../layout';

/**
 * Where everything in the apartment blocks is (step 4.4, SPEC §9): plain numbers the builders,
 * the clutter and the tests share. Metres; +x is east, −z is north.
 *
 * Four 5-storey slab blocks stand round a courtyard about 33 × 22 m: two long ones north and
 * south, two short ones west and east, with a passage at each corner. The courtyard is kept
 * small on purpose: in Cold snow's fog a block 22 m away is still a shape, and at 35 m it's gone.
 */

/** DESIGN §6: apartments are 2.8 m floor to floor. */
export const FLOOR_HEIGHT = 2.8;
export const FLOORS = 5;
export const WALL_TOP = FLOOR_HEIGHT * FLOORS;
export const PARAPET_TOP = WALL_TOP + 0.45;
/** DESIGN §4.3: panel seams every 3 m × 2.8 m. Every block is a whole number of panels long. */
export const PANEL = 3;

/**
 * An upper window is 1.5 m tall (DESIGN §6). With 2.8 m floors, DESIGN's 1.9 m centre would put
 * its top above the ceiling, so it's centred 1.6 m above the floor: sill at 0.85, just above a desk.
 */
export const WINDOW = { centre: 1.6, height: 1.5, single: 1.1, double: 1.8 } as const;

export type BlockId = 'north' | 'south' | 'west' | 'east';

export interface Block {
  id: BlockId;
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** The courtyard side, where the entrances are. */
  front: Facing;
  /** Which panels, counted from the west or north end, have an entrance and stairwell. */
  entrances: readonly number[];
  /** Which panels have a stack of balconies, on the courtyard side and the far side. */
  balconies: { front: readonly number[]; back: readonly number[] };
}

export const BLOCKS: readonly Block[] = [
  { id: 'north', x0: -102, x1: -57, z0: -132, z1: -120, front: 'pz', entrances: [4, 10], balconies: { front: [1, 7, 13], back: [2, 8, 12] } },
  { id: 'south', x0: -102, x1: -57, z0: -98, z1: -86, front: 'nz', entrances: [4, 13], balconies: { front: [1, 7], back: [3, 9] } },
  { id: 'west', x0: -108, x1: -96, z0: -116.5, z1: -101.5, front: 'px', entrances: [2], balconies: { front: [0, 4], back: [] } },
  { id: 'east', x0: -63, x1: -51, z0: -116.5, z1: -101.5, front: 'nx', entrances: [2], balconies: { front: [0, 4], back: [1, 3] } },
];

/** Between the four blocks' courtyard faces. */
export const COURTYARD: Rect = { x0: -96, x1: -63, z0: -120, z1: -98 };

/** How many panels long a block is. */
export function panelCount(block: Block): number {
  const length = block.front === 'pz' || block.front === 'nz' ? block.x1 - block.x0 : block.z1 - block.z0;
  return Math.round(length / PANEL);
}

/** The outer face of a block's front or back wall: an x or a z. */
export function faceAt(block: Block, side: 'front' | 'back'): number {
  const front = { pz: block.z1, nz: block.z0, px: block.x1, nx: block.x0 }[block.front];
  const back = { pz: block.z0, nz: block.z1, px: block.x0, nx: block.x1 }[block.front];
  return side === 'front' ? front : back;
}

/** The way a block's front or back faces. */
export function facingOf(block: Block, side: 'front' | 'back'): Facing {
  if (side === 'front') return block.front;
  return ({ pz: 'nz', nz: 'pz', px: 'nx', nx: 'px' } as const)[block.front];
}

/** The centre of panel `i` along the block: an x for the north and south blocks, a z for the others. */
export function panelCentre(block: Block, i: number): number {
  const start = block.front === 'pz' || block.front === 'nz' ? block.x0 : block.z0;
  return start + (i + 0.5) * PANEL;
}

/** A living room's wide window in the middle of every three panels, a single either side. */
export function windowWidth(i: number): number {
  return i % 3 === 1 ? WINDOW.double : WINDOW.single;
}

/**
 * The 4th-floor apartment you can stand in: in the south block, looking north over the
 * courtyard to the north block, behind panel 10's wide window.
 */
export const HOME = { block: 'south' as BlockId, panel: 10, floor: 3 } as const;
export const HOME_FLOOR_Y = HOME.floor * FLOOR_HEIGHT;
/** The room inside its walls: between the neighbouring windows, 4.2 m deep. */
export const HOME_ROOM = { x0: -72.7, x1: -68.3, z0: -97.77, z1: -93.6, y0: HOME_FLOOR_Y, y1: HOME_FLOOR_Y + 2.55 } as const;

/** The row of lock-up garages behind the north block, their doors facing south. */
export const GARAGES = { x0: -100, x1: -64, z0: -149, z1: -143, height: 2.5, width: 3 } as const;
/** The lane in front of them, and the one along the parking bays behind the south block. */
export const GARAGE_LANE: Rect = { x0: -110, x1: -45, z0: -143, z1: -137 };
export const PARKING_LANE: Rect = { x0: -110, x1: -45, z0: -80, z1: -74 };
/** Nose-in bays on the parking lane's south side, 2.5 × 5 m (DESIGN §6). */
export const BAYS = { x0: -100, count: 16, width: 2.5, z0: -74, z1: -69 } as const;
/** Where the lanes and the paths cross the verge to Elm St's sidewalk, outside the plot. */
export const ELM_SIDEWALK_X = -43;

/**
 * Concrete paths: one along the north and one along the south block's courtyard face, each
 * running out through the corner passages east to Elm St and west to the path behind the
 * west block; one along the west and east blocks' fronts; and the one behind the west block,
 * joining the two lanes.
 */
export const PATHS: readonly Rect[] = [
  { x0: -110, x1: -45, z0: -120, z1: -116.5 },
  { x0: -110, x1: -45, z0: -101.5, z1: -98 },
  { x0: -96, x1: -94, z0: -116.5, z1: -101.5 },
  { x0: -65, x1: -63, z0: -116.5, z1: -101.5 },
  { x0: -110, x1: -108.2, z0: -137, z1: -120 },
  { x0: -110, x1: -108.2, z0: -116.5, z1: -101.5 },
  { x0: -110, x1: -108.2, z0: -98, z1: -80 },
];

/** The playground's asphalt, in the middle of the lawn, and what stands on it. */
export const PLAYGROUND: Rect = { x0: -88, x1: -71, z0: -114.5, z1: -103.5 };
export const PLAY = {
  swings: { x: -83.5, z: -111.8 },
  slide: { x: -74.5, z: -109.5 },
  climbingFrame: { x: -79, z: -106 },
  sandpit: { x: -85.5, z: -105.8, size: 2.4 },
} as const;
/** The courtyard's one streetlight, on the playground, its arm out west towards the swings. */
export const COURT_LAMP = { x: -75.5, z: -113.4 } as const;
/** The lamp over the parking lane, its arm out over the lane. */
export const LANE_LAMP = { x: -80, z: -81 } as const;
/** The clotheslines: two T-posts 6 m apart in the courtyard's south-west corner. */
export const CLOTHESLINE = { x0: -93, x1: -87, z: -102.6, top: 1.85 } as const;

/** The bins, in a low walled pen behind the south block, open to the parking lane. */
export const BIN_PEN: Rect = { x0: -63, x1: -58, z0: -84, z1: -81 };

/** The entrance whose bulb has died (block, entrance index), so the doors aren't evenly lit. */
export const DEAD_ENTRANCES: readonly (readonly [BlockId, number])[] = [['north', 1]];

/**
 * A car in each of these bays (counted from the west), plus one at a garage. Two kinds only:
 * each kind of car is a draw call or two of its own (D49).
 */
export const PARKED = [
  { id: 'sedan', bay: 1 },
  { id: 'suv', bay: 4 },
  { id: 'sedan', bay: 9 },
  { id: 'suv', bay: 13 },
] as const;
export const GARAGE_CAR = { id: 'sedan', x: -77.5, z: -140.2, turn: Math.PI } as const;

export function bayCentre(bay: number): number {
  return BAYS.x0 + (bay + 0.5) * BAYS.width;
}
