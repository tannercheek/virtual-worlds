import { Color, type Material } from 'three';
import { mulberry32, type Rng } from '../../engine/clock';
import { flicker } from '../../engine/lights';
import { wireMaterial } from '../../engine/special-materials';
import {
  box,
  boxBetween as between,
  building,
  cyl,
  fence,
  gable,
  ground,
  quad,
  tree,
  WindowBatch,
  WireSet,
  type BuildingKit,
} from '../kit';
import { SIDEWALK_WIDTH, ZONES, distanceToRect, distanceToRoad, type Vec2 } from '../layout';
import { glowing } from '../materials';
import { KEEP_CLEAR, buildDowntownBlocks } from './downtown-blocks';
import { createDowntownMaterials } from './downtown-materials';
import { buildLaundromat } from './laundromat';
import { treePit } from './tree-pits';
import type { ZoneContext } from './zone';

const BOUNDS = ZONES.find((zone) => zone.id === 'downtown')?.bounds;

/** The trees standing in the sidewalk, each in its own pit. */
export const STREET_TREES: readonly Vec2[] = [[-20, 5.6], [9, -5.6], [46, -5.6]];

/** Plants a tree. Tree-line trees set `clearOfStreets`; street trees stand in the sidewalk on purpose. */
type Plant = (x: number, z: number, scale: number, clearOfStreets?: boolean) => void;

/**
 * Downtown: along Main St (running east–west along x) and around the crossing with Elm St at
 * x = −36, with shops, the laundromat, the warehouse, a vacant lot, the diner's parking lot,
 * two houses, streetlights, power lines, a traffic signal and the tree lines where town ends.
 * A port of the prototype, including the order random numbers are drawn in, then step 4.1's
 * additions (`downtown-blocks.ts`, `laundromat.ts`). The streets themselves belong to the
 * whole map (`roads.ts`).
 */
export function buildDowntown(ctx: ZoneContext): void {
  const m = ctx.materials;
  // The prototype's seeds: these decide air-conditioners, tree turns and lit windows.
  const rng = mulberry32(4242);
  const windows = new WindowBatch(mulberry32(77));
  const kit: BuildingKit = {
    windows,
    rng,
    materials: { trim: m.trim, roof: m.gravel, shutter: m.shutter, airConditioner: m.metal },
  };
  const plant: Plant = (x, z, scale, clearOfStreets = false) => {
    // Drawn either way, so every other tree keeps the turn it had in the prototype.
    const turn = rng();
    // The prototype's tree lines ran on past downtown, where the forest now takes over, and
    // a few stood in Elm St, which no shot of it showed.
    const onStreet = clearOfStreets && distanceToRoad(x, z) < SIDEWALK_WIDTH + 0.5;
    // Step 4.1 built on some of the ground the tree lines stood on.
    const builtOn = KEEP_CLEAR.some((plot) => distanceToRect(x, z, plot) < 1.5);
    if (BOUNDS && distanceToRect(x, z, BOUNDS) === 0 && !onStreet && !builtOn) {
      ctx.add(tree(x, z, scale, turn, { bark: m.bark, foliage: m.foliage }));
    }
  };

  northSide(ctx, kit);
  southSide(ctx, kit);
  parkingLot(ctx);
  house(ctx, windows, 20, 29, 11, 19, m.blueSiding, true);
  house(ctx, windows, 33, 42, 11, 19, m.beigeSiding, false);
  plant(31, 9, 1.1);
  plant(18.6, 9.5, 0.9);
  streetlights(ctx);
  powerLinesAndSignal(ctx);
  streetProps(ctx);
  treeLines(plant);
  ctx.add(windows.build(m.windows));

  // Step 4.1: the laundromat's room, and everything that fills downtown out to its bounds.
  const dm = createDowntownMaterials(ctx.textures);
  for (const at of STREET_TREES) ctx.add(treePit(at, dm.soil, dm.pitEdge));
  buildLaundromat(ctx, dm);
  buildDowntownBlocks(ctx, dm);
}

