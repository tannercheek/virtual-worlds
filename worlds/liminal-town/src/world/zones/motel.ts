import { Color, type Material } from 'three';
import { flicker } from '../../engine/lights';
import { boxBetween as between, cyl, ground, quad } from '../kit';
import { constant } from './downtown';
import { createMotelMaterials, type MotelMaterials } from './motel-materials';
import {
  ALCOVE,
  DOOR,
  EAVE_Y,
  FLOOR_Y,
  LIT_ROOMS,
  DEAD_PORCHES,
  LOT,
  LOT_Y,
  NORTH_WING,
  OFFICE,
  OFFICE_WALK,
  OVERHANG,
  ROOF_Y,
  ROOM_INSIDE,
  SIGN,
  WALK_NORTH,
  WALK_WEST,
  WEST_WING,
  WINDOW,
  doorAt,
  rooms,
  windowAt,
  type Room,
} from './motel-layout';
import { buildMotelRoom } from './motel-room';
import { ROOM_COUNT } from './motel-textures';
import type { ZoneContext } from './zone';

/**
 * The motel on Route 9 (step 4.3, DESIGN §14, SPEC §9): a one-storey L of twelve numbered
 * rooms round a parking lot, a deep walkway roof along their doors, an office by the road, an
 * ice and vending alcove, and a pole sign whose VACANCY neon has one letter dead. Room 1 is a
 * room you can stand in (`motel-room.ts`). It sits close to the road, so in night fog the sign,
 * the office and the nearer doors read together.
 */

/** An upright quad on a room's front, `out` metres proud of it. */
function onFront(room: Room, along: number, y: number, width: number, height: number, out: number, material: Material) {
  return room.facing === 'px'
    ? quad(room.front + out, y, along, width, height, 'px', material)
    : quad(along, y, room.front + out, width, height, 'pz', material);
}

export function buildMotel(ctx: ZoneContext): void {
  const mm = createMotelMaterials();
  surfaces(ctx);
  wings(ctx);
  for (const room of rooms()) roomFront(ctx, mm, room);
  porchLamps(ctx, mm);
  alcove(ctx, mm);
  office(ctx, mm);
  poleSign(ctx, mm);
  parkedCars(ctx);
  buildMotelRoom(ctx, mm, rooms().find((room) => room.number === ROOM_INSIDE) as Room);
  // Rain stops at the roofs' edges, walks included (SPEC §6.5).
  ctx.weather.addDryVolume([WEST_WING.x0, -1, WEST_WING.z0], [WALK_WEST.x1 + OVERHANG, ROOF_Y + 0.4, WEST_WING.z1]);
  ctx.weather.addDryVolume([NORTH_WING.x0, -1, NORTH_WING.z0], [NORTH_WING.x1 + OVERHANG, ROOF_Y + 0.4, WALK_NORTH.z1 + OVERHANG]);
  ctx.weather.addDryVolume([OFFICE.x0, -1, OFFICE.z0], [OFFICE.x1, OFFICE.top + 0.4, OFFICE.z1]);
}

/** The lot, its painted bays and wheel stops, and the walks. */
function surfaces({ add, materials: m }: ZoneContext): void {
  add(ground(LOT.x0, LOT.x1, LOT.z0, OFFICE.z0, LOT_Y, m.parkingLot, 2));
  add(ground(OFFICE_WALK.x1, LOT.x1, OFFICE.z0, LOT.z1, LOT_Y, m.parkingLot, 2));
  // In front of the office's end wall, out to the road.
  add(ground(OFFICE.x0, OFFICE_WALK.x1, OFFICE.z1, LOT.z1, LOT_Y, m.parkingLot, 2));
  // The walks, the alcove's floor and the office's front step, all one kerb high.
  for (const walk of [WALK_WEST, WALK_NORTH, OFFICE_WALK]) {
    add(between(walk.x0, walk.x1, LOT_Y - 0.01, FLOOR_Y, walk.z0, walk.z1, m.concrete));
  }
  add(between(ALCOVE.x0, ALCOVE.x1, LOT_Y - 0.01, FLOOR_Y, ALCOVE.z0, ALCOVE.z1, m.concrete));

  // Faded lines between the bays: one bay in front of each room.
  const paint = m.whitePaint;
  const line = LOT_Y + 0.008;
  for (let z = WALK_WEST.z1 - 4; z > WALK_WEST.z0; z -= 4) add(ground(WALK_WEST.x1, WALK_WEST.x1 + 5, z - 0.06, z + 0.06, line, paint, 2));
  for (const x of [-216, -212, -208, -204, -201, -197, -193]) {
    add(ground(x - 0.06, x + 0.06, WALK_NORTH.z1, WALK_NORTH.z1 + 5, line, paint, 2));
  }
  // A concrete wheel stop in each bay.
  for (const room of rooms()) {
    const mid = (room.span[0] + room.span[1]) / 2;
    if (room.facing === 'px') add(between(WALK_WEST.x1 + 0.6, WALK_WEST.x1 + 0.85, LOT_Y, LOT_Y + 0.14, mid - 0.9, mid + 0.9, m.concrete));
    else add(between(mid - 0.9, mid + 0.9, LOT_Y, LOT_Y + 0.14, WALK_NORTH.z1 + 0.6, WALK_NORTH.z1 + 0.85, m.concrete));
  }
}

