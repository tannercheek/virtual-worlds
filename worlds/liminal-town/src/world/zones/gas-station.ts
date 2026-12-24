import { Color, Mesh } from 'three';
import { flicker } from '../../engine/lights';
import { boxBetween as between, cyl, ground, quad } from '../kit';
import { glowsOf } from '../props/prop';
import { constant } from './downtown';
import { createGasMaterials } from './gas-station-materials';
import type { ZoneContext } from './zone';

/**
 * The gas station on Route 9 (step 4.2, DESIGN §14, SPEC §9): a bright island of fluorescent
 * tubes on a dark road. A deep canopy over two rows of pumps, a small store behind them with
 * its window lit, a pole sign with numbers only, an ice chest, a vending machine and a
 * payphone, all on one worn lot. The canopy has one dead tube and one that flickers.
 */

/** The lot, from the road's edge back to the fence. Asphalt, flush with Route 9. */
export const LOT = { x0: -168, x1: -132, z0: 4, z1: 44 } as const;
const LOT_Y = 0.04;
/** The concrete under the canopy, a hand higher than the asphalt. */
export const PAD = { x0: -157, x1: -143, z0: 12, z1: 22 } as const;
export const PAD_Y = 0.07;
export const CANOPY_AT = [-150, 17] as const;
/** The store's footprint and its flat roof's height. Its front faces the pumps. */
export const STORE = { x0: -164, x1: -148, z0: 30, z1: 38, top: 3.6 } as const;
/** The concrete walk along the store's front, one kerb high. */
export const WALK = { x0: -166, x1: -146, z0: 28.4, z1: 30 } as const;
export const WALK_Y = 0.15;
/** Yellow parking lines in front of the walk, 2.8 m apart: the pumps' bollard paint. */
const BAYS = { x0: -164, count: 7, pitch: 2.8, z0: 23, z1: 28 } as const;

const WINDOW = { x0: -162.8, x1: -155.4, y0: 0.6, y1: 2.8 } as const;
const DOOR = { x0: -154.8, x1: -153.0, y1: 2.3 } as const;
/** Pumps stand on two islands in each of two rows: the north row faces Route 9. */
const PUMPS = [
  { x: -153, z: 15.2, turn: Math.PI },
  { x: -147, z: 15.2, turn: Math.PI },
  { x: -153, z: 18.8, turn: 0 },
  { x: -147, z: 18.8, turn: 0 },
] as const;
/** Which of the canopy's six tubes is dead and which flickers (see `gasCanopy`'s order). */
const DEAD_TUBE = 4;
const FAILING_TUBE = 1;

/** The pole sign beside the road. */
export const POLE = { x: -135.5, z: 8.2, bottom: 3.0, width: 1.6, height: 2.4 } as const;

export function buildGasStation(ctx: ZoneContext): void {
  const gm = createGasMaterials();
  surfaces(ctx);
  canopyAndPumps(ctx);
  canopyBand(ctx, gm);
  store(ctx, gm);
  poleSign(ctx, gm);
  roadside(ctx);
}

/** The asphalt, the canopy's concrete pad, the walk and the painted bays. */
function surfaces({ add, materials: m }: ZoneContext): void {
  add(ground(LOT.x0, LOT.x1, LOT.z0, LOT.z1, LOT_Y, m.parkingLot, 2));
  add(between(PAD.x0, PAD.x1, LOT_Y - 0.01, PAD_Y, PAD.z0, PAD.z1, m.concrete));
  add(between(WALK.x0, WALK.x1, LOT_Y - 0.01, WALK_Y, WALK.z0, WALK.z1, m.concrete));
  for (let i = 0; i < BAYS.count; i++) {
    const x = BAYS.x0 + i * BAYS.pitch;
    add(ground(x - 0.06, x + 0.06, BAYS.z0, BAYS.z1, LOT_Y + 0.008, m.yellowPaint, 2));
  }
}

