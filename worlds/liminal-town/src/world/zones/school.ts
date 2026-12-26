import { Color, type Material } from 'three';
import { mulberry32 } from '../../engine/clock';
import { boxBetween as between, box, ground, panel, quad, WindowBatch, withoutFaces } from '../kit';
import { KERB_HEIGHT, type Rect } from '../layout';
import { constant } from './downtown';
import { broadleafCrowns } from './park-plants';
import { buildField } from './school-field';
import { CEILING_Y as HALL_CEILING } from './school-hall-layout';
import {
  BAY,
  BAY_LINES,
  BIKE_RACKS,
  CANOPY,
  CAR,
  CHIMNEY,
  DOORS,
  ELM_LAMPS,
  ELM_LAMP_X,
  FIELD_PATH,
  FLAGPOLE,
  FLOOR_Y,
  FIELD_LAMP,
  GYM,
  GYM_DOORS,
  LAWN_Y,
  LIT_ROOM,
  LOT,
  LOT_ENTRY,
  LOT_LAMP,
  LOT_LAMPS,
  NAME_WALL,
  NORTH_ROOMS,
  PAVED_Y,
  PLAZA,
  ROOM_WIDTH,
  ROOM_WINDOWS,
  SCHOOL_BOUNDS,
  SHELTER,
  SIDEWALK_BACK,
  SOUTH_ROOMS,
  TREES,
  WALK,
  WEST_STEP,
  WINDOW,
  WING,
} from './school-layout';
import { createSchoolMaterials, type SchoolMaterials } from './school-materials';
import type { ZoneContext } from './zone';

/**
 * The school on Elm St (step 4.7, DESIGN §14, SPEC §9): a two-storey brick school with a gym at
 * its east end, an empty parking lot in front with the flagpole (rope, no flag), and the fenced
 * field beyond with its bleachers, goals and a blank scoreboard. The bus shelter stands on
 * Elm's sidewalk. Lights: the school's mercury lamps over the lot and at the field gate, a
 * tube under the entrance canopy, one classroom left lit upstairs, and Elm's sodium
 * streetlights. Where everything stands is in `school-layout.ts`; the field is `school-field.ts`,
 * and the hallway behind the glass doors (step 7.9) is `school-hall.ts`, a piece of its own.
 * It is merged into downtown's piece (D52, `town.ts`).
 */

/**
 * Coarser pieces where light pools matter less than triangles (SPEC §8): the brick walls are
 * lit mostly from far off, and trims and the paving's sides hardly at all.
 */
const WALL_SEG = { seg: 2.3 };
const TRIM_SEG = { seg: 6 };
const SKIRT_SEG = { seg: 8 };

/** DESIGN §4.2's mercury vapour and fluorescent tube. */
const MERCURY = new Color('#b9f0c8');
const TUBE = new Color('#d8f0e0');

export function buildSchool(ctx: ZoneContext): void {
  const sm = createSchoolMaterials(ctx.textures);
  const { add, materials: m } = ctx;
  // Most of the lawn is under the lot, the building and the field, so it's cut coarser.
  add(ground(SIDEWALK_BACK, SCHOOL_BOUNDS.x1, SCHOOL_BOUNDS.z0, SCHOOL_BOUNDS.z1, LAWN_Y, m.grass, 3));
  const windows = new WindowBatch(mulberry32(4702));
  wing(ctx, windows);
  entrance(ctx, sm, windows);
  gym(ctx, windows);
  add(windows.build(m.windows));
  litClassroom(ctx, sm);
  roof(ctx);
  grounds(ctx);
  lotLamps(ctx, sm);
  elmSide(ctx, sm);
  buildField(ctx, sm);
  trees(ctx, sm);
}

/* ---------------------------------------------------------------- the building */

type Wall = 'pz' | 'nz' | 'px' | 'nx';

/** A parapet round a flat roof, and a band of concrete between the floors, both standing proud. */
function caps(add: ZoneContext['add'], trim: Material, r: { x0: number; x1: number; z0: number; z1: number; top: number }): void {
  const { x0, x1, z0, z1, top } = r;
  const t = 0.3;
  add(between(x0 - 0.06, x1 + 0.06, top, top + 0.45, z0 - 0.06, z0 + t, trim, TRIM_SEG));
  add(between(x0 - 0.06, x1 + 0.06, top, top + 0.45, z1 - t, z1 + 0.06, trim, TRIM_SEG));
  add(between(x0 - 0.06, x0 + t, top, top + 0.45, z0 + t, z1 - t, trim, TRIM_SEG));
  add(between(x1 - t, x1 + 0.06, top, top + 0.45, z0 + t, z1 - t, trim, TRIM_SEG));
  add(between(x0 - 0.05, x1 + 0.05, 3.1, 3.3, z0 - 0.05, z1 + 0.05, trim, TRIM_SEG));
}

