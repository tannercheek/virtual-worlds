import { mulberry32, type Rng } from '../../engine/clock';
import type { Rect } from '../layout';

/**
 * Seeded scatter rules (SPEC §6.13, DESIGN §8). Every rule lays out its full set, as if the
 * Clutter slider were at 1, and gives each piece a rank from just above 0 up to 1. A piece shows
 * when its rank is at most the slider, so turning it up only ever adds pieces, and the same
 * seed always gives the same town. At 0 nothing shows.
 *
 * Plain data in and out, with no three.js, so the rules can be checked without drawing.
 */

/** The least gap between a decal and the surface it lies on (CLAUDE.md gotchas). */
export const DECAL_LIFT = 0.015;

export type FlatKind = 'crack' | 'oil' | 'puddle' | 'leaves' | 'litter';
export type WallKind = 'poster' | 'stain';

/** A flat surface decals lie on. Decals on one surface never overlap, so they never flicker. */
export interface Surface {
  id: string;
  /** The top of whatever is drawn there already: asphalt, kerb or painted lines. */
  top: number;
  areas: readonly Rect[];
}

/** A circle decals and weeds keep out of: a manhole, a drain, a pole. */
export interface Keepout {
  x: number;
  z: number;
  r: number;
}

export interface FlatRule {
  kind: FlatKind;
  surface: Surface;
  /** How many at full clutter. Fewer if there isn't room. */
  count: number;
  /** Length in metres, from and to. */
  length: readonly [number, number];
  /** Width as a share of the length. */
  aspect: readonly [number, number];
  /** Only inside these parts of the surface, such as a gutter. The whole surface if left out. */
  within?: readonly Rect[];
  /** Laid along x (a crack down the street, leaves along a kerb). Any angle if left out. */
  along?: 'x' | 'z';
  /** For leaves along a kerb: which way their thick edge faces, +1 toward +z. */
  side?: 1 | -1;
}

export interface FlatDecal {
  kind: FlatKind;
  surface: string;
  x: number;
  y: number;
  z: number;
  length: number;
  width: number;
  /** About the vertical, in radians. */
  turn: number;
  variant: number;
  rank: number;
}

/** A flat wall face: `at` is its x (east or west facing) or z (north or south facing). */
export interface Wall {
  id: string;
  facing: 'pz' | 'nz' | 'px' | 'nx';
  at: number;
  /** Along the wall: x for north and south facing walls, z for east and west. */
  from: number;
  to: number;
  /** Heights decals may use. */
  bottom: number;
  top: number;
}

export interface WallRule {
  kind: WallKind;
  walls: readonly Wall[];
  count: number;
  width: readonly [number, number];
  height: readonly [number, number];
}

export interface WallDecal {
  kind: WallKind;
  wall: string;
  facing: Wall['facing'];
  at: number;
  /** The middle of the decal, along the wall and up it. */
  along: number;
  up: number;
  width: number;
  height: number;
  variant: number;
  rank: number;
}

/** A line weeds grow along: the foot of a wall, a fence, a kerb. */
export interface Edge {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** The ground there. */
  y: number;
}

export interface WeedRule {
  edges: readonly Edge[];
  count: number;
}

export interface WeedTuft {
  x: number;
  y: number;
  z: number;
  /** Turn of the tuft, so its two cards cross the edge at an angle. */
  turn: number;
  width: number;
  height: number;
  variant: number;
  rank: number;
}

export interface ScatterRules {
  flats: readonly FlatRule[];
  walls: readonly WallRule[];
  weeds: readonly WeedRule[];
  keepouts: readonly Keepout[];
}

export interface Scattered {
  flats: FlatDecal[];
  walls: WallDecal[];
  weeds: WeedTuft[];
}

/** Variants in each atlas (decals/textures.ts). */
export const VARIANTS: Record<FlatKind | WallKind | 'weeds', number> = {
  crack: 4,
  oil: 4,
  puddle: 4,
  leaves: 4,
  litter: 4,
  weeds: 2,
  poster: 4,
  stain: 2,
};

/** Tries per piece before a rule gives up on it, when the space is filling up. */
const TRIES = 24;

