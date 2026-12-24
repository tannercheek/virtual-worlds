import type { Material } from 'three';
import { hash1 } from '../../engine/clock';
import { ZONES, distanceToLine, distanceToRect, type Vec2 } from '../layout';
import type { PropId } from '../props';
import { clumps, landAt, type Clump } from './forest-geometry';
import { BENCH, CUT, POLES, POLE_Z, SIGN, TRACK, TRAIL, YARD_LAMP, distanceToTrail } from './forest-layout';
import type { ClutterBuilder } from './zone';

/**
 * The forest's clutter layer (step 4.8, DESIGN §8 and §14): ferns along the trail and in the
 * cut near the crossing, fallen logs, stumps (thickest in the cut, where the trees were felled)
 * and rocks. Each piece has a rank from 0 to 1 and shows once Clutter reaches it, so turning
 * the slider up only ever adds pieces, and at Clutter 0 there's nothing. Seeded, so the same
 * every launch.
 */

export const FOREST_CLUTTER_SEED = 4848;

export interface ForestProp {
  id: Extract<PropId, 'log' | 'stump' | 'rock'>;
  x: number;
  z: number;
  turn: number;
  rank: number;
}

/** The trail's stretch of forest and the cut's first stretch either side of the crossing. */
const CUT_X = [CUT.x0 + 4, 125] as const;

/** Whether something this far across would block the trail, the track or a pole, or sit on the bench or sign. */
function inTheWay(x: number, z: number, reach: number): boolean {
  if (ZONES.some((zone) => distanceToRect(x, z, zone.bounds) < reach + 0.6)) return true;
  if (distanceToTrail(x, z) < reach + 0.3) return true;
  if (x > CUT.x0 && TRACK.ruts.some((rut) => Math.abs(z - rut) < reach + 0.5)) return true;
  if (POLES.some((px) => Math.hypot(x - px, z - POLE_Z) < reach + 2)) return true;
  return Math.hypot(x - BENCH.x, z - BENCH.z) < reach + 1.6 || Math.hypot(x - SIGN.x, z - SIGN.z) < reach + 1.2;
}

/** A seeded point somewhere `near` to `far` metres either side of the trail. */
function besideTrail(roll: (k: number) => number, near: number, far: number): Vec2 {
  const i = Math.floor(roll(0) * (TRAIL.length - 1));
  const [ax, az] = TRAIL[i] as Vec2;
  const [bx, bz] = TRAIL[i + 1] as Vec2;
  const length = Math.hypot(bx - ax, bz - az) || 1;
  const side = roll(1) < 0.5 ? -1 : 1;
  const out = side * (near + roll(2) * (far - near));
  return [ax - ((bz - az) / length) * out, az + ((bx - ax) / length) * out];
}

/** A seeded point in the cut's first stretch. */
function inCut(roll: (k: number) => number): Vec2 {
  return [CUT_X[0] + roll(0) * (CUT_X[1] - CUT_X[0]), CUT.z + (roll(1) * 2 - 1) * (CUT.half - 0.5)];
}

function ferns(): (Clump & { rank: number })[] {
  const list: (Clump & { rank: number })[] = [];
  for (let id = 0; id < 520; id++) {
    const roll = (k: number) => hash1(FOREST_CLUTTER_SEED, id * 9 + k);
    const [x, z] = id < 380 ? besideTrail(roll, 1.1, 7.5) : inCut(roll);
    if (inTheWay(x, z, 0.4) || distanceToLine(x, z, TRAIL) < 1.1) continue;
    const size = 0.7 + roll(3) * 0.6;
    list.push({ x, z, y: landAt(x, z) - 0.03, width: 1.05 * size, height: 0.75 * size, turn: roll(4), cards: 3, rank: roll(5) });
  }
  return list;
}

export const FOREST_FERNS = ferns();

function props(): ForestProp[] {
  const list: ForestProp[] = [];
  const kinds: readonly [ForestProp['id'], number, 'trail' | 'cut', number][] = [
    // Kind, how many tries, where, and how far it reaches from its middle.
    ['log', 22, 'trail', 1.6],
    ['log', 6, 'cut', 1.6],
    ['stump', 14, 'trail', 0.35],
    ['stump', 26, 'cut', 0.35],
    ['rock', 24, 'trail', 1.0],
  ];
  let id = 1000;
  for (const [kind, tries, where, reach] of kinds) {
    for (let k = 0; k < tries; k++) {
      id++;
      const roll = (n: number) => hash1(FOREST_CLUTTER_SEED, id * 9 + n);
      const [x, z] = where === 'trail' ? besideTrail(roll, 1.4 + reach, 8) : inCut(roll);
      if (inTheWay(x, z, reach)) continue;
      // A rock in the yard lamp's pool lights up as a pale slab: they lie further off.
      if (kind === 'rock' && Math.hypot(x - YARD_LAMP.poleX, z - POLE_Z) < 15) continue;
      // Nothing on top of another piece.
      if (list.some((p) => Math.hypot(p.x - x, p.z - z) < reach + 1.6)) continue;
      list.push({ id: kind, x, z, turn: roll(6) * Math.PI, rank: roll(7) });
    }
  }
  return list;
}

export const FOREST_PROPS: readonly ForestProp[] = props();

/** Builds the layer, given the ferns' material (made once with the town, not on every rebuild). */
export function forestClutter(fernMaterial: Material): ClutterBuilder {
  return function buildForestClutter(ctx, clutter) {
    const shown = clumps(FOREST_FERNS.filter((fern) => fern.rank <= clutter), fernMaterial);
    if (shown) ctx.add(shown);
    for (const p of FOREST_PROPS) {
      if (p.rank > clutter) continue;
      ctx.add(ctx.props.place(p.id, { x: p.x, z: p.z, y: landAt(p.x, p.z) - (p.id === 'log' ? 0.1 : 0.05), turn: p.turn }));
    }
  };
}
