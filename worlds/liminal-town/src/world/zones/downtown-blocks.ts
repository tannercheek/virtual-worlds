import type { Material } from 'three';
import { mulberry32 } from '../../engine/clock';
import { boxBetween as between, building, fence, ground, quad, WindowBatch, type BuildingKit } from '../kit';
import type { Rect } from '../layout';
import { glowing } from '../materials';
import { constant } from './downtown';
import type { DowntownMaterials } from './downtown-materials';
import { buildBank, buildCarPark, buildHall } from './downtown-landmarks';
import type { ZoneContext } from './zone';

/**
 * Step 4.1: downtown filled out to its bounds (SPEC §9, DESIGN §14). Shops close off both ends
 * of Main St, back alleys run behind both rows, and the plots behind them get workshops,
 * garages, a fenced yard, a car park, a closed bank and a hall. The prototype's own buildings
 * are untouched: everything here stands where the prototype had only grass and trees.
 */

/** Where the paved back alleys run: asphalt at the prototype alley's height. */
export const BACK_ALLEYS: readonly Rect[] = [
  // Behind the shops west of Elm St, from the corner to Elm's sidewalk.
  { x0: -89.5, x1: -43, z0: -24.5, z1: -21.2 },
  // Behind the brick shop and the laundromat, to the pocket at the end of the old alley.
  { x0: -29, x1: -6, z0: -23, z1: -19.2 },
  // Behind the warehouse row, past the vacant lot, to the east edge of downtown.
  { x0: 2, x1: 89.5, z0: -25.8, z1: -23.2 },
  // The passage between two shops, from Main St to that alley.
  { x0: 66, x1: 70, z0: -23.2, z1: -7 },
  // Behind the south row, from Elm St to the diner's lot.
  { x0: -29, x1: 6, z0: 19.2, z1: 23 },
  { x0: -6, x1: 6, z0: 17, z1: 19.2 },
];

/** Gravel between a row's backs and its alley. */
const BACKYARDS: readonly Rect[] = [
  { x0: 2, x1: 16, z0: -23.2, z1: -21 },
  { x0: 40, x1: 66, z0: -23.2, z1: -19 },
  { x0: 70, x1: 89.5, z0: -23.2, z1: -18 },
  { x0: -89.5, x1: -44, z0: -21.2, z1: -19 },
  { x0: -89.5, x1: -56, z0: -26, z1: -24.5 },
  { x0: -29, x1: -6, z0: -24.5, z1: -23 },
  { x0: 16, x1: 26, z0: -23.2, z1: -22 },
];

/**
 * Ground the downtown tree lines must keep off: every new building, alley, yard and lot.
 * The prototype's trees there are left out, as D23 did for its trees in Elm St.
 */
export const KEEP_CLEAR: readonly Rect[] = [
  // The sidewalk outside the laundromat. The prototype's street tree there blocked the way and
  // hid the neon sign from the best angles (D60).
  { x0: -18, x1: -6, z0: -7, z1: -4 },
  ...BACK_ALLEYS,
  ...BACKYARDS,
  { x0: -90, x1: -79, z0: -20, z1: -6 },
  { x0: 83, x1: 90, z0: -20, z1: -6 },
  { x0: -90, x1: -77, z0: 6, z1: 20 },
  { x0: 79, x1: 90, z0: 6, z1: 20 },
  // The rear plots, north.
  { x0: -88, x1: -44, z0: -40, z1: -24 },
  { x0: -30, x1: -5, z0: -40, z1: -23 },
  { x0: 1, x1: 15.5, z0: -40, z1: -25 },
  { x0: 27, x1: 89.5, z0: -40, z1: -25 },
  // The rear plots, south: the car park, the hall, the store, the bank and its yard.
  { x0: -90, x1: -42, z0: 19, z1: 40 },
  { x0: -29, x1: 6, z0: 23, z1: 40 },
  { x0: 61, x1: 81, z0: 6, z1: 36 },
];

