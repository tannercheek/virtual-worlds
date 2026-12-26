import { HOME_ROOM } from '../zones/apartments-layout';
import { DESK, canSeeHome, homeWindow } from '../zones/apartment-room';
import { FLOOR_Y as MOTEL_FLOOR_Y, ROOM_INSIDE, rooms, type Room } from '../zones/motel-layout';
import { DINER as DINER_BUILDING } from '../zones/diner';
import { roomInside, roomOutside } from '../zones/motel-room';
import type { HolidayRules, Placed } from './scatter';

/**
 * Christmas in the three rooms you can stand in (step 6.2, DESIGN §18): lived in, not
 * decorated for a catalogue. Each has rules of its own, so nothing here changes a street's
 * pieces. Ranks work as they do outdoors.
 */

const indoors = (pieces: readonly Omit<Placed, 'indoors'>[]): readonly Placed[] => pieces.map((piece) => ({ ...piece, indoors: true }));

/* ---------------------------------------------------------------- diner */

/** Just inside the diner's glass, whose bars split it at x −2.2 and 0.4 (diner.ts). */
const DINER_GLASS_Z = 7.215;
const flakes = (x: number, y: number, width: number, height: number, count: number) =>
  ({ kind: 'snowflakes', at: [x, y, DINER_GLASS_Z], facing: 'pz', width, height, count, size: 0.24 }) as const;

const DINER: HolidayRules = {
  area: 'diner',
  building: DINER_BUILDING,
  bounds: { x0: -5.75, x1: 5.75, z0: 7.05, z1: 12 },
  seed: 6108,
  placed: indoors([
    // In the corner behind the far booth, clear of the window.
    { id: 'corner-tree', rank: 0, piece: { kind: 'room-tree', at: [-5.08, 0.15, 7.98], height: 1.5, bulbs: 24 } },
    // Each clear of the laundromat's sign, as the booth sees it, and of the CLOSED sign.
    { id: 'middle-snowflakes', rank: 0.3, piece: flakes(-0.32, 1.95, 1.0, 1.1, 2) },
    { id: 'far-snowflakes', rank: 0.55, piece: flakes(-4.02, 1.95, 1.0, 1.0, 2) },
    { id: 'near-snowflakes', rank: 0.8, piece: flakes(0.95, 1.8, 0.7, 1.0, 2) },
  ]),
  pools: [],
};

/* ---------------------------------------------------------------- motel */

const MOTEL_ROOM: HolidayRules = (() => {
  const room = rooms().find(({ number }) => number === ROOM_INSIDE) as Room;
  const { x0, x1, z0, z1 } = roomInside(room);
  return {
    area: 'motel-room',
    building: roomOutside(room),
    bounds: { x0, x1, z0, z1 },
    seed: 6109,
    placed: indoors([
      // Beside the TV, on the end of the dresser nearest the bed: from there the TV would hide
      // the other end (motel-room.ts).
      { id: 'dresser-tree', rank: 0, piece: { kind: 'room-tree', at: [x1 - 2.5, MOTEL_FLOOR_Y + 0.8, z1 - 0.38], height: 0.38, bulbs: 10 } },
    ]),
    pools: [],
  };
})();

/* ---------------------------------------------------------------- apartment */

const APARTMENT_ROOM: HolidayRules = (() => {
  const { x0, x1, z0, z1, y0 } = HOME_ROOM;
  const w = homeWindow();
  // Pinned to the wall just outside the frame, under the curtain rod.
  const z = z0 + 0.035;
  const [left, right, top] = [w.x0 - 0.03, w.x1 + 0.03, w.head + 0.01];
  return {
    area: 'apartment-room',
    bounds: { x0, x1, z0, z1 },
    seed: 6110,
    placed: indoors([
      {
        id: 'window-string',
        rank: 0,
        piece: {
          kind: 'string',
          small: true,
          droop: 0.17,
          // Up one side, across, and not quite far enough down the other.
          hooks: [[left, w.sill + 0.25, z], [left, top, z], [(left + right) / 2, top, z], [right, top, z], [right, w.sill + 0.75, z]],
        },
        // The block's coloured ones are in its other windows. This one goes with the lamp.
        coloured: false,
      },
      { id: 'desk-card', rank: 0.4, piece: { kind: 'card', at: [DESK.x - 0.52, y0 + 0.75, DESK.z + 0.2], turn: 0.2 } },
    ]),
    pools: [],
    // Shut inside its block, as the room itself is (D49).
    seenFrom: canSeeHome,
  };
})();

export const CHRISTMAS_ROOMS: readonly HolidayRules[] = [DINER, MOTEL_ROOM, APARTMENT_ROOM];
