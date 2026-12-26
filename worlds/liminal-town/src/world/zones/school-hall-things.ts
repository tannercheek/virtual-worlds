import { boxBetween as between, box, cyl, quad, type BoxMaterial } from '../kit';
import {
  CHAIR_LEFT_DOWN,
  CLASSROOM,
  CORRIDOR,
  DESKS,
  DOOR,
  DOORWAY,
  FLOOR_Y as Y,
  LOBBY,
  LOCKER,
  LOCKERS,
  OPEN_LOCKER,
  SHUT_DOORS,
} from './school-hall-layout';
import type { HallMaterials } from './school-hall-materials';
import type { ZoneContext } from './zone';

/**
 * What stands in the school (step 7.9, DESIGN §12): rows of lockers, shut doors, the trophy
 * case, and what somebody left: a locker standing open with a bag on the floor below it, papers
 * dropped along the corridor, one chair not put up on its desk. Part of the rooms, not the
 * Clutter layer, like the store's things. The middle of the corridor stays clear.
 */
export function buildHallThings(ctx: ZoneContext, hm: HallMaterials): void {
  lockers(ctx, hm);
  openLocker(ctx, hm);
  doors(ctx, hm);
  alongTheCorridor(ctx, hm);
  lobby(ctx, hm);
  pupilsDesks(ctx, hm);
  frontOfTheClass(ctx, hm);
  roundTheClassroom(ctx, hm);
}

