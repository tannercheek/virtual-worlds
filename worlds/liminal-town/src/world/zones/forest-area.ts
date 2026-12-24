import { Color, Group, type Material } from 'three';
import { hash1 } from '../../engine/clock';
import { box, boxBetween as between, cyl, quad, WireSet } from '../kit';
import { pineGrove } from '../forest';
import { clumps, drape, landAt, straightLine, type Clump } from './forest-geometry';
import {
  BENCH,
  CUT,
  CUT_PIECES,
  POLE,
  POLES,
  POLE_SPAN,
  POLE_Z,
  SIGN,
  TRACK,
  TRAIL,
  TRAIL_LIFT,
  TRAIL_WIDTH,
  WIRE_OFFSETS,
  YARD_LAMP,
  distanceToTrail,
  liningPines,
  type ForestPiece,
  type ForestPine,
} from './forest-layout';
import { createForestMaterials, type ForestMaterials } from './forest-materials';
import type { ZoneContext } from './zone';

/**
 * The forest's own places (step 4.8, DESIGN §14): the trail from the park's trail head over
 * the ridge to the lakeside plot, with its sign and blank map and a rotting bench, and the
 * power-line cut, its poles marching east into the fog, a track along it and scrub in it.
 * The old mercury yard lamp on the pole by the crossing is the forest's one light. The pines
 * are the forest's own (forest.ts), cleared from the trail and the cut, with more lining both.
 * Where everything stands is in `forest-layout.ts`.
 */

/** DESIGN §4.2's mercury vapour: the old yard lamp. */
const MERCURY = new Color('#b9f0c8');

/** The forest's materials, made once and shared by its pieces. */
let shared: { textures: ZoneContext['textures']; materials: ForestMaterials } | undefined;
function forestMaterials(ctx: ZoneContext): ForestMaterials {
  if (shared?.textures !== ctx.textures) shared = { textures: ctx.textures, materials: createForestMaterials(ctx.textures) };
  return shared.materials;
}

/** The trail, its sign and bench, and the pines that line it. */
export function buildForestTrail(ctx: ZoneContext): void {
  const fm = forestMaterials(ctx);
  ctx.add(drape(TRAIL, -TRAIL_WIDTH / 2, TRAIL_WIDTH / 2, TRAIL_LIFT, fm.earth));
  ctx.add(trailSign(ctx, fm));
  ctx.add(rottingBench(ctx, fm));
  // One fallen log along the trail's edge, below the ridge, and a stump by the bench: the rest are clutter.
  ctx.add(ctx.props.place('log', { x: 41.3, z: -166.4, y: landAt(41.3, -166.4) - 0.08, turn: 1.45 }));
  ctx.add(ctx.props.place('stump', { x: 47.1, z: -198.2, y: landAt(47.1, -198.2) - 0.05 }));
  ctx.add(grove(liningPines().trail, ctx.materials.pine));
}

/** One length of the power-line cut: its poles and wires, its track, its scrub and the pines along it. */
export function buildCutPiece(piece: ForestPiece): (ctx: ZoneContext) => void {
  const { x0, x1 } = piece.bounds;
  const first = piece === CUT_PIECES[0];
  return (ctx) => {
    const fm = forestMaterials(ctx);
    const wires = new WireSet();
    for (const x of POLES) {
      if (x < x0 || x >= x1) continue;
      pole(ctx, x);
      const next = x + POLE_SPAN;
      if (POLES.includes(next)) span(wires, x, next);
    }
    if (first) {
      // The line ends at Elm St: a guy wire holds the first pole against the pull of the rest.
      const [x, h] = [POLES[0] ?? 0, landAt(POLES[0] ?? 0, POLE_Z)];
      wires.segment([x, h + 8.1, POLE_Z], [x - 3.4, landAt(x - 3.4, POLE_Z) + 0.05, POLE_Z], 0, 0);
      yardLamp(ctx, fm);
    }
    ctx.add(wires.build(fm.wires));
    for (const z of TRACK.ruts) {
      const from = Math.max(x0, TRACK.x0);
      ctx.add(drape(straightLine([from, z], [x1, z], 2), -TRACK.width / 2, TRACK.width / 2, TRAIL_LIFT - 0.01, fm.earth, 1));
    }
    const scrub = clumps(scrubIn(x0, x1), fm.scrub);
    if (scrub) ctx.add(scrub);
    ctx.add(grove(liningPines().cut.filter((pine) => pine.x >= x0 && pine.x < x1), ctx.materials.pine));
  };
}