/** Fronts at z = −7, facing the street. */
function northSide(ctx: ZoneContext, kit: BuildingKit): void {
  const { add, materials: m, textures } = ctx;
  const flatRoof = (wall: Material) => [wall, wall, m.gravel, wall, wall, wall] as const;
  add(building(kit, -29, -18, -7, 12, 6.6, m.redBrick, { side: 1, floors: 2, ac: true }));

  // The laundromat, a room you can walk into (laundromat.ts), with its sign outside.
  add(between(-18.05, -5.95, 4.05, 4.6, -7.3, -6.95, m.trim));
  const neon = glowing.laundryNeon(textures);
  add(quad(-12, 3.4, -6.9, 4.6, 0.86, 'pz', neon));
  add(between(-17.2, -7.6, 0.15, 0.5, -7, -6.9, m.trim));
  const neonFlicker = (t01: number) => ctx.params.signs * flicker.neon(t01, ctx.params.loop);
  ctx.lights.glow(neon, (t01, out) => out.setScalar(1.25 * neonFlicker(t01)));
  ctx.lights.add({
    kind: 'sign',
    pos: [-12.4, 1.9, -5.4],
    range: 10,
    color: constant(0.78, 0.92, 0.86),
    // The room's tubes, spilling out through the window onto the sidewalk (DESIGN §5).
    intensity: () => 1.4 * ctx.params.interior,
  });
  ctx.lights.add({
    kind: 'neon',
    pos: [-12, 3.4, -5.8],
    range: 6,
    color: constant(1, 0.3, 0.4),
    intensity: (t01) => 0.7 * neonFlicker(t01),
  });

  // The alley, with a dumpster and a fence across it.
  add(ground(-6, 2, -22, -7, 0.03, m.asphalt, 1.5));
  add(between(-4.4, -2.4, 0, 1.3, -12, -10.6, m.paintedGreen));
  add(between(-4.5, -2.3, 1.3, 1.42, -12.1, -10.5, m.darkMetal));
  add(fence(-2, 1.2, -18.5, 8, 2.4, 'pz', m.chainLink, { sx: 4, sy: 2 }));
  add(between(-6, 2, 0, 7.5, -34, -22, m.brownBrick));
  add(building(kit, 2, 16, -7, 14, 10, m.brownBrick, { side: 1, floors: 3, ac: true }));

  // The vacant lot, fenced off, with a sign.
  add(ground(16, 26, -22, -7, 0.08, m.grass, 1.5));
  add(fence(21, 1.1, -7.3, 10, 2.2, 'pz', m.chainLink, { sx: 5, sy: 2 }));
  for (const x of [16.1, 21, 25.9]) add(cyl(x, 0, -7.3, 0.05, 2.3, m.metal, 5));
  add(cyl(19, 0, -14, 0.06, 2, m.wood, 4), cyl(21, 0, -14, 0.06, 2, m.wood, 4));
  add(quad(20, 2.1, -13.93, 2.4, 1.2, 'pz', m.leaseSign));
  add(between(16, 26, 0, 6, -40, -26, m.warmStucco));

  // The warehouse, with a bare bulb over its side door.
  add(between(26, 40, 0, 5.2, -23, -7, flatRoof(m.corrugated)));
  add(quad(35, 1.8, -6.98, 4.4, 3.6, 'pz', m.shutter, { meters: true, sx: 3, sy: 3 }));
  add(quad(29, 1.15, -6.98, 1, 2.1, 'pz', m.doorway));
  const bulb = glowing.bareBulb();
  add(between(28.85, 29.15, 3.15, 3.35, -7, -6.75, bulb));

  add(building(kit, 40, 52, -7, 12, 7, m.warmStucco, { side: 1, floors: 2 }));
  add(building(kit, 52, 66, -7, 14, 9, m.redBrick, { side: 1, floors: 3, ac: true }));
  add(building(kit, 70, 84, -7, 12, 5, m.greenStucco, { side: 1, floors: 1 }));
  add(building(kit, -60, -44, -7, 14, 8, m.redBrick, { side: 1, floors: 2, ac: true }));
  add(building(kit, -80, -62, -7, 12, 5, m.warmStucco, { side: 1, floors: 1 }));

  const bulbFlicker = (t01: number) =>
    ctx.params.lamp * 0.75 * flicker.bulb(t01, ctx.params.loop, ctx.params.lampFlicker);
  ctx.lights.glow(bulb, (t01, out) => out.setRGB(0.85, 1, 0.8).multiplyScalar(bulbFlicker(t01) * 1.3));
  ctx.lights.add({
    kind: 'bulb',
    pos: [29, 3.0, -6.3],
    range: 7,
    color: constant(0.8, 1, 0.75),
    intensity: bulbFlicker,
  });
}

/** Fronts at z = 7, facing the street. The diner sits between −6 and 6. */
function southSide({ add, materials: m }: ZoneContext, kit: BuildingKit): void {
  add(building(kit, -29, -17, 7, 12, 6.8, m.redBrick, { side: -1, floors: 2, ac: true }));
  add(building(kit, -17, -6, 7, 12, 4.2, m.warmStucco, { side: -1, floors: 1, shutter: true }));
  add(building(kit, -60, -44, 7, 12, 6, m.warmStucco, { side: -1, floors: 2 }));
  add(building(kit, -78, -62, 7, 12, 9, m.brownBrick, { side: -1, floors: 3, ac: true }));
  add(building(kit, 46, 60, 7, 12, 4, m.greenStucco, { side: -1, floors: 1 }));
}