function lockers({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  const { depth, bottom, height } = LOCKER;
  const row = ([x0, x1]: readonly [number, number], z0: number, z1: number, faces: BoxMaterial) => {
    add(between(x0 + 0.02, x1 - 0.02, Y, Y + bottom, z0 + 0.03, z1 - 0.03, m.interiorDark));
    add(between(x0, x1, Y + bottom, Y + bottom + height, z0, z1, faces, { seg: 1.2 }));
  };
  const b = hm.blue;
  for (const span of LOCKERS.north) row(span, CORRIDOR.z0, CORRIDOR.z0 + depth, [b, b, b, b, hm.lockers, b]);
  for (const span of LOCKERS.south) row(span, CORRIDOR.z1 - depth, CORRIDOR.z1, [b, b, b, b, b, hm.lockers]);
}

/** Its door swung right out, a coat and some books still in it, and a bag dropped underneath. */
function openLocker({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  const { x0, x1 } = OPEN_LOCKER;
  const { depth, bottom, height } = LOCKER;
  const [back, front] = [CORRIDOR.z0, CORRIDOR.z0 + depth];
  const [low, high] = [Y + bottom, Y + bottom + height];
  add(between(x0, x1, Y, low + 0.02, back, front - 0.03, m.interiorDark));
  add(between(x0, x1, low, high, back, back + 0.02, m.interiorDark));
  add(between(x0, x1, high - 0.02, high, back, front, hm.blue));
  add(between(x0, x1, low + 1.4, low + 1.42, back, front - 0.02, hm.blue));
  add(between(x0 + 0.05, x1 - 0.12, low + 1.42, low + 1.64, back + 0.05, front - 0.05, hm.red));
  add(between(x0 + 0.19, x1 - 0.05, low + 1.42, low + 1.6, back + 0.05, front - 0.06, hm.paper));
  // The coat on its hook.
  add(between(x0 + 0.06, x1 - 0.06, low + 0.55, low + 1.32, back + 0.06, back + 0.2, m.interiorTrim));
  // The door, hinged on its west side and pushed back past square.
  const door = box(x0 - 0.04, low, front + 0.14, 0.02, height, 0.29, hm.blue);
  door.rotation.y = -0.3;
  add(door);

  const [bx, bz] = [-2.05, front + 0.2];
  const turn = { ry: 0.35 };
  add(box(bx, Y, bz, 0.32, 0.3, 0.17, hm.red, turn));
  add(box(bx, Y + 0.3, bz - 0.01, 0.26, 0.08, 0.13, hm.red, turn));
  add(box(bx + 0.045, Y + 0.02, bz + 0.12, 0.24, 0.16, 0.08, hm.red, turn));
  // Its two straps, over the front pocket.
  for (const side of [-0.08, 0.08]) add(box(bx + 0.032 + side * Math.cos(0.35), Y + 0.1, bz + 0.088 - side * Math.sin(0.35), 0.03, 0.22, 0.02, m.interiorDark, turn));
}

/** A shut door: a picture of one, with its frame standing proud of the wall. */
function shutDoor({ add, materials: m }: ZoneContext, hm: HallMaterials, facing: 'pz' | 'nz' | 'px' | 'nx', wall: number, along: number): void {
  const out = facing === 'pz' || facing === 'px' ? 1 : -1;
  const onX = facing === 'pz' || facing === 'nz';
  const at = wall + out * 0.02;
  add(quad(onX ? along : at, Y + DOOR.height / 2, onX ? at : along, DOOR.width, DOOR.height, facing, hm.door, { sy: 2 }));
  const [w0, w1] = out > 0 ? [wall, wall + 0.05] : [wall - 0.05, wall];
  const bar = (a0: number, a1: number, y0: number, y1: number) =>
    add(onX ? between(a0, a1, y0, y1, w0, w1, m.interiorTrim) : between(w0, w1, y0, y1, a0, a1, m.interiorTrim));
  const half = DOOR.width / 2;
  bar(along - half - 0.08, along - half, Y, Y + DOOR.height + 0.08);
  bar(along + half, along + half + 0.08, Y, Y + DOOR.height + 0.08);
  bar(along - half, along + half, Y + DOOR.height, Y + DOOR.height + 0.08);
}

function doors(ctx: ZoneContext, hm: HallMaterials): void {
  for (const x of SHUT_DOORS.north) shutDoor(ctx, hm, 'pz', CORRIDOR.z0, x);
  for (const x of SHUT_DOORS.south) shutDoor(ctx, hm, 'nz', CORRIDOR.z1, x);
  // The pair at the east end, to the gym, and the pair in the lobby, to the stairs.
  for (const z of [54.96, 56.04]) shutDoor(ctx, hm, 'nx', CORRIDOR.x1, z);
  for (const z of [58.5, 59.58]) shutDoor(ctx, hm, 'nx', LOBBY.x1, z);

  // The open one, swung into the classroom from its west side.
  const { x0 } = DOORWAY;
  const leaf = CLASSROOM.z0 + 0.05;
  for (const [facing, at] of [['px', x0 + 0.02], ['nx', x0 - 0.03]] as const) {
    ctx.add(quad(at, Y + DOOR.height / 2, leaf + DOOR.width / 2, DOOR.width - 0.04, DOOR.height - 0.02, facing, hm.door, { sy: 2 }));
  }
  ctx.add(between(x0 - 0.03, x0 + 0.02, Y + 0.01, Y + DOOR.height, leaf + DOOR.width - 0.03, leaf + DOOR.width - 0.01, hm.wood));
}

/** The drinking fountain, the fire extinguisher, a clock, a cork board, and dropped papers. */
function alongTheCorridor({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  const south = CORRIDOR.z1;
  add(between(12.65, 13.05, Y + 0.45, Y + 0.85, south - 0.3, south, m.interiorTrim));
  add(between(12.6, 13.1, Y + 0.85, Y + 0.91, south - 0.36, south, m.chrome));
  add(between(12.82, 12.88, Y + 0.91, Y + 0.98, south - 0.2, south - 0.14, m.chrome));
  add(cyl(14.1, Y + 0.75, south - 0.12, 0.08, 0.45, hm.red, 8));
  add(cyl(14.1, Y + 1.2, south - 0.12, 0.035, 0.08, m.interiorDark, 6));
  add(quad(4.9, 2.55, CORRIDOR.z0 + 0.03, 0.36, 0.36, 'pz', m.clockFace));
  // Flat on the floor, a hair above it so the two never flicker (at least 1.5 cm).
  for (const [x, z, turn] of [[-6.6, 55.1, 0.4], [-6.2, 55.45, 1.3], [-1.0, 56.1, 0.9], [1.7, 55.0, 2.2], [10.7, 56.4, 0.3], [18.9, 55.0, 1.0], [19.6, 56.2, 0.2]] as const) {
    add(box(x, Y, z, 0.21, 0.016, 0.3, hm.paper, { ry: turn }));
  }
}

/** The trophy case across from the doors, a bench, the office hatch with its blind down, a mat. */
function lobby({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  const north = CORRIDOR.z0;
  const [c0, c1] = [5.9, 10.1];
  add(between(c0, c1, Y, Y + 0.75, north, north + 0.42, hm.wood));
  add(between(c0, c1, Y + 0.75, Y + 2.15, north, north + 0.36, hm.wood));
  add(quad((c0 + c1) / 2, Y + 1.45, north + 0.38, c1 - c0 - 0.1, 1.3, 'pz', hm.trophyCase, { sx: 3 }));

  // The school office's hatch: a sill, a frame, and the blind down behind it.
  const west = LOBBY.x0;
  add(quad(west + 0.02, 1.75, 60.3, 1.5, 1.0, 'px', m.interiorDark));
  add(between(west, west + 0.22, 1.18, 1.24, 59.5, 61.1, hm.wood));
  for (const z of [59.52, 61.08]) add(between(west, west + 0.06, 1.24, 2.3, z - 0.04, z + 0.04, m.interiorTrim));
  add(between(west, west + 0.06, 2.25, 2.33, 59.48, 61.12, m.interiorTrim));
  bench(add, hm, m, west + 0.27, 58.2);

  const east = LOBBY.x1;
  add(quad(east - 0.02, 1.75, 61.5, 1.9, 1.0, 'nx', hm.pinBoard));
  bench(add, hm, m, east - 0.27, 61.5);
  // Somebody's glove, on the bench by the door.
  add(between(east - 0.32, east - 0.18, Y + 0.45, Y + 0.48, 61.0, 61.12, hm.red));
  add(between(6.7, 9.3, Y, Y + 0.018, 61.3, 62.7, m.interiorDark));
}

function bench(add: ZoneContext['add'], hm: HallMaterials, m: ZoneContext['materials'], x: number, z: number): void {
  add(between(x - 0.2, x + 0.2, Y + 0.4, Y + 0.45, z - 0.8, z + 0.8, hm.wood));
  for (const dz of [-0.65, 0.65]) add(between(x - 0.16, x + 0.16, Y, Y + 0.4, z + dz - 0.03, z + dz + 0.03, m.interiorTrim));
}

/** Two rows of three and more, facing west. Chairs are up on the desks for the cleaner, all but one. */
function pupilsDesks({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  const { xs, zs, width, depth, height } = DESKS;
  const top = Y + height;
  xs.forEach((x, row) => {
    zs.forEach((z, column) => {
      add(between(x - depth / 2, x + depth / 2, top - 0.04, top, z - width / 2, z + width / 2, hm.wood));
      add(between(x - depth / 2 + 0.03, x + depth / 2 - 0.05, top - 0.16, top - 0.04, z - width / 2 + 0.05, z + width / 2 - 0.05, m.interiorDark));
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const [lx, lz] = [x + sx * (depth / 2 - 0.03), z + sz * (width / 2 - 0.03)];
        add(between(lx - 0.015, lx + 0.015, Y, top - 0.04, lz - 0.015, lz + 0.015, m.interiorTrim));
      }
      const down = row === CHAIR_LEFT_DOWN.row && column === CHAIR_LEFT_DOWN.column;
      if (down) chair(add, hm, m, x + 0.62, z + 0.06, false);
      else chair(add, hm, m, x + 0.06, z, true);
      if (down) {
        // An open exercise book and a pencil.
        add(box(x - 0.02, top, z, 0.24, 0.012, 0.36, hm.paper, { ry: 0.12 }));
        add(box(x + 0.02, top + 0.012, z + 0.03, 0.015, 0.012, 0.16, hm.red, { ry: 0.7 }));
      }
    });
  });
}

/** A pupil's chair with its back to the east, or upside down on a desk, its back hanging off. */
function chair(add: ZoneContext['add'], hm: HallMaterials, m: ZoneContext['materials'], x: number, z: number, onDesk: boolean): void {
  const seat = 0.44;
  const [turnedFrom, up] = onDesk ? [Y + DESKS.height + seat, -1] : [Y, 1];
  const part = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, material: BoxMaterial) => {
    const [a, b] = [turnedFrom + up * y0, turnedFrom + up * y1];
    add(between(x + x0, x + x1, Math.min(a, b), Math.max(a, b), z + z0, z + z1, material));
  };
  part(-0.19, 0.18, seat - 0.03, seat, -0.19, 0.19, hm.blue);
  part(0.18, 0.21, seat + 0.08, seat + 0.36, -0.19, 0.19, hm.blue);
  for (const sz of [-1, 1]) {
    part(0.18, 0.2, 0, seat + 0.1, sz * 0.16 - 0.012, sz * 0.16 + 0.012, m.interiorTrim);
    part(-0.17, -0.15, 0, seat - 0.03, sz * 0.16 - 0.012, sz * 0.16 + 0.012, m.interiorTrim);
  }
}

/** The board, its ledge and a clock over it, and the teacher's desk with a mug and marking. */
function frontOfTheClass({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  const wall = CLASSROOM.x0;
  add(quad(wall + 0.03, Y + 1.5, 59.95, 2.7, 1.25, 'px', hm.blackboard, { sx: 2 }));
  add(between(wall, wall + 0.09, Y + 0.84, Y + 0.87, 58.65, 61.25, hm.wood));
  for (const z of [59.2, 59.35, 60.6]) add(between(wall + 0.03, wall + 0.05, Y + 0.87, Y + 0.89, z, z + 0.08, hm.paper));
  add(quad(wall + 0.03, 2.6, 59.95, 0.34, 0.34, 'px', m.clockFace));

  const [x0, x1, z0, z1] = [-4.75, -4.1, 59.3, 60.6];
  const top = Y + 0.76;
  add(between(x0, x1, top - 0.04, top, z0, z1, hm.wood));
  for (const z of [z0 + 0.03, z1 - 0.33]) add(between(x0 + 0.04, x1 - 0.04, Y, top - 0.04, z, z + 0.3, hm.wood));
  for (const [i, h] of [0.05, 0.04, 0.06].entries()) add(box(-4.45, top + i * 0.05, 59.6, 0.22, h, 0.3, i === 1 ? hm.red : hm.paper, { ry: i * 0.15 }));
  add(cyl(-4.3, top, 60.35, 0.04, 0.1, hm.blue, 8));
}

/** A cork board, a bin and a radiator under the windows. */
function roundTheClassroom({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  const { x1, z0, z1 } = CLASSROOM;
  add(quad(-1.2, 1.75, z0 + 0.03, 2.2, 1.1, 'pz', hm.pinBoard));
  add(quad(x1 - 0.03, 1.75, 59.6, 2.2, 1.1, 'nx', hm.pinBoard));
  add(cyl(-3.55, Y, z0 + 0.28, 0.15, 0.34, m.interiorDark, 8));
  for (const [r0, r1] of [[-2.8, -1.2], [-0.4, 1.2]] as const) {
    add(between(r0, r1, Y + 0.14, Y + 0.72, z1 - 0.12, z1 - 0.03, m.interiorTrim));
    for (let x = r0 + 0.1; x < r1; x += 0.2) add(between(x - 0.012, x + 0.012, Y + 0.16, Y + 0.7, z1 - 0.135, z1 - 0.12, m.interiorDark));
  }
}