/** A window with a concrete sill under it. */
function classroomWindow(ctx: ZoneContext, windows: WindowBatch, along: number, y: number, at: number, facing: Wall): void {
  const { width, height } = WINDOW;
  const onX = facing === 'pz' || facing === 'nz';
  const [cx, cz] = onX ? [along, at] : [at, along];
  windows.add(cx, y, cz, width, height, facing, 1, 1, false);
  const out = facing === 'pz' || facing === 'px' ? 1 : -1;
  const sillY = y - height / 2 - 0.1;
  if (onX) ctx.add(between(along - width / 2 - 0.1, along + width / 2 + 0.1, sillY, sillY + 0.1, at - (out < 0 ? 0.14 : 0), at + (out > 0 ? 0.14 : 0), ctx.materials.trim));
  else ctx.add(between(at - (out < 0 ? 0.14 : 0), at + (out > 0 ? 0.14 : 0), sillY, sillY + 0.1, along - width / 2 - 0.1, along + width / 2 + 0.1, ctx.materials.trim));
}

/** The main wing: red brick, two floors of classrooms front and back, three more at the west end. */
function wing(ctx: ZoneContext, windows: WindowBatch): void {
  const { add, materials: m, props } = ctx;
  const { x0, x1, z0, z1, top } = WING;
  const brick = m.redBrick;
  // Open behind the entrance bay, where the lobby is (step 7.9): the bay hides the gap.
  add(withoutFaces(between(x0, x1, 0, top, z0, z1, [brick, brick, m.gravel, brick, brick, brick], WALL_SEG), 'pz'));
  for (const along of [[x0, BAY.x0], [BAY.x1, x1]] as const) add(panel('pz', z1, along, [0, top], brick, { ...WALL_SEG, origin: [x0, 0] }));
  caps(add, m.trim, WING);
  for (const [floor, y] of FLOOR_Y.entries()) {
    for (const room of SOUTH_ROOMS) {
      // The lit classroom's panes are its own (`litClassroom`).
      if (room === LIT_ROOM.x0 && floor === LIT_ROOM.floor) continue;
      for (const dx of ROOM_WINDOWS) classroomWindow(ctx, windows, room + dx, y, z1, 'pz');
    }
    for (const room of NORTH_ROOMS) for (const dx of ROOM_WINDOWS) classroomWindow(ctx, windows, room + dx, y, z0, 'nz');
    for (const z of [52.3, 55.5, 58.7]) classroomWindow(ctx, windows, z, y, x0, 'nx');
  }
  // A plain door at the west end, onto the walk from Elm St, and the back door to the north.
  add(quad(x0 - 0.02, PAVED_Y + 1.05, 61.0, 1.0, 2.1, 'nx', m.doorway));
  add(quad(-2, 1.05, z0 - 0.02, 1.8, 2.1, 'nz', m.doorway));
  for (const x of [-13.6, 3.6, 12.4, 31.6]) add(props.place('downpipe', { x, z: z1 + 0.15 }));
}

