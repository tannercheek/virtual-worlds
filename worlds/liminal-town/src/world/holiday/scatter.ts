import type { Vector3 } from 'three';
import { mulberry32, type Rng } from '../../engine/clock';
import type { Facing } from '../kit';
import type { Rect } from '../layout';

/**
 * Where a holiday's decorations go (step 6.1, DESIGN §18), in the style of the clutter's
 * scatter rules (step 2.5): plain data in and out, with no three.js. Every rule lays out its
 * full set, as if Clutter were at 1, and gives each piece a rank. A piece shows when its rank
 * is at most the slider, so turning it up only ever adds pieces. Anchors have rank 0, so
 * they show whenever the holiday is on.
 */

export type Point = readonly [x: number, y: number, z: number];

/** On a wall, a door or a pole: the middle of its back, and the way it faces. */
interface Hung {
  at: Point;
  facing: Facing;
}
/** On window glass, covering a pane this big. */
interface OnGlass extends Hung {
  width: number;
  height: number;
}

export interface Wreath extends Hung {
  kind: 'wreath';
  /** Across, in metres. */
  size: number;
}
/** Bulbs on a wire, hung from hook to hook and drooping between them. */
export interface LightString {
  kind: 'string';
  hooks: readonly Point[];
  /** How far a level metre and a half of it droops, in metres. */
  droop: number;
  /** The little bulbs people string up in a room, closer together than the ones for a street. */
  small?: true;
}
/** Bulbs taped round the inside of a window. */
export interface WindowString extends OnGlass {
  kind: 'window-string';
}
/** A small tree in a lit room, seen through the window. */
export interface WindowTree extends OnGlass {
  kind: 'window-tree';
}
/** Greenery wound round a lamp post, with a bow. */
export interface Garland {
  kind: 'garland';
  x: number;
  z: number;
  bottom: number;
  top: number;
  /** Half the post's width. */
  post: number;
  /** The way its bow faces. */
  facing: Facing;
}
/** A tree already thrown out, lying where the bin lorry might take it. */
export interface KerbTree {
  kind: 'kerb-tree';
  /** The ground under its middle. */
  at: Point;
  /** About the vertical, in radians. 0 lies along x, its tip to the east. */
  turn: number;
}
/** Paper cut-outs taped to a pane. */
export interface Snowflakes extends OnGlass {
  kind: 'snowflakes';
  count: number;
  /** The smallest one's width, in metres. The biggest is about a third more. */
  size?: number;
}
/** A small tree in a pot, standing in a room, with bulbs wound round it. */
export interface RoomTree {
  kind: 'room-tree';
  /** What it stands on, under its middle. */
  at: Point;
  height: number;
  bulbs: number;
}
/** A folded card standing open on a table. */
export interface Card {
  kind: 'card';
  /** The table under the fold's foot. */
  at: Point;
  /** About the vertical, in radians. 0 has its picture facing south. */
  turn: number;
}

export type Decoration = Wreath | LightString | WindowString | WindowTree | Garland | KerbTree | Snowflakes | RoomTree | Card;

/** A decoration put exactly here: an anchor (rank 0) or one placed by hand. */
export interface Placed {
  id: string;
  rank: number;
  piece: Decoration;
  /** Inside a room: no snow settles on it, room lights reach it, and its bulbs never fade (DESIGN §12). */
  indoors?: boolean;
  /** Settles whether its bulbs are mixed colours. Left out, the area's rule decides. */
  coloured?: boolean;
}

/** Places a kind of decoration could go, of which only some are used, picked by the seed. */
export interface Pool {
  id: string;
  /** How many of the spots are used at full clutter. */
  count: number;
  /** Each spot's pieces come in together or one after another: the first, then the rest. */
  spots: readonly (readonly Decoration[])[];
}

export interface HolidayRules {
  area: string;
  bounds: Rect;
  seed: number;
  placed: readonly Placed[];
  pools: readonly Pool[];
  /** The building its indoor pieces are in, if they fade with it seen from outside (D76). */
  building?: Rect;
  /** For a room that can only be seen from some places: whether this camera could see in. */
  seenFrom?: (camera: Vector3) => boolean;
}

export type BulbColour = 'warm' | 'red' | 'blue' | 'amber' | 'green';
/** DESIGN §18's mix for a coloured string, in the order they repeat on it. */
export const COLOUR_ORDER: readonly BulbColour[] = ['red', 'blue', 'amber', 'green'];

export interface Bulb {
  at: Point;
  /** The way its wire runs there, one metre long: a bulb hangs square to it. */
  along: Point;
  colour: BulbColour;
  /** Dead, steady, or fading slowly with one of the fade groups. */
  state: 'dead' | 'steady' | `fade-${0 | 1}`;
  /** Against a street string's bulb, which is 1. */
  size: number;
}