const between = (rng: Rng, [low, high]: readonly [number, number]) => low + rng() * (high - low);
const pick = <T>(rng: Rng, list: readonly T[]): T | undefined => {
  // Bigger areas get more pieces, so density is even.
  const sizes = list.map((item) => {
    const r = item as Rect;
    return (r.x1 - r.x0) * (r.z1 - r.z0);
  });
  let left = rng() * sizes.reduce((sum, size) => sum + size, 0);
  for (let i = 0; i < list.length; i++) {
    left -= sizes[i] ?? 0;
    if (left <= 0) return list[i];
  }
  return list[list.length - 1];
};
/** From just above 0 up to 1, so a piece never shows at clutter 0. */
const rankOf = (rng: Rng) => 1 - rng();

/** A decal's footprint: a rectangle turned about its middle. */
export interface Footprint {
  x: number;
  z: number;
  /** Half its length and width. */
  halfLength: number;
  halfWidth: number;
  turn: number;
}

/** Its axes on the ground, as three.js turns a mesh by `turn` about the vertical. */
function axes(f: Footprint): [[number, number], [number, number]] {
  const [c, s] = [Math.cos(f.turn), Math.sin(f.turn)];
  return [
    [c, -s],
    [s, c],
  ];
}

/** How far the footprint reaches along a direction, either side of its middle. */
function extent(f: Footprint, [dx, dz]: readonly [number, number]): number {
  const [a, b] = axes(f);
  return Math.abs(a[0] * dx + a[1] * dz) * f.halfLength + Math.abs(b[0] * dx + b[1] * dz) * f.halfWidth;
}

function insideRect(f: Footprint, rect: Rect): boolean {
  const [ex, ez] = [extent(f, [1, 0]), extent(f, [0, 1])];
  return f.x - ex >= rect.x0 && f.x + ex <= rect.x1 && f.z - ez >= rect.z0 && f.z + ez <= rect.z1;
}

/** Whether two footprints overlap: separated along none of their four axes. */
export function footprintsOverlap(a: Footprint, b: Footprint): boolean {
  const gap = [b.x - a.x, b.z - a.z] as const;
  return [...axes(a), ...axes(b)].every((axis) => {
    const distance = Math.abs(gap[0] * axis[0] + gap[1] * axis[1]);
    return distance < extent(a, axis) + extent(b, axis);
  });
}

/** Whether a footprint reaches into a keep-out circle. */
function touchesCircle(f: Footprint, circle: Keepout): boolean {
  const [a, b] = axes(f);
  const [dx, dz] = [circle.x - f.x, circle.z - f.z];
  const along = Math.max(-f.halfLength, Math.min(f.halfLength, dx * a[0] + dz * a[1]));
  const across = Math.max(-f.halfWidth, Math.min(f.halfWidth, dx * b[0] + dz * b[1]));
  const [nx, nz] = [f.x + a[0] * along + b[0] * across, f.z + a[1] * along + b[1] * across];
  return Math.hypot(circle.x - nx, circle.z - nz) < circle.r;
}

export function footprint(decal: Pick<FlatDecal, 'x' | 'z' | 'length' | 'width' | 'turn'>): Footprint {
  return { x: decal.x, z: decal.z, halfLength: decal.length / 2, halfWidth: decal.width / 2, turn: decal.turn };
}

function clear(x: number, z: number, r: number, taken: readonly Keepout[]): boolean {
  return taken.every((other) => Math.hypot(x - other.x, z - other.z) >= r + other.r);
}

/** A rule's own sequence, so changing one rule never moves another rule's pieces. */
function ruleRng(seed: number, index: number): Rng {
  return mulberry32((seed ^ Math.imul(index + 1, 0x9e3779b1)) | 0);
}

