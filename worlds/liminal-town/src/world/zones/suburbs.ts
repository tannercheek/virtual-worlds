import { Color, Group, type Material } from 'three';
import { mulberry32 } from '../../engine/clock';
import { boxBetween as between, box, ground, WindowBatch, WireSet, type WindowTint } from '../kit';
import { pineGrove } from '../forest';
import { distanceToRect } from '../layout';
import { bar, ring } from '../props/shapes';
import { broadleafCrowns } from './park-plants';
import { buildHouse } from './suburbs-houses';
import {
  BIKE,
  CARS,
  CIRCLE_LAMP,
  DRIVE_Y,
  HOOP,
  HOOP_HOUSE,
  HOUSES,
  LAWN_Y,
  MAIN_LAMPS,
  POLES,
  POLE_Z,
  SUBURBS_BOUNDS,
  TREES,
  TURN,
  driveway,
  frontWalk,
  house,
  spans,
  toWorld,
  type House,
} from './suburbs-layout';
import { createSuburbsMaterials, type SuburbsMaterials } from './suburbs-materials';
import type { ZoneContext } from './zone';

/**
 * The suburbs east of downtown (step 4.6, DESIGN §14, SPEC §9): houses on both sides of Main
 * St and down Maple Ct to its turning circle, each with its lawn, drive, front walk, mailbox
 * and fenced back yard, yard trees, a few cars in drives, and pines thick at the plot's edges.
 * Lights are few: cobra lamps on Main St, one streetlight over the turning circle (the hero),
 * a porch lamp on every few houses, one TV's blue in a window, and the hoop house's garage,
 * stuck half open with its light on. Where everything stands is in `suburbs-layout.ts`.
 */

/** Lit windows here are lamplight: the one TV is a window of its own, which flickers. */
const HOUSE_TINTS: readonly WindowTint[] = [
  [1.15, 0.82, 0.5],
  [1.1, 0.9, 0.62],
];
const WINDOW_SEED = 4602;
const DETAIL_SEED = 4603;

/**
 * Beyond this many metres the suburbs are drawn not at all, as the apartments and the park
 * (D49): even the thinnest fog the slider allows has taken all but a hundredth of a step there.
 */
export const SUBURBS_REACH = 260;

export function suburbsInReach(camera: { x: number; z: number }): boolean {
  return distanceToRect(camera.x, camera.z, SUBURBS_BOUNDS) < SUBURBS_REACH;
}

export function buildSuburbs(ctx: ZoneContext): void {
  const sm = createSuburbsMaterials(ctx.textures);
  const { x0, x1, z0, z1 } = SUBURBS_BOUNDS;
  ctx.add(ground(x0, x1, z0, z1, LAWN_Y, ctx.materials.grass, 2));
  const windows = new WindowBatch(mulberry32(WINDOW_SEED), HOUSE_TINTS);
  const rng = mulberry32(DETAIL_SEED);
  for (const h of HOUSES) {
    ctx.add(buildHouse(ctx, sm, windows, h, rng));
    yard(ctx, h);
  }
  ctx.add(windows.build(ctx.materials.windows));
  const warm = new Color('#ffc890');
  ctx.lights.glow(sm.porchLens, (_t01, out) => out.copy(warm).multiplyScalar(1.1 * ctx.params.lamp));
  heroYard(ctx);
  streetlights(ctx);
  powerLine(ctx, sm);
  parkedCars(ctx);
  trees(ctx, sm);
}

/* ---------------------------------------------------------------- yards */

/** Front fences, by lot: picket, chain-link or a hedge. The rest are open lawn to the sidewalk. */
const FRONT_FENCES: Partial<Record<string, 'picket-fence' | 'chain-link-fence' | 'hedge'>> = {
  n2: 'picket-fence',
  n4: 'hedge',
  n7: 'chain-link-fence',
  s2: 'picket-fence',
  s6: 'hedge',
  w1: 'picket-fence',
  e1: 'chain-link-fence',
  e3: 'hedge',
};