export interface HolidayPiece {
  id: string;
  rank: number;
  piece: Decoration;
  /** Decides everything small about it: how it hangs, which bulbs are dead. */
  seed: number;
  /** For anything with bulbs: whether they're mixed colours or all warm white. */
  coloured: boolean;
  indoors: boolean;
}

/** Between two bulbs on a string, in metres. */
const BULB_GAP = 0.36;
/** A room's small bulbs: how far apart, and how big against a street string's. */
const SMALL_GAP = 0.24;
const SMALL_BULB = 0.42;
const DEAD_SHARE = 0.1;
const FADING_SHARE = 0.16;

export const hasString = (piece: Decoration): piece is LightString | WindowString =>
  piece.kind === 'string' || piece.kind === 'window-string';

/** The seed's own pick of `count` of the list, in a random order. */
function pickSome<T>(rng: Rng, list: readonly T[], count: number): T[] {
  const left = [...list];
  const picked: T[] = [];
  while (picked.length < count && left.length > 0) picked.push(...left.splice(Math.floor(rng() * left.length), 1));
  return picked;
}

/** Every piece the rules make at full clutter, each with its rank. */
export function holidayAll(rules: HolidayRules): HolidayPiece[] {
  const pieces: Placed[] = rules.placed.map((placed) => ({ ...placed }));
  rules.pools.forEach((pool, index) => {
    // A pool's own sequence, so changing one never moves another's pieces.
    const rng = mulberry32((rules.seed ^ Math.imul(index + 1, 0x9e3779b1)) | 0);
    pickSome(rng, pool.spots, pool.count).forEach((spot, i) => {
      // One in each equal share of the slider, so the pool fills in steadily as it's turned up.
      const rank = (i + 1 - rng() * 0.8) / pool.count;
      spot.forEach((piece, k) => {
        // A second piece on the same spot comes in halfway between the first and full.
        pieces.push({ id: `${pool.id}-${i}${k > 0 ? `-${k}` : ''}`, rank: rank + (1 - rank) * (k / spot.length), piece });
      });
    });
  });
  // The string an area shows first is its coloured one and the rest are warm white, so every
  // area with strings has its colour at any Clutter, and about one string in three is coloured.
  const first = pieces.filter(({ piece }) => hasString(piece)).sort((a, b) => a.rank - b.rank)[0];
  return pieces.map((piece, i) => ({
    ...piece,
    seed: (rules.seed + Math.imul(i + 1, 0x632be5ab)) | 0,
    coloured: piece.coloured ?? (piece === first || piece.piece.kind === 'window-tree' || piece.piece.kind === 'room-tree'),
    indoors: piece.indoors ?? false,
  }));
}

/** The pieces that show at this clutter: the anchors, and those ranked at or below it. */
export function holidayPieces(rules: HolidayRules, clutter: number): HolidayPiece[] {
  return holidayAll(rules).filter(({ rank }) => rank <= clutter);
}

const mix = (a: Point, b: Point, t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The wire from hook to hook, as short straight pieces: only its level parts droop. */
export function wirePath({ hooks, droop }: LightString, piecesPerSwag = 7): Point[] {
  const path: Point[] = [];
  for (let i = 0; i < hooks.length - 1; i++) {
    const [a, b] = [hooks[i] as Point, hooks[i + 1] as Point];
    const dip = droop * Math.min(1, Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.5);
    for (let k = i === 0 ? 0 : 1; k <= piecesPerSwag; k++) {
      const t = k / piecesPerSwag;
      const [x, y, z] = mix(a, b, t);
      path.push([x, y - dip * 4 * t * (1 - t), z]);
    }
  }
  return path;
}

/** Points along a path, about `gap` apart and never quite evenly. */
function alongPath(path: readonly Point[], rng: Rng, gap = BULB_GAP): Pick<Bulb, 'at' | 'along'>[] {
  const points: Pick<Bulb, 'at' | 'along'>[] = [];
  let until = gap * 0.5;
  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = [path[i] as Point, path[i + 1] as Point];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    let done = 0;
    while (length - done >= until) {
      done += until;
      points.push({ at: mix(a, b, done / length), along: [(b[0] - a[0]) / length, (b[1] - a[1]) / length, (b[2] - a[2]) / length] });
      until = gap * (0.88 + rng() * 0.24);
    }
    until -= length - done;
  }
  return points;
}