/** The entrance bay with its doors, the name over them, and the canopy and its tube. */
function entrance(ctx: ZoneContext, sm: SchoolMaterials, windows: WindowBatch): void {
  const { add, materials: m, params } = ctx;
  const { x0, x1, z0, z1, top } = BAY;
  // Its front is in three pieces round the doors, which the lobby is seen through (step 7.9),
  // and it has no back but the bit that shows over the wing's roof.
  const brick = m.redBrick;
  add(withoutFaces(between(x0, x1, 0, top, z0 - 0.3, z1, [brick, brick, brick, brick, brick, brick]), 'pz', 'nz'));
  const wall = { origin: [x0, 0] } as const;
  add(panel('pz', z1, [x0, DOORS.x0], [0, top], brick, wall));
  add(panel('pz', z1, [DOORS.x1, x1], [0, top], brick, wall));
  add(panel('pz', z1, [DOORS.x0, DOORS.x1], [HALL_CEILING, top], brick, wall));
  add(panel('nz', z0 - 0.3, [x0, x1], [WING.top, top], brick, wall));
  add(between(x0 - 0.06, x1 + 0.06, top, top + 0.4, z0 - 0.3, z1 + 0.06, m.trim));
  // The doors' dark frame, with a transom over them, and push-bars. Their glass is the hall's.
  const front = z1 + 0.02;
  const mid = (DOORS.x0 + DOORS.x1) / 2;
  for (const x of [DOORS.x0, mid, DOORS.x1]) add(between(x - 0.05, x + 0.05, PAVED_Y, HALL_CEILING, front - 0.03, front + 0.04, m.darkMetal));
  add(between(DOORS.x0 - 0.05, DOORS.x1 + 0.05, HALL_CEILING - 0.05, HALL_CEILING + 0.03, front - 0.03, front + 0.04, m.darkMetal));
  add(between(DOORS.x0, DOORS.x1, PAVED_Y + DOORS.top, PAVED_Y + DOORS.top + 0.06, front - 0.03, front + 0.04, m.darkMetal));
  for (const x of [mid - 0.8, mid + 0.8]) add(between(x - 0.5, x + 0.5, PAVED_Y + 1.0, PAVED_Y + 1.05, front + 0.02, front + 0.06, m.metal));
  // The name on a concrete lintel, and the stair window over it.
  add(quad(mid, 4.05, front, 3.6, 0.9, 'pz', sm.schoolName));
  windows.add(mid, 5.6, z1, 2.4, 1.8, 'pz', 2, 1, false);

  // The canopy on two posts, its tube underneath. Nothing falls under it (SPEC §6.5).
  const { y } = CANOPY;
  add(between(CANOPY.x0, CANOPY.x1, y, y + 0.28, z1, CANOPY.z1, m.trim));
  for (const x of [CANOPY.x0 + 0.3, CANOPY.x1 - 0.3]) add(box(x, PAVED_Y, CANOPY.z1 - 0.3, 0.16, y - PAVED_Y, 0.16, m.darkMetal));
  add(between(mid - 1.2, mid + 1.2, y - 0.07, y, 64.6, 64.8, sm.entranceTube));
  ctx.weather.addDryVolume([CANOPY.x0, -1, z1], [CANOPY.x1, y + 0.3, CANOPY.z1]);
  ctx.lights.glow(sm.entranceTube, (_t01, out) => out.copy(TUBE).multiplyScalar(1.4 * params.lamp));
  ctx.lights.add({ kind: 'tube', pos: [mid, y - 0.2, 64.9], range: 8, color: () => TUBE, intensity: () => 1.1 * params.lamp });
}

/** The gym: brown brick, a storey and a half, high windows, and steel doors onto the path. */
function gym(ctx: ZoneContext, windows: WindowBatch): void {
  const { add, materials: m } = ctx;
  const { x0, x1, z0, z1, top } = GYM;
  const brick = m.brownBrick;
  add(between(x0, x1, 0, top, z0, z1, [brick, brick, m.gravel, brick, brick, brick], WALL_SEG));
  const t = 0.3;
  add(between(x0 - 0.06, x1 + 0.06, top, top + 0.45, z1 - t, z1 + 0.06, m.trim, TRIM_SEG));
  add(between(x0 - 0.06, x1 + 0.06, top, top + 0.45, z0 - 0.06, z0 + t, m.trim, TRIM_SEG));
  add(between(x1 - t, x1 + 0.06, top, top + 0.45, z0 + t, z1 - t, m.trim, TRIM_SEG));
  add(between(x0 - 0.06, x0 + t, top, top + 0.45, WING.z1, z1 - t, m.trim, TRIM_SEG));
  const high = 6.4;
  for (const x of [34.2, 41.8, 45.4]) windows.add(x, high, z1, 2.0, 1.0, 'pz', 1, 1, false);
  for (const z of [64.2, 67.6, 71]) windows.add(x0, high, z, 2.0, 1.0, 'nx', 1, 1, false);
  for (const z of [50, 54, 58, 62, 66, 70]) windows.add(x1, high, z, 2.0, 1.0, 'px', 1, 1, false);
  // Two steel doors, a strip between them, and a lintel.
  const mid = (GYM_DOORS.x0 + GYM_DOORS.x1) / 2;
  const front = z1 + 0.02;
  add(quad(mid, GYM_DOORS.top / 2, front, GYM_DOORS.x1 - GYM_DOORS.x0, GYM_DOORS.top, 'pz', m.darkMetal));
  add(between(mid - 0.03, mid + 0.03, 0, GYM_DOORS.top, front - 0.02, front + 0.03, m.darkMetal));
  add(between(GYM_DOORS.x0 - 0.1, GYM_DOORS.x1 + 0.1, GYM_DOORS.top, GYM_DOORS.top + 0.12, front - 0.02, front + 0.05, m.trim));
}

