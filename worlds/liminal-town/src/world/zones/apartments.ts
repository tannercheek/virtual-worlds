import { Color, type Mesh } from 'three';
import { mulberry32, type Rng } from '../../engine/clock';
import { FOG_REACH } from '../../engine/reach';
import { FACING_NORMAL, boxBetween as between, cyl, ground, quad, WindowBatch, WireSet, type BoxMaterial, type Facing, type WindowTint } from '../kit';
import { GROUND_Y, ZONES, distanceToRect, type Rect } from '../layout';
import { createApartmentMaterials, type ApartmentMaterials } from './apartments-materials';
import {
  BAYS,
  BIN_PEN,
  BLOCKS,
  CLOTHESLINE,
  COURT_LAMP,
  DEAD_ENTRANCES,
  ELM_SIDEWALK_X,
  FLOORS,
  FLOOR_HEIGHT,
  GARAGES,
  GARAGE_CAR,
  GARAGE_LANE,
  HOME,
  LANE_LAMP,
  PARAPET_TOP,
  PARKED,
  PARKING_LANE,
  PATHS,
  PLAY,
  PLAYGROUND,
  WALL_TOP,
  WINDOW,
  bayCentre,
  faceAt,
  facingOf,
  panelCentre,
  panelCount,
  windowWidth,
  type Block,
} from './apartments-layout';
import type { ZoneContext } from './zone';

/**
 * The apartment blocks off Elm St (step 4.4, DESIGN §14, SPEC §9): four 5-storey concrete slabs
 * round a courtyard with a playground, benches and clotheslines, lock-up garages behind the
 * north block, parking bays behind the south one, and an entrance canopy with one bulb at each
 * stairwell. The hero is the rows of windows, a scattered few lit warm. One 4th-floor
 * apartment in the south block has an inside, built as a piece of its own (`apartment-room.ts`).
 */

/**
 * Lit windows here are mostly lamplight, now and then a TV's blue: ref 1 and ref 4 show warm
 * windows in cold blocks. The town's own tints, without the fluorescent green.
 */
const APARTMENT_TINTS: readonly WindowTint[] = [
  [1.15, 0.82, 0.5],
  [1.1, 0.9, 0.62],
  [1.15, 0.82, 0.5],
  [1.1, 0.9, 0.62],
  [0.55, 0.7, 1.1],
];
const WINDOW_SEED = 4404;
/** Decides the balconies' boxes, the garage doors' paints and the antennas. */
const DETAIL_SEED = 4405;

/**
 * Beyond the fog's reach the apartment blocks are drawn not at all. Even at the thinnest fog
 * the Fog slider allows (0.012), fog there is 1 − e^−(0.012 × 260)² = 0.99994, and what fog
 * takes that far off fades into the far land painted behind it (SPEC §6.6), so the picture is
 * the same with or without them: only the triangles they'd cost are saved (D49). Since step
 * 5.2 the same reach applies to everything outdoors, piece by piece (engine/reach.ts); this
 * gate also keeps the block's interior away.
 */
export { FOG_REACH };

/** Whether the camera is near enough the plot for anything on it to show through the fog. */
export function apartmentsInReach(camera: { x: number; z: number }): boolean {
  const bounds = ZONES.find((zone) => zone.id === 'apartments')?.bounds as Rect;
  return distanceToRect(camera.x, camera.z, bounds) < FOG_REACH;
}

/** The lanes run out across the verge to Elm St's sidewalk: the one part outside the plot. */
export const DRIVEWAY = 'apartmentsDriveway';

const LANE_Y = 0.02;
const PATH_Y = 0.01;
const LAWN_Y = GROUND_Y + 0.02;

export function buildApartments(ctx: ZoneContext): void {
  const am = createApartmentMaterials();
  const rng = mulberry32(DETAIL_SEED);
  surfaces(ctx);
  const windows = new WindowBatch(mulberry32(WINDOW_SEED), APARTMENT_TINTS);
  for (const block of BLOCKS) buildBlock(ctx, am, windows, block, rng);
  ctx.add(windows.build(ctx.materials.windows));
  const warm = new Color('#ffc890');
  ctx.lights.glow(am.entranceLens, (_t01, out) => out.copy(warm).multiplyScalar(1.1 * ctx.params.lamp));
  garages(ctx, am, rng);
  courtyard(ctx, am);
  binPen(ctx);
  parkedCars(ctx);
}