/** Builds everything step 4.1 adds. Its own random sequences, so the prototype's stay as they were. */
export function buildDowntownBlocks(ctx: ZoneContext, dm: DowntownMaterials): void {
  const m = ctx.materials;
  const windows = new WindowBatch(mulberry32(4110));
  const kit: BuildingKit = {
    windows,
    rng: mulberry32(4111),
    materials: { trim: m.trim, roof: m.gravel, shutter: m.shutter, airConditioner: m.metal },
  };

  alleys(ctx);
  mainStreetEnds(ctx, kit);
  northRear(ctx, kit);
  southRear(ctx, kit);
  buildBank(ctx, dm, windows);
  buildHall(ctx, dm);
  buildCarPark(ctx);
  ctx.add(windows.build(m.windows));
}

function alleys({ add, materials: m }: ZoneContext): void {
  for (const { x0, x1, z0, z1 } of BACK_ALLEYS) add(ground(x0, x1, z0, z1, 0.03, m.asphalt, 1.5));
  for (const { x0, x1, z0, z1 } of BACKYARDS) add(ground(x0, x1, z0, z1, 0.02, m.gravel, 1.5));
  // The vacant lot is fenced at the back too, now an alley runs past it.
  add(fence(21, 1.1, -22.2, 10, 2.2, 'nz', m.chainLink, { sx: 5, sy: 2 }));
}

/** Shops at the four corners where Main St leaves downtown. */
function mainStreetEnds({ add, materials: m }: ZoneContext, kit: BuildingKit): void {
  add(building(kit, -89.5, -80, -7, 12, 4.6, m.brownBrick, { side: 1, floors: 1, shutter: true }));
  add(building(kit, 84, 89.5, -7, 11, 7.4, m.redBrick, { side: 1, floors: 2 }));
  add(building(kit, -89.5, -78, 7, 12, 6.6, m.redBrick, { side: -1, floors: 2, ac: true }));
  add(building(kit, 80.5, 89.5, 7, 11, 4.4, m.warmStucco, { side: -1, floors: 1, shutter: true }));
}