/**
 * The two wings as solid blocks of green-grey stucco (DESIGN §4.3), except room 3, which
 * `motel-room.ts` builds as a shell. A flat roof runs out over the walks on posts, with a trim
 * fascia round its edge and a few vents on top.
 */
function wings(ctx: ZoneContext): void {
  const { add, materials: m } = ctx;
  const wall = m.greenStucco;
  const inside = rooms().find((room) => room.number === ROOM_INSIDE) as Room;
  const [hole0, hole1] = inside.span;
  // Faces: +x, −x, top, bottom, +z, −z. The tops hide under the roof.
  add(between(WEST_WING.x0, WEST_WING.x1, 0, EAVE_Y, hole1, WEST_WING.z1, wall));
  add(between(WEST_WING.x0, WEST_WING.x1, 0, EAVE_Y, WEST_WING.z0, hole0, wall));
  add(between(NORTH_WING.x0, ALCOVE.x0, 0, EAVE_Y, NORTH_WING.z0, NORTH_WING.z1, wall));
  add(between(ALCOVE.x1, NORTH_WING.x1, 0, EAVE_Y, NORTH_WING.z0, NORTH_WING.z1, wall));
  add(between(ALCOVE.x0, ALCOVE.x1, 0, EAVE_Y, NORTH_WING.z0, ALCOVE.z0, wall));

  // The roof: gravel on top, trim underneath and round the edges.
  const roof = [m.trim, m.trim, m.gravel, m.trim, m.trim, m.trim] as const;
  add(between(WEST_WING.x0, WALK_WEST.x1 + OVERHANG, EAVE_Y, ROOF_Y, WALK_NORTH.z1 + OVERHANG, WEST_WING.z1, roof));
  add(between(NORTH_WING.x0, NORTH_WING.x1 + OVERHANG, EAVE_Y, ROOF_Y, NORTH_WING.z0, WALK_NORTH.z1 + OVERHANG, roof));
  // A low parapet along the outer edges, so the roofline isn't a bare slab (DESIGN §6).
  const cap = ROOF_Y + 0.25;
  add(between(WALK_WEST.x1 + OVERHANG - 0.12, WALK_WEST.x1 + OVERHANG, ROOF_Y, cap, WALK_NORTH.z1 + OVERHANG, WEST_WING.z1, m.trim));
  add(between(WALK_WEST.x1 + OVERHANG - 0.12, NORTH_WING.x1 + OVERHANG, ROOF_Y, cap, WALK_NORTH.z1 + OVERHANG - 0.12, WALK_NORTH.z1 + OVERHANG, m.trim));
  add(between(NORTH_WING.x1 + OVERHANG - 0.12, NORTH_WING.x1 + OVERHANG, ROOF_Y, cap, NORTH_WING.z0, WALK_NORTH.z1 + OVERHANG, m.trim));
  add(between(WEST_WING.x0, WEST_WING.x0 + 0.12, ROOF_Y, cap, NORTH_WING.z0, WEST_WING.z1, m.trim));
  add(between(WEST_WING.x0, NORTH_WING.x1 + OVERHANG, ROOF_Y, cap, NORTH_WING.z0, NORTH_WING.z0 + 0.12, m.trim));

  // Posts along the walks' edges. The office's wall holds up the west walk's south end.
  const post = (x: number, z: number) => add(between(x - 0.06, x + 0.06, FLOOR_Y, EAVE_Y, z - 0.06, z + 0.06, m.darkMetal));
  // Between windows, never in front of one: the room you can stand in looks out past them.
  for (const z of [-21, -29]) post(WALK_WEST.x1 + 0.05, z);
  for (const x of [-212, -204, -201, -193.2]) post(x, WALK_NORTH.z1 + 0.05);
  post(WALK_WEST.x1 + 0.05, WALK_NORTH.z1 + 0.05);

  // Vents and an air handler on the roof.
  for (const [x, z] of [[-224, -20], [-224, -31], [-212, -41], [-197, -41]] as const) {
    add(between(x - 0.3, x + 0.3, ROOF_Y, ROOF_Y + 0.45, z - 0.3, z + 0.3, m.metal));
    add(between(x - 0.35, x + 0.35, ROOF_Y + 0.45, ROOF_Y + 0.52, z - 0.35, z + 0.35, m.darkMetal));
  }
  add(between(-226.5, -224.5, ROOF_Y, ROOF_Y + 0.9, -42.5, -40.5, m.corrugated));
  // Small frosted bathroom windows round the back.
  for (const room of rooms()) {
    const mid = (room.span[0] + room.span[1]) / 2;
    if (room.facing === 'px') add(quad(WEST_WING.x0 - 0.02, 1.9, mid, 0.6, 0.4, 'nx', m.carGlass));
    else add(quad(mid, 1.9, NORTH_WING.z0 - 0.02, 0.6, 0.4, 'nz', m.carGlass));
  }
}