/** The drive and front walk, the mailbox by the sidewalk, and the board fences round the back yard. */
function yard(ctx: ZoneContext, h: House): void {
  const { add, materials: m, props } = ctx;
  const drive = driveway(h);
  if (drive) add(ground(drive.x0, drive.x1, drive.z0, drive.z1, DRIVE_Y, m.concrete, 1));
  const walk = frontWalk(h);
  add(ground(walk.x0, walk.x1, walk.z0, walk.z1, DRIVE_Y, m.concrete, 1));

  const { garage, door } = spans(h);
  const turn = TURN[h.facing];
  // The mailbox beside the drive, or the walk where there's no drive, just inside the lot.
  const by = garage ? (h.garage === 1 ? garage.x1 + 0.4 : garage.x0 - 0.4) : door + 1.1;
  const [mx, mz] = toWorld(h, by, h.setback - 0.45);
  add(props.place('mailbox-post', { x: mx, z: mz, y: LAWN_Y, turn }));

  frontFence(ctx, h);
  backFences(ctx, h);
}

/** 4 m runs along the front of the lot, broken for the drive and the walk. */
function frontFence({ add, props }: ZoneContext, h: House): void {
  const kind = FRONT_FENCES[h.id];
  if (!kind) return;
  const run = kind === 'hedge' ? 3.16 : 4.02;
  const { garage, door } = spans(h);
  const gaps: [number, number][] = [[door - 0.9, door + 0.9]];
  if (garage) gaps.push([garage.x0 + 0.1, garage.x1 - 0.1]);
  const half = h.lotWidth / 2 - 0.3;
  const lz = h.setback - 0.35;
  let seed = h.id.charCodeAt(1) * 7;
  for (let from = -half; from + run <= half + 0.01; ) {
    const blocked = gaps.find(([g0, g1]) => from < g1 && from + run > g0);
    if (blocked) {
      from = blocked[1];
      continue;
    }
    const [x, z] = toWorld(h, from + run / 2, lz);
    add(props.place(kind, { x, z, y: LAWN_Y, turn: TURN[h.facing], seed: seed++ }));
    from += run;
  }
}

/**
 * Board fences: down each side of the back yard from the house's back corners, and across the
 * back. Next-door lots share a side, so a lot builds its −x side only when no lot's +x side
 * already runs along the same line.
 */
function backFences({ add, materials: m }: ZoneContext, h: House): void {
  const half = h.lotWidth / 2;
  const back = -(h.lotDepth - h.setback);
  const behind = -h.depth - 0.5;
  const panel = (a: [number, number], b: [number, number]) => {
    const [ax, az] = toWorld(h, a[0], a[1]);
    const [bx, bz] = toWorld(h, b[0], b[1]);
    const length = Math.hypot(bx - ax, bz - az);
    const turn = -Math.atan2(bz - az, bx - ax);
    add(box((ax + bx) / 2, LAWN_Y, (az + bz) / 2, length, 1.75, 0.06, m.wood, { ry: turn }));
    add(box((ax + bx) / 2, LAWN_Y + 1.75, (az + bz) / 2, length, 0.08, 0.12, m.wood, { ry: turn }));
  };
  panel([half - 0.1, behind], [half - 0.1, back + 0.1]);
  if (!HOUSES.some((other) => other !== h && nextDoor(other, h))) panel([-half + 0.1, behind], [-half + 0.1, back + 0.1]);
  panel([-half + 0.1, back + 0.1], [half - 0.1, back + 0.1]);
}

/** Whether `west`'s +x side is `east`'s −x side: their lots' front corners meet. */
function nextDoor(west: House, east: House): boolean {
  const [ax, az] = toWorld(west, west.lotWidth / 2, west.setback);
  const [bx, bz] = toWorld(east, -east.lotWidth / 2, east.setback);
  return Math.hypot(ax - bx, az - bz) < 0.5;
}

/* ---------------------------------------------------------------- the hero yard */

/** The hoop by the hoop house's drive and the kid's bike dropped on the lawn. Its garage is in `suburbs-houses.ts`. */
function heroYard(ctx: ZoneContext): void {
  const h = house(HOOP_HOUSE);
  const [hx, hz] = toWorld(h, HOOP.lx, HOOP.lz);
  // Facing across the drive.
  ctx.add(ctx.props.place('basketball-hoop', { x: hx, z: hz, y: LAWN_Y, turn: TURN[h.facing] + Math.PI / 2 }));
  const bike = kidsBike(ctx.materials);
  const [bx, bz] = toWorld(h, BIKE.lx, BIKE.lz);
  bike.position.set(bx, LAWN_Y, bz);
  bike.rotation.y = TURN[h.facing] + BIKE.turn;
  ctx.add(bike);
}