/** The bulbs of a string, of a window's string or of a tree. None for the rest. */
export function bulbsOf({ piece, seed, coloured, indoors }: HolidayPiece): Bulb[] {
  const rng = mulberry32(seed);
  let points: Pick<Bulb, 'at' | 'along'>[];
  if (piece.kind === 'string') points = alongPath(wirePath(piece), rng, piece.small ? SMALL_GAP : BULB_GAP);
  else if (piece.kind === 'window-string') points = alongPath(windowStringPath(piece), rng);
  else if (piece.kind === 'window-tree') points = TREE_BULBS.map(([u, v]) => ({ at: onGlass(piece, u, v, BULB_OFF_GLASS), along: [1, 0, 0] }));
  else if (piece.kind === 'room-tree') points = treeBulbs(piece, rng);
  else return [];
  const size = piece.kind === 'room-tree' ? treeBulbSize(piece) : piece.kind === 'string' && piece.small ? SMALL_BULB : 1;
  const start = Math.floor(rng() * COLOUR_ORDER.length);
  return points.map((place, i) => {
    const roll = rng();
    const group = rng() < 0.5 ? 'fade-0' : 'fade-1';
    // A room has one light that may flicker, and it's never these.
    const fade = indoors ? 'steady' : group;
    return {
      ...place,
      colour: coloured ? (COLOUR_ORDER[(start + i) % COLOUR_ORDER.length] ?? 'red') : 'warm',
      state: roll < DEAD_SHARE ? 'dead' : roll < DEAD_SHARE + FADING_SHARE ? fade : 'steady',
      size,
    };
  });
}

/* ---------------------------------------------------------------- a room's tree */

/** The tree's tiers of branches, as shares of its height: foot, tip, and how far the foot reaches. */
export const TREE_TIERS = [
  { foot: 0.22, tip: 0.62, reach: 0.27 },
  { foot: 0.44, tip: 0.82, reach: 0.215 },
  { foot: 0.64, tip: 1, reach: 0.15 },
] as const;

/** How far out the branches come at this share of the height, itself a share of it. */
const treeReach = (up: number): number =>
  Math.max(0, ...TREE_TIERS.filter(({ foot }) => up >= foot).map(({ foot, tip, reach }) => reach * (1 - (up - foot) / (tip - foot))));

/** Small on a tabletop tree, and up to a street bulb's half on one that stands on the floor. */
const treeBulbSize = ({ height }: RoomTree): number => Math.min(0.5, 0.16 + height * 0.25);

/** Wound up the tree, thinning out with it, and hung on the branches' faces. */
function treeBulbs({ at: [x, y, z], height, bulbs }: RoomTree, rng: Rng): Pick<Bulb, 'at' | 'along'>[] {
  const turn = rng() * Math.PI * 2;
  return Array.from({ length: bulbs }, (_, i) => {
    // A cone has more face near its foot, so more of the bulbs go there.
    const up = 0.27 + 0.65 * (1 - Math.sqrt(1 - (i + 0.5) / bulbs)) + (rng() - 0.5) * 0.03;
    // The golden angle: no two ever line up.
    const angle = turn + i * 2.4 + (rng() - 0.5) * 0.3;
    const out = (treeReach(up) + 0.012) * height;
    return {
      at: [x + Math.cos(angle) * out, y + up * height, z + Math.sin(angle) * out],
      along: [-Math.sin(angle), 0, Math.cos(angle)],
    };
  });
}

/* ---------------------------------------------------------------- on glass */

const OUT: Record<Facing, readonly [number, number]> = { pz: [0, 1], nz: [0, -1], px: [1, 0], nx: [-1, 0] };
/** Which way is right, looking at a wall that faces this way. */
const RIGHT: Record<Facing, readonly [number, number]> = { pz: [1, 0], nz: [-1, 0], px: [0, -1], nx: [0, 1] };

const BULB_OFF_GLASS = 0.07;

/** A point on a pane: `u` and `v` run 0–1 across it and up it, `out` metres in front. */
export function onGlass({ at: [x, y, z], facing, width, height }: OnGlass, u: number, v: number, out: number): Point {
  const [ox, oz] = OUT[facing];
  const [rx, rz] = RIGHT[facing];
  const across = (u - 0.5) * width;
  return [x + ox * out + rx * across, y + (v - 0.5) * height, z + oz * out + rz * across];
}

/** Up one side of the window, across the top and part of the way down the other. */
export function windowStringPath(piece: WindowString): Point[] {
  return ([[0.1, 0.12], [0.1, 0.88], [0.5, 0.82], [0.9, 0.88], [0.9, 0.4]] as const).map(([u, v]) => onGlass(piece, u, v, BULB_OFF_GLASS));
}

/** Where bulbs sit on the tree drawn in the window (textures.ts), across and up the pane. */
const TREE_BULBS = [[0.5, 0.66], [0.42, 0.54], [0.58, 0.5], [0.35, 0.38], [0.52, 0.36], [0.31, 0.22], [0.47, 0.2], [0.66, 0.24]] as const;