/**
 * A box standing out from a wall: `along` the wall from `a0` to `a1`, from `y0` to `y1`, and
 * from `out0` to `out1` metres in front of the face at `at`.
 */
function proud(
  facing: Facing,
  at: number,
  a0: number,
  a1: number,
  y0: number,
  y1: number,
  out0: number,
  out1: number,
  material: BoxMaterial,
): Mesh {
  const [nx, , nz] = FACING_NORMAL[facing];
  if (nz !== 0) {
    const [z0, z1] = [at + nz * out0, at + nz * out1].sort((a, b) => a - b) as [number, number];
    return between(a0, a1, y0, y1, z0, z1, material);
  }
  const [x0, x1] = [at + nx * out0, at + nx * out1].sort((a, b) => a - b) as [number, number];
  return between(x0, x1, y0, y1, a0, a1, material);
}

/** The lawns, paths, lanes and bays. */
function surfaces({ add, materials: m }: ZoneContext): void {
  const bounds = ZONES.find((zone) => zone.id === 'apartments')?.bounds as Rect;
  add(ground(bounds.x0, bounds.x1, bounds.z0, bounds.z1, LAWN_Y, m.grass, 2));
  // The play area is asphalt, as old courtyards' were: it shows the lamp's pool, which grass hides.
  add(ground(PLAYGROUND.x0, PLAYGROUND.x1, PLAYGROUND.z0, PLAYGROUND.z1, LAWN_Y + 0.02, m.parkingLot, 1));
  for (const path of PATHS) add(ground(path.x0, path.x1, path.z0, path.z1, PATH_Y, m.concrete, 1.5));
  for (const lane of [GARAGE_LANE, PARKING_LANE]) add(ground(lane.x0, lane.x1, lane.z0, lane.z1, LANE_Y, m.parkingLot, 2));
  // Across the verge to the sidewalk: the two lanes and the two paths through the east passages.
  const mouths = [GARAGE_LANE, PARKING_LANE, PATHS[0], PATHS[1]] as Rect[];
  mouths.forEach((rect, i) => {
    const mouth = ground(bounds.x1, ELM_SIDEWALK_X, rect.z0, rect.z1, i < 2 ? LANE_Y : PATH_Y, i < 2 ? m.parkingLot : m.concrete, 1.5);
    mouth.name = DRIVEWAY;
    add(mouth);
  });
  // Faded lines between the bays, and a concrete wheel stop in each.
  for (let i = 0; i <= BAYS.count; i++) {
    const x = BAYS.x0 + i * BAYS.width;
    add(ground(x - 0.06, x + 0.06, BAYS.z0, BAYS.z1, LANE_Y + 0.008, m.whitePaint, 2));
  }
  add(ground(BAYS.x0, BAYS.x0 + BAYS.count * BAYS.width, BAYS.z0, BAYS.z1, LANE_Y - 0.001, m.parkingLot, 2));
  for (let i = 0; i < BAYS.count; i++) {
    const x = bayCentre(i);
    add(between(x - 0.9, x + 0.9, LANE_Y, LANE_Y + 0.14, BAYS.z1 - 0.85, BAYS.z1 - 0.6, m.concrete));
  }
}

/**
 * One slab: concrete panels with a plinth and a parapet, its roof the same concrete (one
 * material fewer to draw, D49), windows on both long faces with a
 * sill under each, stacks of balconies, an entrance with its canopy, bulb and stairwell windows
 * on the courtyard side, and on the roof the stair heads, vents and a few TV aerials.
 */