/**
 * The diner's lot, east of it, with one parked car: the imported saloon, or without its pack
 * the prototype's own boxes (SPEC §6.14).
 */
function parkingLot({ add, materials: m, models }: ZoneContext): void {
  add(between(6, 18, 0, 0.15, 7, 22, m.parkingLot, { seg: 1.5 }));
  for (const x of [8, 11, 14, 17]) add(ground(x - 0.05, x + 0.05, 13, 18, 0.165, m.whitePaint, 1));
  const car = models.place('car-sedan');
  car.position.set(12.5, 0.15, 12);
  add(car);
  add(fence(21, 1.2, 22, 10, 2.4, 'pz', m.chainLink, { sx: 5, sy: 2 }));
  add(fence(12, 1.2, 22, 12, 2.4, 'nz', m.chainLink, { sx: 5, sy: 2 }));
}

/** A one-storey house where the suburbs start, its front facing the street. */
function house(
  ctx: ZoneContext,
  windows: WindowBatch,
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  wall: Material,
  porchLight: boolean,
): void {
  const { add, materials: m } = ctx;
  const cx = (x0 + x1) / 2;
  add(ground(x0 - 2, x1 + 2, 7, z1 + 4, 0.12, m.grass, 1.5));
  add(ground(cx - 0.6, cx + 0.6, 7, z0, 0.14, m.concrete, 1));
  add(between(x0, x1, 0, 3.2, z0, z1, [wall, wall, m.gravel, wall, wall, wall]));
  add(gable(x0, x1, z0, z1, 3.2, 2.1, m.shingles));
  add(quad(cx, 1.15, z0 - 0.02, 1.0, 2.1, 'nz', m.doorway));
  windows.add(x0 + 1.8, 1.8, z0, 1.3, 1.3, 'nz');
  windows.add(x1 - 1.8, 1.8, z0, 1.3, 1.3, 'nz');
  if (!porchLight) return;
  const porch = glowing.porchLight();
  add(between(cx - 0.12, cx + 0.12, 2.35, 2.55, z0 - 0.12, z0, porch));
  ctx.lights.glow(porch, (_, out) => out.setRGB(1, 0.8, 0.55).multiplyScalar(ctx.params.lamp));
  ctx.lights.add({
    kind: 'porch',
    pos: [24.5, 2.3, 10.3],
    range: 6,
    color: constant(1, 0.78, 0.5),
    intensity: () => 0.7 * ctx.params.lamp,
  });
}

/** Cobra-head streetlights, alternating sides. The fifth one flickers. */
function streetlights(ctx: ZoneContext): void {
  const { add, materials: m, params } = ctx;
  const lampColor = new Color();
  const color = () => lampColor.set(params.lampColor);
  const lamps = [[-22, 1], [12, 1], [40, 1], [-8, -1], [22, -1], [62, -1], [-45, 1], [-28, -1]];
  lamps.forEach(([x = 0, side = 1], i) => {
    const poleZ = side > 0 ? 4.6 : -4.6;
    const headZ = poleZ - side * 1.7;
    add(box(x, 0, poleZ, 0.18, 6.2, 0.18, m.darkMetal));
    const [armFrom, armTo] = [Math.min(poleZ, headZ), Math.max(poleZ, headZ)];
    add(between(x - 0.06, x + 0.06, 6.05, 6.15, armFrom, armTo, m.darkMetal));
    const lampHead = glowing.lampHead();
    add(between(x - 0.3, x + 0.3, 5.9, 6.1, headZ - 0.18, headZ + 0.18, lampHead));
    const flickers = i === 4;
    const light = ctx.lights.add({
      kind: 'streetlight',
      pos: [x, 5.4, headZ + side * 0.1],
      range: 17,
      color,
      intensity: (t01) =>
        flickers
          ? 2.1 * params.lamp * flicker.lampDropout(t01, params.loop, params.lampFlicker)
          : 2.1 * params.lamp,
    });
    ctx.lights.link(lampHead, light, { scale: 0.75 });
  });
}