function grove(pines: readonly ForestPine[], material: Material) {
  return pineGrove(pines.map((p) => ({ x: p.x, z: p.z, y: landAt(p.x, p.z) - 0.15, height: p.height, turn: p.turn })), material);
}

/* ---------------------------------------------------------------- the cut */

/** A wooden pole as in town (DESIGN §6), standing on the slope, with its crossarm and insulators. */
function pole({ add, materials: m }: ZoneContext, x: number): void {
  const h = landAt(x, POLE_Z);
  add(box(x, h - 0.3, POLE_Z, 0.3, POLE.height + 0.3, 0.3, m.wood, { seg: 3 }));
  add(between(x - 0.08, x + 0.08, h + 8.2, h + 8.36, POLE_Z - POLE.arm / 2, POLE_Z + POLE.arm / 2, m.wood));
  for (const dz of WIRE_OFFSETS) add(between(x - 0.05, x + 0.05, h + 8.36, h + 8.48, POLE_Z + dz - 0.05, POLE_Z + dz + 0.05, m.darkMetal));
}

/** Three wires between two poles on the slope, each dipping 0.9 m in the middle (DESIGN §6). */
function span(wires: WireSet, fromX: number, toX: number): void {
  const [a, b] = [landAt(fromX, POLE_Z) + POLE.wireTop, landAt(toX, POLE_Z) + POLE.wireTop];
  const pieces = 14;
  const sag = (u: number) => 4 * u * (1 - u);
  for (const dz of WIRE_OFFSETS) {
    for (let k = 0; k < pieces; k++) {
      const [u0, u1] = [k / pieces, (k + 1) / pieces];
      const at = (u: number): [number, number, number] => [fromX + (toX - fromX) * u, a + (b - a) * u - POLE.sag * sag(u), POLE_Z + dz];
      wires.segment(at(u0), at(u1), sag(u0), sag(u1));
    }
  }
}

/** An old dusk-to-dawn lamp strapped to the pole, its arm out over the trail's crossing. */
function yardLamp({ add, materials: m, lights, params }: ZoneContext, fm: ForestMaterials): void {
  const { poleX, height, reach, range } = YARD_LAMP;
  const y = landAt(poleX, POLE_Z) + height;
  const [hx, hz] = [poleX + reach[0], POLE_Z + reach[1]];
  const turn = Math.atan2(reach[0], reach[1]);
  const length = Math.hypot(reach[0], reach[1]);
  // The arm, a pipe rising a little to the head.
  add(box(poleX + reach[0] / 2, y, POLE_Z + reach[1] / 2, 0.07, 0.07, length, m.darkMetal, { ry: turn }));
  add(box(poleX, y - 0.35, POLE_Z, 0.36, 0.4, 0.36, m.darkMetal));
  const dm = m.darkMetal;
  add(box(hx, y - 0.16, hz, 0.42, 0.24, 0.56, [dm, dm, dm, fm.yardLens, dm, dm], { ry: turn }));
  lights.add({
    kind: 'streetlight',
    pos: [hx, y - 0.6, hz],
    range,
    color: () => MERCURY,
    intensity: () => 2.6 * params.lamp,
  });
  lights.glow(fm.yardLens, (_t01, out) => out.copy(MERCURY).multiplyScalar(1.3 * params.lamp));
}