/** A room's door, its number, its curtained window, sill and the AC grille under it. */
function roomFront(ctx: ZoneContext, mm: MotelMaterials, room: Room): void {
  const { add, materials: m } = ctx;
  const door = doorAt(room);
  add(onFront(room, door, FLOOR_Y + DOOR.height / 2, DOOR.width, DOOR.height, 0.015, mm.door));
  // The number plate, a slice of the sheet (one material for all twelve).
  const plate = onFront(room, door, FLOOR_Y + 1.62, 0.16, 0.08, 0.03, mm.plates);
  const uv = plate.geometry.getAttribute('uv');
  const [bottom, top] = [1 - room.number / ROOM_COUNT, 1 - (room.number - 1) / ROOM_COUNT];
  for (let i = 0; i < uv.count; i++) uv.setY(i, bottom + uv.getY(i) * (top - bottom));
  add(plate);
  // A frame round the door.
  const frame = (along: number, width: number, y0: number, y1: number) =>
    room.facing === 'px'
      ? add(between(room.front, room.front + 0.05, y0, y1, along - width / 2, along + width / 2, m.trim))
      : add(between(along - width / 2, along + width / 2, y0, y1, room.front, room.front + 0.05, m.trim));
  frame(door - DOOR.width / 2 - 0.04, 0.08, FLOOR_Y, FLOOR_Y + DOOR.height + 0.08);
  frame(door + DOOR.width / 2 + 0.04, 0.08, FLOOR_Y, FLOOR_Y + DOOR.height + 0.08);
  frame(door, DOOR.width + 0.16, FLOOR_Y + DOOR.height, FLOOR_Y + DOOR.height + 0.08);

  if (room.number === ROOM_INSIDE) return;
  const window = windowAt(room);
  const lit = LIT_ROOMS.includes(room.number);
  add(onFront(room, window, (WINDOW.y0 + WINDOW.y1) / 2, WINDOW.width, WINDOW.y1 - WINDOW.y0, 0.015, lit ? mm.curtainsLit : mm.curtains));
  frame(window, WINDOW.width + 0.2, WINDOW.y0 - 0.08, WINDOW.y0);
  // The through-the-wall air conditioner's grille, under the sill.
  add(onFront(room, window, 0.62, 0.8, 0.36, 0.02, m.darkMetal));

  if (lit) {
    // The lamp inside spills a little warm light onto the walk (DESIGN §5).
    const [x, z] = room.facing === 'px' ? [room.front + 1.0, window] : [window, room.front + 1.0];
    const warm = new Color('#ffc890');
    ctx.lights.add({ kind: 'bulb', pos: [x, 1.4, z], range: 4.5, color: () => warm, intensity: () => 0.55 * ctx.params.interior });
  }
}