/** A small bike lying on its side in the grass: two flat wheels, a frame, a seat and bars. */
function kidsBike(m: ZoneContext['materials']): Group {
  const g = new Group();
  g.name = 'kids-bike';
  const y = 0.05;
  for (const z of [-0.42, 0.42]) {
    g.add(...ring(0, y, z, 0.25, 0.04, m.tire, 8));
    g.add(box(0, y - 0.02, z, 0.05, 0.05, 0.05, m.metal));
  }
  const paint = m.paintedBlue;
  g.add(bar([0, y + 0.03, -0.42], [0.02, y + 0.06, 0.05], 0.045, paint));
  g.add(bar([0.02, y + 0.06, 0.05], [0, y + 0.03, 0.42], 0.045, paint));
  g.add(bar([0.02, y + 0.06, 0.05], [0.05, y + 0.07, -0.18], 0.04, paint));
  g.add(box(0.05, y + 0.05, -0.22, 0.12, 0.05, 0.2, m.tire));
  g.add(bar([0, y + 0.06, 0.42], [-0.05, y + 0.08, 0.5], 0.035, paint));
  g.add(bar([-0.3, y + 0.08, 0.5], [0.22, y + 0.08, 0.5], 0.03, m.darkMetal));
  return g;
}

/* ---------------------------------------------------------------- lamps, poles, cars, trees */

/** Cobra lamps on Main St with their heads over the road, and the one over the turning circle. */
function streetlights({ add, props }: ZoneContext): void {
  for (const { x, side } of MAIN_LAMPS) {
    // The prop's pole is 0.85 m behind its middle: the pole stands on the sidewalk at ±4.6.
    const z = side > 0 ? 4.6 - 0.85 : -4.6 + 0.85;
    add(props.place('cobra-lamp', { x, z, turn: side > 0 ? Math.PI : 0 }));
  }
  const { x, z, turn } = CIRCLE_LAMP;
  add(props.place('cobra-lamp', { x: x + Math.sin(turn) * 0.85, z: z + Math.cos(turn) * 0.85, y: 0.15, turn }));
}

/** Downtown's power line, carried on along Main St's north sidewalk to the end of the suburbs. */
function powerLine({ add, materials: m }: ZoneContext, sm: SuburbsMaterials): void {
  const wires = new WireSet();
  // The first pole is downtown's; the suburbs carry the line on from it.
  for (const x of POLES.slice(1)) {
    add(box(x, 0, POLE_Z, 0.3, 8.8, 0.3, m.wood));
    add(between(x - 0.08, x + 0.08, 8.2, 8.36, POLE_Z - 1.1, POLE_Z + 1.1, m.wood));
  }
  for (let i = 0; i < POLES.length - 1; i++) {
    for (const z of [-5.4, -4.5, -3.6]) wires.span(POLES[i] ?? 0, POLES[i + 1] ?? 0, z, 8.4, 0.9);
  }
  // A transformer, as downtown has, on the pole by the corner of Maple Ct.
  add(between(179.6, 180.4, 6.4, 7.5, POLE_Z - 0.4, POLE_Z + 0.4, m.darkMetal));
  add(wires.build(sm.wires));
}

function parkedCars({ add, props }: ZoneContext): void {
  for (const { house: id, id: kind } of CARS) {
    const h = house(id);
    const { garage } = spans(h);
    if (!garage) continue;
    const [x, z] = toWorld(h, (garage.x0 + garage.x1) / 2, 3.1);
    add(props.place(kind, { x, z, y: DRIVE_Y, turn: TURN[h.facing] + Math.PI }));
  }
}

/** The yard trees' trunks, their leaves as one mesh, and every pine as another. */
function trees({ add, materials: m }: ZoneContext, sm: SuburbsMaterials): void {
  const { broadleaves, pines } = TREES;
  for (const tree of broadleaves) add(box(tree.x, LAWN_Y, tree.z, 0.26 * tree.size, 2.6 * tree.size, 0.26 * tree.size, m.bark as Material, { ry: tree.turn * Math.PI }));
  add(broadleafCrowns(broadleaves, sm.broadleaves));
  add(pineGrove(pines.map((pine) => ({ x: pine.x, z: pine.z, y: LAWN_Y - 0.15, height: pine.size, turn: pine.turn })), m.pine));
}