/** The canopy over the pumps, its tubes, and the two row of pumps under it. */
function canopyAndPumps(ctx: ZoneContext): void {
  const { params, props, lights } = ctx;
  const [cx, cz] = CANOPY_AT;
  const canopy = props.place('gas-canopy', { x: cx, z: cz });
  ctx.add(canopy);
  for (const pump of PUMPS) ctx.add(props.place('gas-pump', { ...pump, y: PAD_Y }));
  // Nothing falls under the roof (SPEC §6.5): its footprint is a dry volume.
  ctx.weather.addDryVolume([cx - 6, -1, cz - 4], [cx + 6, 5.8, cz + 4]);

  const tubes = glowsOf(canopy);
  const dead = tubes[DEAD_TUBE];
  const failing = tubes[FAILING_TUBE];
  // The dead tube is plain dull metal, so it shares a material with the rest of the lot
  // rather than costing a draw call of its own (SPEC §8). A later glow wins over the one the
  // canopy gave the failing tube.
  canopy.traverse((object) => {
    if (object instanceof Mesh && object.material === dead) object.material = ctx.materials.darkMetal;
  });
  const dip = (t01: number) => flicker.tube(t01, params.loop, params.interiorFlicker);
  const white = new Color('#d8f0e0');
  if (failing) lights.glow(failing, (t01, out) => out.copy(white).multiplyScalar(params.lamp * dip(t01)));
  // A steady wash under the whole roof, so the island reads bright from across the road.
  for (const x of [-3.5, 0, 3.5]) {
    lights.add({
      kind: 'tube',
      pos: [cx + x, 4.4, cz + 1.2],
      range: 14,
      color: constant(0.85, 0.94, 0.88),
      intensity: () => 1.3 * params.lamp,
    });
  }
  // The failing tube's own light, so the ground under it stutters with it.
  lights.add({
    kind: 'tube',
    pos: [cx, 4.5, cz - 1.6],
    range: 9,
    color: constant(0.85, 0.94, 0.88),
    intensity: (t01) => 0.6 * params.lamp * dip(t01),
  });
}

/**
 * A fluorescent strip round the bottom of the canopy's fascia (the owner's choice, step 4.2).
 * From down Route 9 the lit ceiling is lost in the fog, but a glowing edge still reads, so the
 * canopy stays the bright island DESIGN §14 asks for. It is steady: the failing tube is enough.
 */
function canopyBand(ctx: ZoneContext, gm: ReturnType<typeof createGasMaterials>): void {
  const [cx, cz] = CANOPY_AT;
  const band = gm.canopyBand;
  const [w, d, y0, y1, proud] = [6, 4, 4.8, 5.1, 0.03];
  ctx.add(between(cx - w - proud, cx + w + proud, y0, y1, cz - d - proud, cz - d + 0.01, band));
  ctx.add(between(cx - w - proud, cx + w + proud, y0, y1, cz + d - 0.01, cz + d + proud, band));
  ctx.add(between(cx - w - proud, cx - w + 0.01, y0, y1, cz - d, cz + d, band));
  ctx.add(between(cx + w - 0.01, cx + w + proud, y0, y1, cz - d, cz + d, band));
  const white = new Color('#d8f0e0');
  ctx.lights.glow(band, (_t01, out) => out.copy(white).multiplyScalar(1.6 * ctx.params.lamp));
}