/**
 * A lamp beside each pair of doors, on the line the two rooms share, lighting the walk in
 * pools with darker stretches between (DESIGN §5). Two have died.
 */
function porchLamps(ctx: ZoneContext, mm: MotelMaterials): void {
  const { add, materials: m, params } = ctx;
  const warm = new Color('#ffc890');
  const pairs = rooms().filter((room) => room.number % 2 === 1);
  pairs.forEach((room, i) => {
    const dead = DEAD_PORCHES.includes(i);
    const lens = dead ? m.darkMetal : mm.porchLens;
    const y = 2.3;
    if (room.facing === 'px') {
      add(between(room.front, room.front + 0.04, y - 0.05, y + 0.27, room.pairLine - 0.08, room.pairLine + 0.08, m.darkMetal));
      add(between(room.front + 0.04, room.front + 0.16, y, y + 0.2, room.pairLine - 0.07, room.pairLine + 0.07, lens));
    } else {
      add(between(room.pairLine - 0.08, room.pairLine + 0.08, y - 0.05, y + 0.27, room.front, room.front + 0.04, m.darkMetal));
      add(between(room.pairLine - 0.07, room.pairLine + 0.07, y, y + 0.2, room.front + 0.04, room.front + 0.16, lens));
    }
    if (dead) return;
    const at: [number, number, number] =
      room.facing === 'px' ? [room.front + 0.5, y, room.pairLine] : [room.pairLine, y, room.front + 0.5];
    ctx.lights.add({ kind: 'porch', pos: at, range: 6, color: () => warm, intensity: () => 1.1 * params.lamp });
  });
  ctx.lights.glow(mm.porchLens, (_t01, out) => out.copy(warm).multiplyScalar(1.1 * params.lamp));
}

/** The ice machine and a drinks machine in their alcove, under a bare tube. */
function alcove(ctx: ZoneContext, mm: MotelMaterials): void {
  const { add, params } = ctx;
  ctx.add(ctx.props.place('ice-machine', { x: ALCOVE.x0 + 0.88, z: ALCOVE.z0 + 0.45, y: FLOOR_Y }));
  ctx.add(ctx.props.place('vending-machine', { x: ALCOVE.x1 - 0.56, z: ALCOVE.z0 + 0.44, y: FLOOR_Y }));
  const x = (ALCOVE.x0 + ALCOVE.x1) / 2;
  add(between(x - 0.6, x + 0.6, EAVE_Y - 0.06, EAVE_Y, ALCOVE.z1 - 1.1, ALCOVE.z1 - 0.9, mm.alcoveTube));
  const light = ctx.lights.add({
    kind: 'tube',
    pos: [x, EAVE_Y - 0.3, ALCOVE.z1 - 0.6],
    range: 6,
    color: constant(0.85, 0.94, 0.88),
    intensity: () => 0.9 * params.lamp,
  });
  ctx.lights.link(mm.alcoveTube, light, { scale: 1.3 });
}