function buildBlock(ctx: ZoneContext, am: ApartmentMaterials, windows: WindowBatch, block: Block, rng: Rng): void {
  const { add, materials: m } = ctx;
  const p = am.panel;
  const { x0, x1, z0, z1 } = block;
  add(between(x0, x1, 0, WALL_TOP, z0, z1, [p, p, m.trim, p, p, p]));
  add(between(x0 - 0.06, x1 + 0.06, GROUND_Y, 0.45, z0 - 0.06, z1 + 0.06, m.trim));
  // The parapet, a ring round the roof's edge.
  const t = 0.25;
  add(between(x0, x1, WALL_TOP, PARAPET_TOP, z0, z0 + t, m.trim));
  add(between(x0, x1, WALL_TOP, PARAPET_TOP, z1 - t, z1, m.trim));
  add(between(x0, x0 + t, WALL_TOP, PARAPET_TOP, z0 + t, z1 - t, m.trim));
  add(between(x1 - t, x1, WALL_TOP, PARAPET_TOP, z0 + t, z1 - t, m.trim));

  const panels = panelCount(block);
  for (const side of ['front', 'back'] as const) {
    const facing = facingOf(block, side);
    const at = faceAt(block, side);
    for (let i = 0; i < panels; i++) {
      const along = panelCentre(block, i);
      if (side === 'front' && block.entrances.includes(i)) {
        entrance(ctx, am, windows, block, i);
        continue;
      }
      const width = windowWidth(i);
      for (let floor = 0; floor < FLOORS; floor++) {
        const y = floor * FLOOR_HEIGHT + WINDOW.centre;
        const home = block.id === HOME.block && side === 'front' && i === HOME.panel && floor === HOME.floor;
        addWindow(windows, facing, at, along, y, width, home ? 'always' : true);
        const sill = y - WINDOW.height / 2;
        add(proud(facing, at, along - width / 2 - 0.06, along + width / 2 + 0.06, sill - 0.07, sill, 0, 0.12, m.trim));
      }
    }
    for (const i of block.balconies[side]) balconyStack(ctx, facing, at, panelCentre(block, i), rng);
  }
  roof(ctx, am, block, rng);
}

function addWindow(windows: WindowBatch, facing: Facing, at: number, along: number, y: number, width: number, canLight: boolean | 'always'): void {
  const [cx, cz] = facing === 'pz' || facing === 'nz' ? [along, at] : [at, along];
  const sashes = width > WINDOW.single ? 2 : 1;
  windows.add(cx, y, cz, width, WINDOW.height, facing, sashes, 1, canLight);
}

/**
 * Balconies up a panel from the 2nd floor to the 5th: a concrete slab, front and ends. Some have a stack of boxes or an old crate showing over the front (DESIGN §14).
 */
function balconyStack(ctx: ZoneContext, facing: Facing, at: number, along: number, rng: Rng): void {
  const { add, materials: m } = ctx;
  const half = 1.35;
  for (let floor = 1; floor < FLOORS; floor++) {
    const y = floor * FLOOR_HEIGHT;
    add(proud(facing, at, along - half, along + half, y - 0.15, y, 0, 1.1, m.trim));
    add(proud(facing, at, along - half, along + half, y, y + 1.0, 1.0, 1.1, m.trim));
    add(proud(facing, at, along - half, along - half + 0.1, y, y + 1.0, 0, 1.0, m.trim));
    add(proud(facing, at, along + half - 0.1, along + half, y, y + 1.0, 0, 1.0, m.trim));
    const roll = rng();
    if (roll < 0.35) {
      // Boxes stacked in a corner, the top one showing over the front.
      const a = along + (rng() < 0.5 ? -0.85 : 0.5);
      add(proud(facing, at, a, a + 0.55, y, y + 0.7, 0.25, 0.75, m.wood));
      add(proud(facing, at, a + 0.05, a + 0.5, y + 0.7, y + 1.15, 0.3, 0.7, m.wood));
    } else if (roll < 0.5) {
      const a = along - 0.2;
      add(proud(facing, at, a, a + 0.9, y, y + 1.2, 0.15, 0.6, m.darkMetal));
    }
  }
}

/**
 * A stairwell entrance: double doors under a concrete canopy with one bulb, a step, and the
 * stair's windows above, set half a floor up from the flats' (DESIGN §14).
 */