/** The one classroom with its tubes on, upstairs at the west end of the front (DESIGN §14). */
function litClassroom(ctx: ZoneContext, sm: SchoolMaterials): void {
  const { params } = ctx;
  const y = FLOOR_Y[LIT_ROOM.floor] ?? 5.1;
  for (const dx of ROOM_WINDOWS) {
    const x = LIT_ROOM.x0 + dx;
    ctx.add(quad(x, y, WING.z1 + 0.03, WINDOW.width, WINDOW.height, 'pz', sm.litClassroom));
    ctx.add(between(x - WINDOW.width / 2 - 0.1, x + WINDOW.width / 2 + 0.1, y - WINDOW.height / 2 - 0.1, y - WINDOW.height / 2, WING.z1, WING.z1 + 0.14, ctx.materials.trim));
  }
  // The room's tubes, spilling through the windows onto the walk below (DESIGN §5).
  const light = ctx.lights.add({
    kind: 'tube',
    pos: [LIT_ROOM.x0 + ROOM_WIDTH / 2, y + 0.6, WING.z1 - 1.2],
    range: 9,
    color: constant(0.82, 0.96, 0.88),
    intensity: () => 1.2 * params.interior,
  });
  ctx.lights.link(sm.litClassroom, light, { scale: 1.05 });
}

/** On the roofs: air handlers, vents and the boiler stack, so the roofline isn't a plain box. */
function roof({ add, materials: m }: ZoneContext): void {
  const { top } = WING;
  for (const [x, z] of [[-8, 54], [9, 57], [22, 53]] as const) {
    add(box(x, top, z, 2.0, 1.1, 1.4, m.metal));
    add(box(x, top + 1.1, z, 1.2, 0.12, 0.9, m.darkMetal));
  }
  for (const x of [-11, 0, 15, 26]) add(box(x, top, 59, 0.5, 0.6, 0.5, m.darkMetal));
  add(box(40, GYM.top, 60, 1.6, 0.9, 1.6, m.metal));
  const { x, z, size, top: stack } = CHIMNEY;
  add(box(x, 0, z, size, stack, size, m.redBrick));
  add(box(x, stack, z, size + 0.16, 0.25, size + 0.16, m.trim));
}

/* ---------------------------------------------------------------- the grounds */

/**
 * Paving one kerb high: a lit top cut into `seg` m squares and four thin sides, rather than a
 * box, whose hidden bottom would cost as many triangles as its top (SPEC §8).
 */
function slab(add: ZoneContext['add'], r: Rect, material: Material, seg: number): void {
  add(ground(r.x0, r.x1, r.z0, r.z1, PAVED_Y, material, seg));
  const below = PAVED_Y - 0.005;
  const skin = 0.04;
  add(between(r.x0, r.x1, LAWN_Y, below, r.z0, r.z0 + skin, material, SKIRT_SEG));
  add(between(r.x0, r.x1, LAWN_Y, below, r.z1 - skin, r.z1, material, SKIRT_SEG));
  add(between(r.x0, r.x0 + skin, LAWN_Y, below, r.z0, r.z1, material, SKIRT_SEG));
  add(between(r.x1 - skin, r.x1, LAWN_Y, below, r.z0, r.z1, material, SKIRT_SEG));
}

