import { ConeGeometry, Mesh } from 'three';
import { boxBetween as between, gable, ground, quad, type WindowBatch } from '../kit';
import { KERB_HEIGHT } from '../layout';
import type { DowntownMaterials } from './downtown-materials';
import type { ZoneContext } from './zone';

/**
 * Step 4.1's three new landmarks downtown: the closed bank on Main St, the hall on Elm St and
 * the car park behind the shops west of Elm (DESIGN §14; the car park follows ref 3).
 */

/** The bank's front steps start at the sidewalk's edge, z = 7. */
export const BANK = { x0: 63, x1: 79, front: 9.6, back: 23, height: 8.6 } as const;

/**
 * A closed bank-style building with no name: a stone hall behind a portico of four square
 * columns, its doors shuttered, barred windows dark, and FOR LEASE in one of them.
 */
export function buildBank(ctx: ZoneContext, dm: DowntownMaterials, windows: WindowBatch): void {
  const { add, materials: m } = ctx;
  const { x0, x1, front, back, height } = BANK;
  const stone = dm.stone;
  add(between(x0, x1, 0, height, front, back, [stone, stone, m.gravel, stone, stone, stone]));
  add(between(x0 - 0.1, x1 + 0.1, height - 0.2, height + 0.25, front - 0.1, back + 0.1, m.trim));

  // Three steps up from the sidewalk to the portico floor.
  const steps = [7.0, 7.45, 7.9] as const;
  steps.forEach((z, i) => {
    add(between(x0 + 0.5, x1 - 0.5, 0, KERB_HEIGHT + 0.15 * (i + 1), z, front, dm.dressedStone));
  });
  const floor = KERB_HEIGHT + 0.45;

  // Four square columns with plain bases and caps, and the blank band over them.
  for (const x of [65.2, 69.4, 72.6, 76.8]) {
    add(between(x - 0.45, x + 0.45, floor, floor + 0.3, 8.15, 9.35, dm.dressedStone));
    add(between(x - 0.35, x + 0.35, floor + 0.3, 6.5, 8.25, 9.25, dm.dressedStone));
    add(between(x - 0.48, x + 0.48, 6.5, 6.75, 8.12, 9.38, dm.dressedStone));
  }
  add(between(x0 + 0.3, x1 - 0.3, 6.75, 7.7, 7.95, front, dm.dressedStone));
  add(between(x0 + 0.1, x1 - 0.1, 7.7, 8.0, 7.75, front, m.trim));

  // The doors, behind a pulled-down shutter, and a dark fanlight over them.
  add(quad(71, floor + 1.45, front - 0.02, 2.4, 2.9, 'nz', m.shutter, { meters: true, sx: 2, sy: 2 }));
  add(quad(71, floor + 3.45, front - 0.02, 2.4, 0.9, 'nz', m.carGlass));
  add(between(69.7, 72.3, floor + 2.9, floor + 3.0, front - 0.12, front, m.trim));
  // Tall windows between the outer columns, dark glass behind bars.
  for (const x of [67.3, 74.7]) {
    add(quad(x, floor + 2.4, front - 0.02, 1.5, 3.4, 'nz', m.carGlass));
    add(between(x - 0.85, x + 0.85, floor + 0.6, floor + 0.7, front - 0.25, front, dm.dressedStone));
    for (let bar = -2; bar <= 2; bar++) {
      const bx = x + bar * 0.3;
      add(between(bx - 0.025, bx + 0.025, floor + 0.7, floor + 4.1, front - 0.12, front - 0.07, m.darkMetal));
    }
  }
  add(quad(74.7, floor + 1.9, front - 0.04, 0.8, 0.4, 'nz', m.leaseSign));
  // Main St's next streetlight, on the bank's side, so its front stands in a pool of sodium.
  add(ctx.props.place('cobra-lamp', { x: 71, z: 3.75, turn: Math.PI }));
  // Tall windows down its sides, never lit: the place is shut.
  for (const z of [13, 17, 21]) {
    windows.add(x0, 3.4, z, 1.2, 2.8, 'nx', 1, 2, false);
    windows.add(x1, 3.4, z, 1.2, 2.8, 'px', 1, 2, false);
  }
}