/** The office by the road: its window lit by a tube, a glass door and OFFICE over it. */
function office(ctx: ZoneContext, mm: MotelMaterials): void {
  const { add, materials: m, params } = ctx;
  const { x0, x1, z0, z1, top } = OFFICE;
  const wall = m.greenStucco;
  add(between(x0, x1, 0, top, z0, z1, [wall, wall, m.gravel, wall, wall, wall]));
  add(between(x0 - 0.1, x1 + 0.1, top, top + 0.3, z0 - 0.1, z1 + 0.1, m.trim));
  // A deep eave over the step.
  add(between(x1, OFFICE_WALK.x1 + 0.1, top - 0.25, top, z0, z1, m.trim));

  const front = x1 + 0.015;
  const pane = { z: -10.2, y: 1.7, width: 3.0, height: 1.6 };
  add(quad(front, pane.y, pane.z, pane.width, pane.height, 'px', mm.officeWindow));
  add(between(x1, x1 + 0.1, pane.y - pane.height / 2 - 0.1, pane.y - pane.height / 2, pane.z - 1.6, pane.z + 1.6, m.trim));
  for (const z of [pane.z - 0.5, pane.z + 0.5]) add(between(x1, x1 + 0.04, pane.y - 0.8, pane.y + 0.8, z - 0.03, z + 0.03, m.darkMetal));
  // The door: dark glass in a frame, and the board over it.
  const doorZ = -6.8;
  add(quad(front, FLOOR_Y + 1.05, doorZ, 1.0, 2.1, 'px', m.carGlass));
  for (const z of [doorZ - 0.52, doorZ + 0.52]) add(between(x1, x1 + 0.05, FLOOR_Y, FLOOR_Y + 2.16, z - 0.04, z + 0.04, m.darkMetal));
  add(between(x1, x1 + 0.05, FLOOR_Y + 2.1, FLOOR_Y + 2.2, doorZ - 0.56, doorZ + 0.56, m.darkMetal));
  add(quad(front + 0.01, 2.75, doorZ, 1.4, 0.35, 'px', mm.officeBoard));
  // A plain dark window to the road.
  add(quad(-221.5, 1.7, z1 + 0.015, 2.0, 1.1, 'pz', m.carGlass));

  const light = ctx.lights.add({
    kind: 'tube',
    pos: [x1 + 1.4, 2.0, pane.z],
    range: 8,
    color: constant(0.78, 0.92, 0.86),
    intensity: () => 1.1 * params.interior,
  });
  ctx.lights.link(mm.officeWindow, light, { scale: 1.1 });
}

/**
 * The pole sign: MOTEL in a box lit from inside, and under it the VACANCY neon, with a dead
 * letter. The neon is the motel's one flicker outdoors (DESIGN §5); its glow reaches the lot.
 */
function poleSign(ctx: ZoneContext, mm: MotelMaterials): void {
  const { add, materials: m, params } = ctx;
  const { x, z, vacancy, box, width } = SIGN;
  add(cyl(x, 0, z, 0.14, box[1] + 0.2, m.darkMetal, 6));
  add(cyl(x, 0, z, 0.3, 0.4, m.concrete, 8));
  const half = width / 2;
  const back = m.darkMetal;
  add(between(x - 0.2, x + 0.2, box[0], box[1], z - half, z + half, [mm.motelSign, mm.motelSign, back, back, back, back]));
  add(between(x - 0.08, x + 0.08, vacancy[0], vacancy[1], z - half + 0.1, z + half - 0.1, [mm.vacancy, mm.vacancy, back, back, back, back]));
  add(between(x - 0.1, x + 0.1, vacancy[1], box[0], z - 0.6, z - 0.5, back));
  add(between(x - 0.1, x + 0.1, vacancy[1], box[0], z + 0.5, z + 0.6, back));

  const neon = (t01: number) => params.signs * flicker.neon(t01, params.loop, 23);
  const pink = new Color('#ff4a64');
  ctx.lights.glow(mm.vacancy, (t01, out) => out.setScalar(1.3 * neon(t01)));
  for (const side of [-1, 1]) {
    ctx.lights.add({
      kind: 'neon',
      pos: [x + side * 1.6, (vacancy[0] + vacancy[1]) / 2 - 0.6, z],
      range: 9,
      color: () => pink,
      intensity: (t01) => 0.9 * neon(t01),
    });
  }
  const sign = ctx.lights.add({
    kind: 'sign',
    pos: [x, (box[0] + box[1]) / 2, z],
    range: 6,
    color: constant(0.95, 0.88, 0.75),
    intensity: () => 0.9 * params.signs,
  });
  ctx.lights.link(mm.motelSign, sign, { scale: 1.1 });
  // Route 9's streetlight at the lot's mouth, its arm out over the road.
  ctx.add(ctx.props.place('cobra-lamp', { x: -190, z: -4.9 }));
}

/**
 * Two cars parked nose-in, as if their drivers had just gone to bed: a saloon outside room 2,
 * beside the room you can stand in, and a pickup outside room 8 (DESIGN §11).
 */
export const CARS = [
  { id: 'sedan', x: WALK_WEST.x1 + 0.7 + 2.15, z: -19, turn: -Math.PI / 2 },
  { id: 'pickup', x: -214, z: WALK_NORTH.z1 + 0.7 + 2.5, turn: Math.PI },
] as const;

function parkedCars(ctx: ZoneContext): void {
  for (const { id, ...at } of CARS) ctx.add(ctx.props.place(id, { ...at, y: LOT_Y }));
}