/** A small store behind the pumps: pale render, a flat roof, and a lit window. */
function store(ctx: ZoneContext, gm: ReturnType<typeof createGasMaterials>): void {
  const { add, materials: m, params } = ctx;
  const { x0, x1, z0, z1, top } = STORE;
  const wall = m.dinerStucco;
  // Faces in three.js order: +x, −x, top, bottom, +z, −z.
  add(between(x0, x1, 0, top, z0, z1, [wall, wall, m.gravel, wall, wall, wall]));
  add(between(x0 - 0.1, x1 + 0.1, top, top + 0.3, z0 - 0.1, z1 + 0.1, m.trim));
  // A deep eave over the front, shading the walk.
  add(between(x0 - 0.1, x1 + 0.1, top - 0.25, top, z0 - 1.2, z0 - 0.1, m.trim));

  const front = z0 - 0.04;
  const window = quad((WINDOW.x0 + WINDOW.x1) / 2, (WINDOW.y0 + WINDOW.y1) / 2, front, WINDOW.x1 - WINDOW.x0, WINDOW.y1 - WINDOW.y0, 'nz', gm.storeWindow);
  add(window);
  // Mullions and a sill over the picture.
  for (const x of [-160.9, -159.1, -157.3]) add(between(x - 0.04, x + 0.04, WINDOW.y0, WINDOW.y1, front - 0.03, front + 0.03, m.darkMetal));
  add(between(WINDOW.x0 - 0.1, WINDOW.x1 + 0.1, WINDOW.y0 - 0.1, WINDOW.y0, front - 0.08, front + 0.02, m.trim));
  // The door: dark glass in a frame, and a push-bar.
  add(quad((DOOR.x0 + DOOR.x1) / 2, DOOR.y1 / 2, front, DOOR.x1 - DOOR.x0, DOOR.y1, 'nz', m.carGlass));
  for (const x of [DOOR.x0, DOOR.x1]) add(between(x - 0.05, x + 0.05, 0, DOOR.y1 + 0.06, front - 0.04, front + 0.02, m.darkMetal));
  add(between(DOOR.x0 - 0.05, DOOR.x1 + 0.05, DOOR.y1, DOOR.y1 + 0.1, front - 0.04, front + 0.02, m.darkMetal));
  add(between(-154.5, -153.3, 1.0, 1.06, front - 0.07, front - 0.03, m.metal));
  add(quad(-159.1, 3.15, front, 2.4, 0.6, 'nz', gm.gasBoard));

  // The room's tubes, spilling through the window onto the walk (DESIGN §5).
  const light = ctx.lights.add({
    kind: 'tube',
    pos: [-159, 2.4, z0 - 1.4],
    range: 8,
    color: constant(0.78, 0.92, 0.86),
    intensity: () => 1.3 * params.interior,
  });
  ctx.lights.link(gm.storeWindow, light, { scale: 1.1 });

  // Against the front wall, either side of the door: an ice chest and a drinks machine.
  ctx.add(ctx.props.place('ice-machine', { x: -150.9, z: z0 + 0.42, y: WALK_Y, turn: Math.PI }));
  ctx.add(ctx.props.place('vending-machine', { x: -149.2, z: z0 + 0.42, y: WALK_Y, turn: Math.PI }));
  // The payphone stands alone by the lot's west edge, its back to the canopy, so its close-up
  // sees the dangling handset against the glow.
  ctx.add(ctx.props.place('payphone', { x: -160.5, z: 18, turn: -Math.PI / 2 }));
}

/** The pole sign: numbers only, lit from inside, facing the road both ways. */
function poleSign(ctx: ZoneContext, gm: ReturnType<typeof createGasMaterials>): void {
  const { add, materials: m, params } = ctx;
  const { x, z, bottom, width, height } = POLE;
  add(cyl(x, 0, z, 0.12, bottom + height, m.darkMetal, 6));
  const back = m.darkMetal;
  add(between(x - width / 2, x + width / 2, bottom, bottom + height, z - 0.12, z + 0.12, [back, back, back, back, gm.priceSign, gm.priceSign]));
  const light = ctx.lights.add({
    kind: 'sign',
    pos: [x, bottom + height / 2, z],
    range: 9,
    color: constant(0.95, 0.9, 0.75),
    intensity: () => 0.9 * params.signs,
  });
  ctx.lights.link(gm.priceSign, light, { scale: 1.1 });
}

/** The streetlight on Route 9 and the fence round the back of the lot. */
function roadside(ctx: ZoneContext): void {
  // Its arm reaches over the road, so the lot's front is lit in the mood's lamp colour.
  for (const x of [-131.8, -166.5]) ctx.add(ctx.props.place('cobra-lamp', { x, z: 4.9, turn: Math.PI }));
  for (let x = LOT.x0 + 2; x < LOT.x1; x += 4) ctx.add(ctx.props.place('chain-link-fence', { x, z: LOT.z1 + 0.4 }));
}