/** The walk, the plaza and the path; the lot with its bays and one car; the flagpole and the bike racks. */
function grounds(ctx: ZoneContext): void {
  const { add, materials: m, props } = ctx;
  for (const r of [WALK, PLAZA, FIELD_PATH, WEST_STEP]) slab(add, r, m.concrete, 1.5);
  for (const r of [LOT, LOT_ENTRY]) slab(add, r, m.parkingLot, 2);
  const paint = PAVED_Y + 0.015;
  for (const x of BAY_LINES.xs) {
    for (const [z0, z1] of [BAY_LINES.north, BAY_LINES.south]) add(ground(x - 0.06, x + 0.06, z0, z1, paint, m.whitePaint, 1));
  }
  add(props.place('sedan', { x: CAR.x, z: CAR.z, y: PAVED_Y, turn: CAR.turn, seed: 7 }));

  // The flagpole on a square of concrete in the grass, its rope tied off, no flag (DESIGN §14).
  const { x, z } = FLAGPOLE;
  add(between(x - 0.8, x + 0.8, LAWN_Y, LAWN_Y + 0.08, z - 0.8, z + 0.8, m.concrete));
  add(props.place('flagpole', { x, z, y: LAWN_Y + 0.08 }));

  // Hoop racks, their hoops running out from the wall.
  for (let i = 0; i < BIKE_RACKS.count; i++) {
    const rx = BIKE_RACKS.x0 + i * BIKE_RACKS.pitch;
    for (const dz of [-0.35, 0.35]) add(box(rx, PAVED_Y, BIKE_RACKS.z + dz, 0.05, 0.8, 0.05, m.metal));
    add(box(rx, PAVED_Y + 0.75, BIKE_RACKS.z, 0.05, 0.05, 0.75, m.metal));
  }
}

/** A tall mercury lamp on a square pole: an arm out over the lot and a flat head that glows. */
function lotLamp(ctx: ZoneContext, sm: SchoolMaterials, x: number, z: number, reach: number): void {
  const { add, materials: m, params } = ctx;
  const { height, arm } = LOT_LAMP;
  add(box(x, LAWN_Y, z, 0.22, height + 0.1, 0.22, m.darkMetal));
  const hz = z + reach * arm;
  add(between(x - 0.05, x + 0.05, height - 0.12, height, Math.min(z, hz), Math.max(z, hz), m.darkMetal));
  const dm = m.darkMetal;
  add(between(x - 0.32, x + 0.32, height - 0.24, height + 0.02, hz - 0.22, hz + 0.22, [dm, dm, dm, sm.mercuryLens, dm, dm]));
  ctx.lights.add({
    kind: 'streetlight',
    pos: [x, height - 0.5, hz],
    range: 18,
    color: () => MERCURY,
    intensity: () => 2.6 * params.lamp,
  });
}

function lotLamps(ctx: ZoneContext, sm: SchoolMaterials): void {
  for (const { x, z, reach } of [...LOT_LAMPS, FIELD_LAMP]) lotLamp(ctx, sm, x, z, reach);
  ctx.lights.glow(sm.mercuryLens, (_t01, out) => out.copy(MERCURY).multiplyScalar(1.3 * ctx.params.lamp));
}

/** Elm St's side: its sodium streetlights, the bus shelter, and the low wall with the school's name. */
function elmSide(ctx: ZoneContext, sm: SchoolMaterials): void {
  const { add, materials: m, props } = ctx;
  for (const { z } of ELM_LAMPS) add(props.place('cobra-lamp', { x: ELM_LAMP_X, z, y: KERB_HEIGHT, turn: -Math.PI / 2 }));
  const { x, z, turn } = SHELTER;
  add(props.place('bus-shelter', { x, z, y: KERB_HEIGHT, turn }));
  // Under the roof stays dry (SPEC §6.5).
  ctx.weather.addDryVolume([x - 0.8, -1, z - 1.8], [x + 0.8, KERB_HEIGHT + 2.5, z + 1.8]);

  const w = NAME_WALL;
  add(between(w.x - 0.2, w.x + 0.2, LAWN_Y, w.height, w.z - w.width / 2, w.z + w.width / 2, m.redBrick));
  add(between(w.x - 0.26, w.x + 0.26, w.height, w.height + 0.1, w.z - w.width / 2 - 0.06, w.z + w.width / 2 + 0.06, m.trim));
  add(quad(w.x - 0.22, w.height * 0.55, w.z, 2.6, 0.65, 'nx', sm.schoolName));
}

/** The schoolyard trees' trunks, and their leaves as one mesh. */
function trees({ add, materials: m }: ZoneContext, sm: SchoolMaterials): void {
  for (const t of TREES) add(box(t.x, LAWN_Y, t.z, 0.26 * t.size, 2.6 * t.size, 0.26 * t.size, m.bark, { ry: t.turn * Math.PI }));
  add(broadleafCrowns(TREES, sm.broadleaves));
}