function entrance(ctx: ZoneContext, am: ApartmentMaterials, windows: WindowBatch, block: Block, i: number): void {
  const { add, materials: m, params } = ctx;
  const facing = block.front;
  const at = faceAt(block, 'front');
  const along = panelCentre(block, i);
  const [cx, cz] = facing === 'pz' || facing === 'nz' ? [along, at] : [at, along];
  const [nx, , nz] = FACING_NORMAL[facing];
  add(quad(cx + nx * 0.015, 1.2, cz + nz * 0.015, 1.4, 2.1, facing, m.darkMetal));
  add(proud(facing, at, along - 0.78, along - 0.7, 0.15, 2.3, 0, 0.06, m.darkMetal));
  add(proud(facing, at, along + 0.7, along + 0.78, 0.15, 2.3, 0, 0.06, m.darkMetal));
  add(proud(facing, at, along - 0.78, along + 0.78, 2.25, 2.33, 0, 0.06, m.darkMetal));
  add(proud(facing, at, along - 1.3, along + 1.3, GROUND_Y, 0.15, 0, 1.6, m.concrete));
  add(proud(facing, at, along - 1.3, along + 1.3, 2.55, 2.72, 0, 1.5, m.trim));
  for (let floor = 1; floor < FLOORS; floor++) {
    addWindow(windows, facing, at, along, floor * FLOOR_HEIGHT + 0.9, WINDOW.single, true);
  }

  const index = block.entrances.indexOf(i);
  const dead = DEAD_ENTRANCES.some(([id, k]) => id === block.id && k === index);
  add(proud(facing, at, along - 0.09, along + 0.09, 2.4, 2.55, 0.08, 0.26, dead ? m.darkMetal : am.entranceLens));
  if (dead) return;
  const warm = new Color('#ffc890');
  ctx.lights.add({
    kind: 'porch',
    pos: [cx + nx * 0.7, 2.3, cz + nz * 0.7],
    range: 6,
    color: () => warm,
    intensity: () => 1.0 * params.lamp,
  });
}

/** On the roof: a stair head over each entrance, vents, and TV aerials against the fog. */
function roof(ctx: ZoneContext, am: ApartmentMaterials, block: Block, rng: Rng): void {
  const { add, materials: m } = ctx;
  const p = am.panel;
  const lengthwise = block.front === 'pz' || block.front === 'nz';
  const middle = lengthwise ? (block.z0 + block.z1) / 2 : (block.x0 + block.x1) / 2;
  const across = (along: number, half: number, deep: number, y0: number, y1: number, material: BoxMaterial) =>
    lengthwise
      ? between(along - half, along + half, y0, y1, middle - deep, middle + deep, material)
      : between(middle - deep, middle + deep, y0, y1, along - half, along + half, material);
  for (const i of block.entrances) {
    const along = panelCentre(block, i);
    add(across(along, 1.4, 2.2, WALL_TOP, WALL_TOP + 2.6, [p, p, m.trim, p, p, p]));
    add(across(along, 1.5, 2.3, WALL_TOP + 2.6, WALL_TOP + 2.8, m.trim));
  }
  const panels = panelCount(block);
  for (let k = 0; k < panels; k += 3) {
    const along = panelCentre(block, k) + 0.6;
    add(across(along, 0.3, 0.3, WALL_TOP, WALL_TOP + 0.7, m.metal));
  }
  // A few aerials: a mast with two or three crossbars, chunky enough not to shimmer at 480 × 270.
  const aerials = Math.max(1, Math.round(panels / 5));
  for (let k = 0; k < aerials; k++) {
    const along = panelCentre(block, Math.floor(rng() * panels));
    const offset = (rng() - 0.5) * 6;
    const [x, z] = lengthwise ? [along, middle + offset] : [middle + offset, along];
    const height = 2.2 + rng() * 1.2;
    add(cyl(x, WALL_TOP, z, 0.05, height, m.darkMetal, 4));
    const bars = 2 + Math.floor(rng() * 2);
    for (let b = 0; b < bars; b++) {
      const y = WALL_TOP + height - 0.15 - b * 0.4;
      const width = 1.4 - b * 0.3;
      add(lengthwise ? between(x - width / 2, x + width / 2, y, y + 0.06, z - 0.03, z + 0.03, m.darkMetal) : between(x - 0.03, x + 0.03, y, y + 0.06, z - width / 2, z + width / 2, m.darkMetal));
    }
  }
}

/**
 * Twelve lock-up garages in brick, their up-and-over doors in four faded paints. The lane in
 * front stays dark, between the lamp pools (DESIGN §5).
 */
function garages(ctx: ZoneContext, am: ApartmentMaterials, rng: Rng): void {
  const { add, materials: m } = ctx;
  const { x0, x1, z0, z1, height, width } = GARAGES;
  const brick = m.brownBrick;
  add(between(x0, x1, 0, height, z0, z1, [brick, brick, m.trim, brick, brick, brick]));
  add(between(x0 - 0.2, x1 + 0.2, height, height + 0.2, z0 - 0.2, z1 + 0.35, m.trim));
  const count = Math.round((x1 - x0) / width);
  for (let i = 0; i < count; i++) {
    const door = quad(x0 + (i + 0.5) * width, 1.05, z1 + 0.015, 2.4, 2.1, 'pz', am.garageDoors);
    const paint = Math.floor(rng() * 4);
    const uv = door.geometry.getAttribute('uv');
    for (let k = 0; k < uv.count; k++) uv.setX(k, (paint + uv.getX(k)) / 4);
    add(door);
  }
}

