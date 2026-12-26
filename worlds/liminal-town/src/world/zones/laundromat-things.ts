import { boxBetween as between, cyl, quad } from '../kit';
import type { DowntownMaterials } from './downtown-materials';
import type { ZoneContext } from './zone';

/**
 * What people left in the laundromat (step 7.7, DESIGN §12): two wheeled carts, soap and
 * folded towels, a machine with its door open and one with a note on it. Part of the room, not
 * the Clutter layer, like the diner's booths. Nothing stands within a metre of either door.
 */

/** Where the room's floor and walls are, from `laundromat.ts`. */
export interface LaundryRoom {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floor: number;
  ceiling: number;
}

/** The two carts' centres. Both are out of the approved Laundromat window shot. */
export const CARTS: readonly (readonly [x: number, z: number])[] = [[-9.7, -12.9], [-16.95, -9.5]];

export function buildLaundryThings(ctx: ZoneContext, dm: DowntownMaterials, room: LaundryRoom): void {
  for (const [x, z] of CARTS) cart(ctx, dm, x, z, room.floor);
  onTheTable(ctx, dm, room);
  onTheMachines(ctx, dm, room);
  onTheEastWall(ctx, dm, room);
  pipes(ctx, room);
  // A floor drain, and one sock somebody dropped on the way to the dryers.
  ctx.add(between(-10.65, -10.35, room.floor, room.floor + 0.015, -14.65, -14.35, ctx.materials.interiorDark));
  ctx.add(between(-11.32, -11.2, room.floor, room.floor + 0.03, -16.9, -16.64, dm.towel));
}

/** A wire basket on four castors, with a hanging rail over it. */
function cart({ add, materials: m }: ZoneContext, dm: DowntownMaterials, x: number, z: number, floor: number): void {
  const [w, d] = [0.3, 0.42];
  const bar = 0.02;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const [cx, cz] = [x + sx * (w - bar), z + sz * (d - bar)];
      add(between(cx - 0.03, cx + 0.03, floor, floor + 0.08, cz - 0.03, cz + 0.03, m.interiorDark));
      add(between(cx - bar, cx + bar, floor + 0.08, floor + 0.86, cz - bar, cz + bar, m.chrome));
    }
  }
  // The basket: a floor and open sides, so the machines show through it.
  add(between(x - w, x + w, floor + 0.38, floor + 0.41, z - d, z + d, m.chrome));
  for (const y of [0.52, 0.66, 0.84]) {
    for (const s of [-1, 1]) {
      const [ex, ez] = [x + s * (w - bar / 2), z + s * (d - bar / 2)];
      add(between(ex - bar / 2, ex + bar / 2, floor + y, floor + y + bar, z - d, z + d, m.chrome));
      add(between(x - w, x + w, floor + y, floor + y + bar, ez - bar / 2, ez + bar / 2, m.chrome));
    }
  }
  // The rail, on a post at each end.
  for (const s of [-1, 1]) {
    const cz = z + s * (d - bar);
    add(between(x - bar, x + bar, floor + 0.84, floor + 1.72, cz - bar, cz + bar, m.chrome));
  }
  add(between(x - bar, x + bar, floor + 1.68, floor + 1.72, z - d, z + d, m.chrome));
  add(between(x - 0.2, x + 0.17, floor + 0.41, floor + 0.56, z - 0.3, z + 0.08, dm.towel));
}

/** Folded towels, a bottle and a box of soap, beside the basket that was already there. */
function onTheTable({ add }: ZoneContext, dm: DowntownMaterials, room: LaundryRoom): void {
  const top = room.floor + 0.86;
  const x = room.x1 - 0.4;
  const stack = [dm.towel, dm.chairBlue, dm.towel, dm.chairGreen];
  stack.forEach((cloth, i) => {
    const y = top + i * 0.07;
    const nudge = i % 2 === 0 ? 0 : 0.02;
    add(between(x - 0.2 + nudge, x + 0.18, y, y + 0.065, -12.32, -12.0 + nudge, cloth));
  });
  add(cyl(x - 0.12, top, -14.7, 0.07, 0.24, dm.chairBlue, 6));
  add(cyl(x - 0.12, top + 0.24, -14.7, 0.035, 0.05, dm.towel, 6));
  add(between(x - 0.08, x + 0.06, top, top + 0.28, -15.16, -14.95, dm.soapBox));
}

/** A washer standing open, a bottle on the island, and a note taped to a dead dryer. */
function onTheMachines({ add, materials: m }: ZoneContext, dm: DowntownMaterials, room: LaundryRoom): void {
  const y = room.floor;
  // The west row's last washer but one: its empty drum, and the door swung out into the aisle.
  const face = room.x0 + 0.37 + 0.37;
  add(quad(face + 0.02, y + 0.37, -13.34, 0.4, 0.4, 'px', m.interiorDark));
  add(between(face, face + 0.42, y + 0.16, y + 0.58, -13.6, -13.56, dm.enamel));
  add(between(face + 0.1, face + 0.34, y + 0.25, y + 0.49, -13.62, -13.54, dm.chairBlue));
  // On the island's shelf.
  add(cyl(-12.5, y + 0.95, -13.0, 0.07, 0.24, dm.chairGreen, 6));
  add(cyl(-12.5, y + 1.19, -13.0, 0.035, 0.05, dm.towel, 6));
  add(between(-13.2, -12.98, y + 0.95, y + 1.23, -14.9, -14.76, dm.soapBox));
  // Out of use, and nobody has come to fix it.
  add(quad(-11.57, y + 1.36, room.z0 + 0.79, 0.2, 0.15, 'pz', dm.towel));
}

/** The soap machine between the folding table and the change machine, and the change machine's face. */
function onTheEastWall({ add, materials: m }: ZoneContext, dm: DowntownMaterials, room: LaundryRoom): void {
  const y = room.floor;
  add(between(room.x1 - 0.32, room.x1, y + 0.75, y + 1.75, -17.6, -16.85, m.interiorTrim));
  add(quad(room.x1 - 0.34, y + 1.25, -17.225, 0.72, 0.96, 'nx', dm.soapMachine));
  add(quad(room.x1 - 0.52, y + 0.98, -18.125, 0.7, 1.2, 'nx', dm.changeMachine));
}

/** The dryers' vent pipes, from the bulkhead up through the ceiling, either side of the clock. */
function pipes({ add, materials: m }: ZoneContext, room: LaundryRoom): void {
  const bulkhead = room.floor + 2.2;
  for (const x of [-15.8, -14.6, -11.4, -10.2]) {
    add(cyl(x, bulkhead, room.z0 + 0.4, 0.12, room.ceiling - bulkhead, m.interiorTrim, 6));
  }
}