/** The backs of the north row: garages, a workshop, a store, a yard, all facing their alleys. */
function northRear(ctx: ZoneContext, kit: BuildingKit): void {
  const { add, materials: m } = ctx;
  const flatRoof = (wall: Material) => [wall, wall, m.gravel, wall, wall, wall] as const;

  // A row of lock-up garages off the west alley, their doors facing it.
  add(between(-86, -58, 0, 3.2, -37, -26, flatRoof(m.brownBrick)));
  add(between(-86.05, -57.95, 3.0, 3.35, -26.3, -25.95, m.trim));
  for (let i = 0; i < 7; i++) {
    add(quad(-84 + i * 4, 1.25, -25.98, 2.6, 2.3, 'pz', m.shutter, { meters: true, sx: 2, sy: 2 }));
  }
  // A fenced compound beside them, gate left open.
  add(fence(-53.5, 1.0, -26.6, 5, 2.0, 'pz', m.chainLink, { sx: 3, sy: 2 }));
  add(fence(-45.5, 1.0, -26.6, 3, 2.0, 'pz', m.chainLink, { sx: 2, sy: 2 }));
  add(fence(-56, 1.0, -32.5, 11.8, 2.0, 'nx', m.chainLink, { sx: 6, sy: 2 }));
  add(fence(-50, 1.0, -38.4, 12, 2.0, 'pz', m.chainLink, { sx: 6, sy: 2 }));
  add(ground(-56, -44, -38.4, -26.6, 0.02, m.gravel, 1.5));

  // East of Elm: a two-storey back building and a low store, fronts on the alley.
  add(building(kit, -29, -17, -24.5, 13.5, 6.8, m.brownBrick, { side: 1, floors: 2, store: false, ac: true }));
  add(building(kit, -15.5, -6.5, -24.5, 11.5, 4.2, m.warmStucco, { side: 1, floors: 1, shutter: true }));
  backDoorBulb(ctx, -23, -24.5);

  // Behind the warehouse row: a workshop, a two-storey brick block, a tin shed and a yard.
  add(building(kit, 2.5, 14.5, -26.3, 11, 5, m.redBrick, { side: 1, floors: 1, shutter: true }));
  add(building(kit, 28, 44, -26.3, 12.5, 6.6, m.brownBrick, { side: 1, floors: 2, store: false, ac: true }));
  add(between(46, 60, 0, 4.2, -36, -26.3, flatRoof(m.corrugated)));
  add(quad(53, 1.6, -26.28, 4.4, 3.2, 'pz', m.shutter, { meters: true, sx: 3, sy: 2 }));
  add(quad(48.5, 1.15, -26.28, 1, 2.1, 'pz', m.doorway));
  add(fence(70, 1.0, -26.6, 12, 2.0, 'pz', m.chainLink, { sx: 6, sy: 2 }));
  add(fence(83.5, 1.0, -26.6, 9, 2.0, 'pz', m.chainLink, { sx: 4, sy: 2 }));
  add(fence(88, 1.0, -32.7, 12.2, 2.0, 'nx', m.chainLink, { sx: 6, sy: 2 }));
  add(fence(75, 1.0, -38.8, 26, 2.0, 'pz', m.chainLink, { sx: 12, sy: 2 }));
  add(ground(62, 88, -38.8, -26.6, 0.02, m.gravel, 1.5));
  const van = ctx.props.place('van', { x: 79.5, z: -32.5, turn: 0.15, seed: 2 });
  add(van);
  // Stacked pallets in the yard.
  for (const [x, z, high] of [[66, -36.4, 3], [67.4, -36.4, 2], [66.7, -34.9, 1]] as const) {
    for (let level = 0; level < high; level++) {
      add(between(x - 0.6, x + 0.6, 0.02 + level * 0.15, 0.15 + level * 0.15, z - 0.5, z + 0.5, m.wood));
    }
  }
  ctx.add(ctx.props.place('dumpster', { x: 57.5, z: -24.7, seed: 4 }));

  // A bare bulb over the brick block's back door, lighting the alley.
  backDoorBulb(ctx, 36, -26.3);
}

/** Behind the south row: a lock-up store on the alley and the houses' back fences. */
function southRear(ctx: ZoneContext, kit: BuildingKit): void {
  const { add, materials: m } = ctx;
  add(building(kit, -10, 4, 25, 10.5, 4.4, m.brownBrick, { side: -1, floors: 1, shutter: true }));
  // Back fences across the two houses' yards (downtown.ts), with a gap for a gate.
  for (const x of [20, 24, 28, 36, 40]) add(ctx.props.place('wood-fence', { x, z: 32, seed: x }));
  ctx.add(ctx.props.place('dumpster', { x: -20, z: 20.2, turn: Math.PI, seed: 2 }));
  // The bank's yard, fenced, behind it.
  add(ground(63, 79, 23, 34, 0.02, m.gravel, 1.5));
  add(fence(71, 1.0, 34, 16, 2.0, 'nz', m.chainLink, { sx: 8, sy: 2 }));
  add(fence(79, 1.0, 28.5, 11, 2.0, 'px', m.chainLink, { sx: 5, sy: 2 }));
}

/** A bulb on a wall at `wallZ` facing south, over a door. Mercury-pale, like the warehouse's. */
function backDoorBulb(ctx: ZoneContext, x: number, wallZ: number): void {
  const { params } = ctx;
  ctx.add(quad(x, 1.15, wallZ + 0.02, 1, 2.1, 'pz', ctx.materials.doorway));
  const bulb = glowing.bareBulb();
  ctx.add(between(x - 0.15, x + 0.15, 2.6, 2.8, wallZ, wallZ + 0.25, bulb));
  const on = () => 0.95 * params.lamp;
  ctx.lights.glow(bulb, (_, out) => out.setRGB(0.85, 1, 0.8).multiplyScalar(on() * 1.1));
  ctx.lights.add({ kind: 'bulb', pos: [x, 2.45, wallZ + 0.6], range: 8, color: constant(0.8, 1, 0.75), intensity: on });
}