/** The playground, its sandpit, benches round it, the clotheslines and the courtyard's lamp. */
function courtyard(ctx: ZoneContext, am: ApartmentMaterials): void {
  const { add, props, materials: m } = ctx;
  const floor = LAWN_Y + 0.02;
  add(props.place('swings', { ...PLAY.swings, y: floor, seed: 3 }));
  add(props.place('slide', { ...PLAY.slide, y: floor, turn: -Math.PI / 2 }));
  add(props.place('climbing-frame', { ...PLAY.climbingFrame, y: floor }));
  const { x, z, size } = PLAY.sandpit;
  const half = size / 2;
  add(between(x - half, x + half, floor, floor + 0.3, z - half, z - half + 0.12, m.wood));
  add(between(x - half, x + half, floor, floor + 0.3, z + half - 0.12, z + half, m.wood));
  add(between(x - half, x - half + 0.12, floor, floor + 0.3, z - half + 0.12, z + half - 0.12, m.wood));
  add(between(x + half - 0.12, x + half, floor, floor + 0.3, z - half + 0.12, z + half - 0.12, m.wood));
  add(between(x - half + 0.12, x + half - 0.12, floor, floor + 0.18, z - half + 0.12, z + half - 0.12, m.concrete));

  // Benches on the lawn round the playground, facing it.
  add(props.place('bench', { x: -80, z: -102.4, turn: Math.PI }));
  add(props.place('bench', { x: -90.6, z: -110, turn: Math.PI / 2 }));
  add(props.place('bench', { x: -79.5, z: -115.6 }));

  // Two T-posts with three lines between them, swinging a little in the wind.
  const { x0, x1, z: lineZ, top } = CLOTHESLINE;
  const wires = new WireSet();
  for (const postX of [x0, x1]) {
    add(between(postX - 0.05, postX + 0.05, LAWN_Y, top + 0.05, lineZ - 0.05, lineZ + 0.05, m.darkMetal));
    add(between(postX - 0.04, postX + 0.04, top, top + 0.06, lineZ - 0.55, lineZ + 0.55, m.darkMetal));
  }
  for (const dz of [-0.45, 0, 0.45]) wires.span(x0, x1, lineZ + dz, top + 0.03, 0.14, 10);
  add(wires.build(am.clotheslines));

  // The courtyard's one streetlight, its arm out over the playground (DESIGN §5: one hero light).
  add(props.place('cobra-lamp', { ...COURT_LAMP, turn: -Math.PI / 2 }));
  // The parking lane's.
  add(props.place('cobra-lamp', { ...LANE_LAMP, turn: 0 }));
}

/** A low brick pen for the bins behind the south block, open to the parking lane. */
function binPen({ add, materials: m, props }: ZoneContext): void {
  const { x0, x1, z0, z1 } = BIN_PEN;
  const wall = m.brownBrick;
  add(between(x0, x1, 0, 1.3, z0, z0 + 0.2, wall));
  add(between(x0, x0 + 0.2, 0, 1.3, z0 + 0.2, z1, wall));
  add(between(x1 - 0.2, x1, 0, 1.3, z0 + 0.2, z1, wall));
  add(between(x0 + 0.2, x1 - 0.2, LAWN_Y, 0.08, z0 + 0.2, z1, m.concrete));
  add(props.place('dumpster', { x: x0 + 1.4, z: z0 + 0.9, y: 0.08, seed: 5 }));
  add(props.place('wheelie-bin', { x: x0 + 3.0, z: z0 + 0.7, y: 0.08, seed: 2 }));
  add(props.place('wheelie-bin', { x: x0 + 3.8, z: z0 + 0.75, y: 0.08, seed: 9, turn: 0.2 }));
}

/** Cars parked nose-in behind the south block, and one at a garage, as if for the night (DESIGN §11). */
function parkedCars(ctx: ZoneContext): void {
  const z = (BAYS.z0 + BAYS.z1) / 2 + 0.1;
  for (const { id, bay } of PARKED) ctx.add(ctx.props.place(id, { x: bayCentre(bay), z, y: LANE_Y }));
  const { id, ...at } = GARAGE_CAR;
  ctx.add(ctx.props.place(id, { ...at, y: LANE_Y }));
}