/** Every piece the rules make at full clutter, each with its rank. */
export function scatterAll(rules: ScatterRules, seed: number): Scattered {
  const flats: FlatDecal[] = [];
  // What each surface already holds, so nothing on it overlaps.
  const taken = new Map<string, Footprint[]>();
  rules.flats.forEach((rule, index) => {
    const rng = ruleRng(seed, index);
    const onSurface = taken.get(rule.surface.id) ?? [];
    taken.set(rule.surface.id, onSurface);
    const areas = rule.within ?? rule.surface.areas;
    for (let n = 0; n < rule.count; n++) {
      for (let attempt = 0; attempt < TRIES; attempt++) {
        const length = between(rng, rule.length);
        const width = length * between(rng, rule.aspect);
        const area = pick(rng, areas);
        if (!area) break;
        const x = area.x0 + rng() * (area.x1 - area.x0);
        const z = area.z0 + rng() * (area.z1 - area.z0);
        const wobble = (rng() - 0.5) * 0.5;
        const turn = rule.along === 'x' ? wobble : rule.along === 'z' ? Math.PI / 2 + wobble : rng() * Math.PI * 2;
        const variant = Math.floor(rng() * VARIANTS[rule.kind]);
        const rank = rankOf(rng);
        // A kerb's leaves pile against it: the atlas draws them thick along its bottom edge.
        const facing = rule.side === -1 ? turn + Math.PI : turn;
        const shape = footprint({ x, z, length, width, turn: facing });
        const onIt = rule.surface.areas.some((rect) => insideRect(shape, rect));
        const free =
          !rules.keepouts.some((circle) => touchesCircle(shape, circle)) &&
          !onSurface.some((other) => footprintsOverlap(shape, other));
        if (!onIt || !free) continue;
        onSurface.push(shape);
        flats.push({
          kind: rule.kind,
          surface: rule.surface.id,
          x,
          y: rule.surface.top + DECAL_LIFT,
          z,
          length,
          width,
          turn: facing,
          variant,
          rank,
        });
        break;
      }
    }
  });

  const walls: WallDecal[] = [];
  const onWall = new Map<string, { a0: number; a1: number; u0: number; u1: number }[]>();
  rules.walls.forEach((rule, index) => {
    const rng = ruleRng(seed, 100 + index);
    for (let n = 0; n < rule.count; n++) {
      for (let attempt = 0; attempt < TRIES; attempt++) {
        const wall = rule.walls[Math.floor(rng() * rule.walls.length)];
        if (!wall) break;
        const width = between(rng, rule.width);
        const height = between(rng, rule.height);
        const along = wall.from + width / 2 + rng() * (wall.to - wall.from - width);
        const up = wall.bottom + height / 2 + rng() * (wall.top - wall.bottom - height);
        const variant = Math.floor(rng() * VARIANTS[rule.kind]);
        const rank = rankOf(rng);
        if (wall.to - wall.from < width || wall.top - wall.bottom < height) continue;
        const box = { a0: along - width / 2, a1: along + width / 2, u0: up - height / 2, u1: up + height / 2 };
        const others = onWall.get(wall.id) ?? [];
        const overlaps = others.some((o) => box.a0 < o.a1 && box.a1 > o.a0 && box.u0 < o.u1 && box.u1 > o.u0);
        if (overlaps) continue;
        others.push(box);
        onWall.set(wall.id, others);
        walls.push({ kind: rule.kind, wall: wall.id, facing: wall.facing, at: wall.at, along, up, width, height, variant, rank });
        break;
      }
    }
  });

  const weeds: WeedTuft[] = [];
  const tufts: Keepout[] = [...rules.keepouts];
  rules.weeds.forEach((rule, index) => {
    const rng = ruleRng(seed, 200 + index);
    const lengths = rule.edges.map((e) => Math.hypot(e.x1 - e.x0, e.z1 - e.z0));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    for (let n = 0; n < rule.count; n++) {
      for (let attempt = 0; attempt < TRIES; attempt++) {
        let left = rng() * total;
        const e = rule.edges.find((_, i) => (left -= lengths[i] ?? 0) <= 0) ?? rule.edges[rule.edges.length - 1];
        if (!e) break;
        const k = rng();
        const x = e.x0 + (e.x1 - e.x0) * k;
        const z = e.z0 + (e.z1 - e.z0) * k;
        const width = 0.28 + rng() * 0.3;
        const height = 0.18 + rng() * 0.26;
        const turn = Math.atan2(e.z1 - e.z0, e.x1 - e.x0) + (rng() - 0.5) * 0.6;
        const variant = Math.floor(rng() * VARIANTS.weeds);
        const rank = rankOf(rng);
        const r = width / 2;
        if (!clear(x, z, r, tufts)) continue;
        tufts.push({ x, z, r });
        weeds.push({ x, y: e.y, z, turn, width, height, variant, rank });
        break;
      }
    }
  });
  return { flats, walls, weeds };
}

/** The pieces that show at this clutter: those ranked at or below it. Nothing at 0. */
export function scatter(rules: ScatterRules, seed: number, clutter: number): Scattered {
  const all = scatterAll(rules, seed);
  const shows = ({ rank }: { rank: number }) => rank <= clutter;
  return { flats: all.flats.filter(shows), walls: all.walls.filter(shows), weeds: all.weeds.filter(shows) };
}