/** Low bushes come back in a cut: seeded, kept off the track, the poles and the trail. */
export function scrubIn(x0: number, x1: number): Clump[] {
  const list: Clump[] = [];
  let id = Math.round(x0 * 10);
  for (let x = Math.max(x0, CUT.x0 + 3); x < x1; x += 2.2) {
    id++;
    const roll = (k: number) => hash1(4812, id * 5 + k);
    if (roll(0) < 0.4) continue;
    const bx = x + roll(1) * 1.8;
    const bz = CUT.z + (roll(2) * 2 - 1) * (CUT.half - 0.8);
    if (TRACK.ruts.some((z) => Math.abs(bz - z) < 0.9) || Math.abs(bz - POLE_Z) < 1.6 || distanceToTrail(bx, bz) < 1.2) continue;
    if (Math.hypot(bx - BENCH.x, bz - BENCH.z) < 2.4) continue;
    const size = 0.6 + roll(3) * 0.7;
    list.push({ x: bx, y: landAt(bx, bz) - 0.04, z: bz, width: 1.3 * size, height: 0.95 * size, turn: roll(4), cards: 2 });
  }
  return list;
}

/* ---------------------------------------------------------------- the trail's things */

/** Two posts, a backboard under a little roof, and the map gone blank behind its plastic. */
function trailSign({ materials: m }: ZoneContext, fm: ForestMaterials): Group {
  const sign = new Group();
  sign.name = 'trail-sign';
  for (const side of [-1, 1]) sign.add(box(side * 0.6, -0.4, 0, 0.12, 2.25, 0.12, fm.oldWood));
  sign.add(box(0, 0.9, -0.08, 1.14, 0.88, 0.06, fm.oldWood));
  sign.add(quad(0, 1.34, -0.045, 0.94, 0.72, 'pz', fm.trailMap));
  // The frame round the map.
  sign.add(box(0, 1.73, -0.04, 1.14, 0.06, 0.09, fm.oldWood));
  sign.add(box(0, 0.92, -0.04, 1.14, 0.06, 0.09, fm.oldWood));
  sign.add(box(0, 1.86, -0.12, 1.5, 0.06, 0.5, m.shingles));
  sign.position.set(SIGN.x, landAt(SIGN.x, SIGN.z), SIGN.z);
  sign.rotation.y = SIGN.turn;
  return sign;
}

/**
 * A split-plank bench on two stumps, left to rot: a seat plank broken and sagging, one back
 * plank gone, lying in the needles in front of it. Facing +z before it's turned.
 */
function rottingBench({ materials: m }: ZoneContext, fm: ForestMaterials): Group {
  const bench = new Group();
  bench.name = 'rotting-bench';
  for (const side of [-1, 1]) bench.add(cyl(side * 0.62, -0.05, 0, 0.17, 0.43, m.bark, 6));
  bench.add(box(0, 0.38, -0.12, 1.8, 0.05, 0.14, fm.oldWood));
  bench.add(box(0, 0.38, 0.03, 1.8, 0.05, 0.14, fm.oldWood));
  // The front plank, snapped: one end still on its stump, the other down near the ground.
  const broken = box(0.5, 0, 0, 0.9, 0.05, 0.13, fm.oldWood);
  broken.position.set(0.42, 0.33, 0.18);
  broken.rotation.z = -0.32;
  bench.add(broken);
  bench.add(box(-0.62, 0.38, 0.18, 0.62, 0.05, 0.13, fm.oldWood));
  for (const side of [-1, 1]) bench.add(box(side * 0.62, 0.36, -0.24, 0.09, 0.5, 0.08, fm.oldWood));
  bench.add(box(0, 0.7, -0.26, 1.7, 0.12, 0.04, fm.oldWood));
  // The missing back plank, in the needles in front.
  const fallen = box(0, 0, 0, 1.6, 0.04, 0.13, fm.oldWood);
  fallen.position.set(-0.15, 0.0, 0.72);
  fallen.rotation.y = 0.25;
  bench.add(fallen);
  bench.position.set(BENCH.x, landAt(BENCH.x, BENCH.z) - 0.02, BENCH.z);
  bench.rotation.y = BENCH.turn;
  return bench;
}