/** Wooden poles along the north kerb, three sagging wires, and the traffic signal. */
function powerLinesAndSignal(ctx: ZoneContext): void {
  const { add, materials: m, params } = ctx;
  const wires = new WireSet();
  const poles = [-70, -45, -20, 5, 30, 55, 80, 105];
  for (const x of poles) {
    add(box(x, 0, -4.5, 0.3, 8.8, 0.3, m.wood));
    add(between(x - 0.08, x + 0.08, 8.2, 8.36, -5.6, -3.4, m.wood));
  }
  // A transformer.
  add(between(29.6, 30.4, 6.4, 7.5, -4.9, -4.1, m.darkMetal));
  for (let i = 0; i < poles.length - 1; i++) {
    for (const z of [-5.4, -4.5, -3.6]) wires.span(poles[i] ?? 0, poles[i + 1] ?? 0, z, 8.4, 0.9);
  }

  // The signal hangs from a wire strung across the junction.
  add(box(-41.5, 0, -5.5, 0.22, 7.4, 0.22, m.darkMetal));
  add(box(-30.5, 0, 5.5, 0.22, 7.4, 0.22, m.darkMetal));
  wires.segment([-41.5, 7.3, -5.5], [-36, 6.95, 0], 0, 0.4);
  wires.segment([-36, 6.95, 0], [-30.5, 7.3, 5.5], 0.4, 0);
  add(between(-36.18, -35.82, 5.75, 6.85, -0.18, 0.18, m.darkMetal));
  const amber = glowing.amberLens();
  const red = glowing.redLens();
  // Amber blinks to the east and west while red faces north and south: an all-way flasher.
  for (const facing of ['px', 'nx'] as const) {
    const x = -36 + (facing === 'px' ? 0.19 : -0.19);
    add(quad(x, 6.3, 0, 0.2, 0.2, facing, amber));
    add(quad(x, 6.62, 0, 0.2, 0.2, facing, m.doorway));
    add(quad(x, 5.98, 0, 0.2, 0.2, facing, m.doorway));
  }
  for (const facing of ['pz', 'nz'] as const) {
    const z = facing === 'pz' ? 0.19 : -0.19;
    add(quad(-36, 6.62, z, 0.2, 0.2, facing, red));
    add(quad(-36, 6.3, z, 0.2, 0.2, facing, m.doorway));
    add(quad(-36, 5.98, z, 0.2, 0.2, facing, m.doorway));
  }
  add(wires.build(wireMaterial('#151515')));

  const blink = (t01: number) => flicker.blink(t01, params.loop);
  ctx.lights.glow(amber, (t01, out) => out.setRGB(1, 0.72, 0.2).multiplyScalar(blink(t01) * 1.3));
  ctx.lights.glow(red, (t01, out) => out.setRGB(1, 0.15, 0.1).multiplyScalar((1 - blink(t01)) * 1.3));
  ctx.lights.add({
    kind: 'signal',
    pos: [-36, 6.0, 0],
    range: 11,
    color: constant(1, 0.75, 0.25),
    intensity: (t01) => 0.9 * blink(t01),
  });
}

/** A hydrant, a bin, two newspaper boxes, a bench and a sign. */
function streetProps({ add, materials: m }: ZoneContext): void {
  add(cyl(-9.5, 0.15, 5.3, 0.16, 0.7, m.paintedRed, 6));
  add(cyl(5.3, 0.15, 6.4, 0.28, 0.9, m.darkMetal, 8));
  add(between(-2.9, -2.4, 0.15, 1.05, 6.2, 6.7, m.paintedBlue));
  add(between(-2.2, -1.7, 0.15, 1.0, 6.2, 6.7, m.paintedGreen));
  add(between(-26, -24, 0.55, 0.6, 6.2, 6.7, m.wood));
  for (const x of [-25.9, -24.1]) add(between(x - 0.05, x + 0.05, 0.15, 0.55, 6.3, 6.6, m.darkMetal));
  add(cyl(20, 0.15, -5.2, 0.04, 2.6, m.metal, 4));
  add(quad(20, 2.55, -5.17, 0.45, 0.6, 'pz', m.whitePaint));
}

/** Street trees, then the dark tree lines where the town ends. */
function treeLines(plant: Plant): void {
  // The one at x = −11, outside the laundromat, isn't planted (D60). Asking for it keeps the
  // turn of every tree after it.
  plant(-20, 5.6, 0.85);
  plant(-11, -5.6, 0.8);
  plant(9, -5.6, 0.75);
  plant(46, -5.6, 0.9);
  const r: Rng = mulberry32(9);
  // Each expression draws its random numbers left to right, exactly as the prototype did.
  for (let i = 0; i < 70; i++) {
    const x = -150 + r() * 300;
    const z = (r() < 0.5 ? -1 : 1) * (24 + r() * 30);
    plant(x, z, 1.2 + r() * 0.9, true);
  }
  for (let i = 0; i < 50; i++) {
    const x = (r() < 0.5 ? -1 : 1) * (88 + r() * 60);
    const z = -30 + r() * 60;
    // Not across the road. The size is only drawn when a tree is planted.
    if (Math.abs(z) > 6) plant(x, z, 1.1 + r() * 0.8, true);
  }
  for (let i = 0; i < 14; i++) plant(17 + r() * 9, -9 - r() * 10, 0.6 + r() * 0.5);
}

/** A light colour that never changes. One object, so no colour is made each frame. */
export function constant(r: number, g: number, b: number): () => Color {
  const color = new Color(r, g, b);
  return () => color;
}