/** The hall: a long gabled room facing Elm St, with a square tower and its door at the west end. */
export const HALL = { x0: -26.5, x1: -12.5, z0: 25.5, z1: 35.5, wall: 5.2, rise: 4.4 } as const;
const TOWER = { x0: -29, x1: -26, z0: 29, z1: 32, top: 11.2 } as const;

/**
 * A church-like hall without any symbols: beige clapboard, a steep shingle roof, tall plain
 * windows in lead, and a square tower with open louvres and a plain pyramid cap. One window
 * glows faintly, as if a light was left on at the back.
 */
export function buildHall(ctx: ZoneContext, dm: DowntownMaterials): void {
  const { add, materials: m } = ctx;
  const { x0, x1, z0, z1, wall, rise } = HALL;
  const siding = m.beigeSiding;

  add(ground(-29, -10, 23.2, 40, 0.08, m.grass, 1.5));
  add(between(x0, x1, 0, wall, z0, z1, siding));
  add(gable(x0, x1, z0, z1, wall, rise, m.shingles, 0.5));
  add(between(x0 - 0.05, x1 + 0.05, wall - 0.25, wall, z0 - 0.08, z1 + 0.08, m.trim));
  for (let i = 0; i < 4; i++) {
    const x = x0 + 2.2 + i * 3.2;
    add(quad(x, 2.9, z0 - 0.02, 1.0, 3.0, 'nz', dm.hallWindow));
    if (i !== 2) add(quad(x, 2.9, z1 + 0.02, 1.0, 3.0, 'pz', dm.hallWindow));
  }
  // The one left lit: a faint warm glow on the south side, at the back.
  const lit = dm.litHallWindow;
  add(quad(x0 + 2.2 + 2 * 3.2, 2.9, z1 + 0.02, 1.0, 3.0, 'pz', lit));
  ctx.lights.glow(lit, (_, out) => out.setRGB(1, 0.78, 0.56).multiplyScalar(1.1 * ctx.params.interior));
  add(quad(x1 + 0.02, 4.2, (z0 + z1) / 2, 0.9, 1.4, 'px', dm.hallWindow));

  // The tower, its louvred belfry and its cap.
  const t = TOWER;
  add(between(t.x0, t.x1, 0, t.top, t.z0, t.z1, siding));
  add(between(t.x0 - 0.1, t.x1 + 0.1, 7.6, 7.8, t.z0 - 0.1, t.z1 + 0.1, m.trim));
  add(between(t.x0 - 0.1, t.x1 + 0.1, t.top - 0.2, t.top, t.z0 - 0.1, t.z1 + 0.1, m.trim));
  const [cx, cz] = [(t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2];
  add(quad(t.x0 - 0.02, 9.3, cz, 1.4, 2.0, 'nx', m.doorway));
  add(quad(t.x1 + 0.02, 9.3, cz, 1.4, 2.0, 'px', m.doorway));
  add(quad(cx, 9.3, t.z0 - 0.02, 1.4, 2.0, 'nz', m.doorway));
  add(quad(cx, 9.3, t.z1 + 0.02, 1.4, 2.0, 'pz', m.doorway));
  // Four sides make a pyramid: a cone turned so its edges meet the tower's corners.
  const capHeight = 2.6;
  const cap = new Mesh(new ConeGeometry((t.x1 - t.x0 + 0.5) / Math.SQRT2, capHeight, 4, 1), m.shingles);
  cap.position.set(cx, t.top + capHeight / 2, cz);
  cap.rotation.y = Math.PI / 4;
  add(cap);

  // Double doors in the tower's west face, up two steps, under a porch light.
  add(between(t.x0 - 0.9, t.x0, KERB_HEIGHT, KERB_HEIGHT + 0.15, t.z0 + 0.2, t.z1 - 0.2, m.trim));
  add(between(t.x0 - 0.45, t.x0, KERB_HEIGHT + 0.15, KERB_HEIGHT + 0.3, t.z0 + 0.3, t.z1 - 0.3, m.trim));
  add(quad(t.x0 - 0.02, KERB_HEIGHT + 0.3 + 1.25, cz, 1.6, 2.5, 'nx', m.doorway));
  add(quad(t.x0 - 0.02, KERB_HEIGHT + 0.3 + 2.75, cz, 1.6, 0.5, 'nx', m.carGlass));
  add(ctx.props.place('porch-light', { x: t.x0 - 0.1, z: cz + 1.15, y: 2.75, turn: -Math.PI / 2 }));
  // A streetlight on Elm St's sidewalk in front, leaning out over the road.
  add(ctx.props.place('cobra-lamp', { x: -31.3, z: 26, turn: -Math.PI / 2 }));
}

/** The car park behind the shops west of Elm St, entered from Elm. */
export const CAR_PARK = { x0: -84, x1: -46, z0: 22, z1: 39 } as const;

/**
 * Ref 3's car park: faded bays on old asphalt, a brick wall with a painted stripe along two
 * sides, one sodium lamp, two parked cars.
 */
export function buildCarPark(ctx: ZoneContext): void {
  const { add, materials: m } = ctx;
  const { x0, x1, z0, z1 } = CAR_PARK;
  const top = KERB_HEIGHT;
  // Gravel between the shops' backs and the lot.
  add(ground(-89.5, -44, 19, z0, 0.02, m.gravel, 1.5));
  add(between(x0, x1, 0, top, z0, z1, m.parkingLot, { seg: 1.5 }));
  // The way in from Elm St, level with its sidewalk.
  add(between(x1, -43, 0, top, 26.5, 33, m.parkingLot, { seg: 1.5 }));

  // A row of bays along the west wall, cars nose out, then two rows facing across an aisle.
  const bayWest = x0 + 5.6;
  for (let z = z0 + 1; z <= z1 - 1; z += 2.5) {
    add(ground(x0 + 0.3, bayWest, z - 0.05, z + 0.05, top + 0.015, m.whitePaint, 1));
  }
  for (let x = bayWest + 3.5; x <= x1 - 2; x += 2.5) {
    add(ground(x - 0.05, x + 0.05, z0 + 0.6, z0 + 5.6, top + 0.015, m.whitePaint, 1));
    add(ground(x - 0.05, x + 0.05, z1 - 5.6, z1 - 0.3, top + 0.015, m.whitePaint, 1));
  }

  // The back of a tall brick building along the west side, with two painted bands high up, as
  // in ref 3, and a low brick wall along the south side.
  add(between(x0 - 6, x0, 0, 5.4, z0, z1 + 0.5, [m.redBrick, m.redBrick, m.gravel, m.redBrick, m.redBrick, m.redBrick]));
  add(between(x0 - 6.05, x0 + 0.05, 5.2, 5.6, z0 - 0.05, z1 + 0.55, m.trim));
  add(quad(x0 + 0.015, 3.55, (z0 + z1) / 2, z1 - z0, 0.5, 'px', m.paintedRed, { meters: true, sx: 10, sy: 1 }));
  add(quad(x0 + 0.015, 2.95, (z0 + z1) / 2, z1 - z0, 0.22, 'px', m.yellowPaint, { meters: true, sx: 10, sy: 1 }));
  add(between(x0, x1, 0, 2.2, z1, z1 + 0.5, m.redBrick));
  add(between(x0, x1, 2.2, 2.32, z1 - 0.02, z1 + 0.55, m.trim));

  // One lamp at the back, facing in over the lot.
  add(ctx.props.place('cobra-lamp', { x: -77, z: 37.9, turn: Math.PI }));
  // The old saloon against the wall, nose out, under the lamp: ref 3's car.
  add(ctx.props.place('sedan', { x: x0 + 2.75, z: z0 + 9.75, turn: Math.PI / 2 + 0.03, seed: 3 }));
  add(ctx.props.place('suv', { x: -53.65, z: 25.2, turn: Math.PI - 0.03, seed: 5 }));
}
