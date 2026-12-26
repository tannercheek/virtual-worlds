import { Box3, Group, Matrix4, Vector3, type Object3D } from 'three';
import { mulberry32, type Rng } from '../../engine/clock';
import { FACING_NORMAL, FACING_RIGHT, WindowBatch, type Facing } from '../kit';
import type { BulbShape } from './bulb';
import { Faces } from './faces';
import { bulbsOf, onGlass, windowStringPath, wirePath, type Bulb, type HolidayPiece, type Point, type Snowflakes, type Wreath, type KerbTree, type Garland } from './scatter';
import { card, roomTree } from './room-pieces';
import { BULBS_SIZE, DRESSING, DRESSING_SIZE, bulbCell, type Cell } from './textures';

/** The town's first warm window tint (kit/windows.ts), a little dimmer behind the tree. */
const ROOM_TINT = [1.0, 0.72, 0.44] as const;

/** One area's decorations, gathered by what they're drawn with. */
export class Dressing {
  readonly plain = new Faces([DRESSING_SIZE, DRESSING_SIZE]);
  /** The same for anything in a room, where snow never settles and the room's lights reach. */
  readonly indoors = { plain: new Faces([DRESSING_SIZE, DRESSING_SIZE]), bulbs: new Faces(BULBS_SIZE) };
  readonly bulbs: Record<Exclude<Bulb['state'], 'dead'>, Faces> = {
    steady: new Faces(BULBS_SIZE),
    'fade-0': new Faces(BULBS_SIZE),
    'fade-1': new Faces(BULBS_SIZE),
  };
  readonly treeWindows = new WindowBatch(mulberry32(1), [ROOM_TINT]);
  hasTreeWindow = false;
  /** Whole models, each with its own materials. */
  readonly models: Object3D[] = [];
}

/** What the pieces take from Kenney's Holiday Kit, or the stand-ins for it (D62). */
export interface HolidayModels {
  /** Null without the pack: the strings then have plain square bulbs. */
  bulb: BulbShape | null;
  tree: () => Object3D;
}

const WIRE = 0.028;
const THIN_WIRE = 0.014;
/** A square bulb is big for a real one, so it's still about a pixel from across the street. */
const BULB = { width: 0.075, height: 0.095 };
/** However steep its wire, a bulb hangs no further over than this, in radians. */
const MOST_TILT = 0.6;

export function addPiece(to: Dressing, item: HolidayPiece, models: HolidayModels): void {
  const { piece } = item;
  const rng = mulberry32(item.seed ^ 0x5bd1e995);
  const plain = item.indoors ? to.indoors.plain : to.plain;
  switch (piece.kind) {
    case 'wreath':
      return wreath(plain, piece, rng);
    case 'garland':
      return garland(plain, piece, rng);
    case 'kerb-tree':
      to.models.push(kerbTree(models.tree(), piece));
      return;
    case 'snowflakes':
      return snowflakes(plain, piece, rng);
    case 'string':
      wire(plain, wirePath(piece), piece.small ? THIN_WIRE : WIRE);
      for (const bulb of bulbsOf(item)) hangingBulb(facesFor(to, bulb, item.indoors), bulb, models.bulb);
      return;
    case 'window-string':
      wire(plain, windowStringPath(piece), WIRE);
      for (const bulb of bulbsOf(item)) hangingBulb(facesFor(to, bulb, item.indoors), bulb, models.bulb);
      return;
    case 'room-tree':
      roomTree(plain, piece, rng);
      for (const bulb of bulbsOf(item)) hangingBulb(facesFor(to, bulb, item.indoors), bulb, models.bulb);
      return;
    case 'card':
      return card(plain, piece);
    case 'window-tree': {
      const [nx, , nz] = FACING_NORMAL[piece.facing];
      const [x, y, z] = piece.at;
      // Just in front of the window that's there, covering it.
      to.treeWindows.add(x + nx * 0.02, y, z + nz * 0.02, piece.width, piece.height, piece.facing, 1, 1, 'always');
      to.hasTreeWindow = true;
      for (const bulb of bulbsOf(item)) flatBulb(facesFor(to, bulb, item.indoors), bulb, piece.facing, 0.055);
    }
  }
}

function wire(plain: Faces, path: readonly Point[], thickness: number): void {
  for (let i = 0; i < path.length - 1; i++) plain.bar(path[i] as Point, path[i + 1] as Point, thickness, DRESSING.wire);
}

/** Where a bulb's glass and its cap go, and the glass's place in its texture. */
interface BulbFaces {
  faces: Faces;
  cell: Cell;
  plain: Faces;
}

function facesFor(to: Dressing, bulb: Bulb, indoors: boolean): BulbFaces {
  const plain = indoors ? to.indoors.plain : to.plain;
  if (bulb.state === 'dead') return { faces: plain, cell: DRESSING.deadBulb, plain };
  return { faces: indoors ? to.indoors.bulbs : to.bulbs[bulb.state], cell: bulbCell(bulb.colour), plain };
}

/** One of Kenney's bulbs, hanging square to its wire as they do on the model. */
function hangingBulb(to: BulbFaces, bulb: Bulb, shape: BulbShape | null): void {
  if (!shape) return squareBulb(to, bulb);
  const { faces, cell, plain } = to;
  const [dx, dy, dz] = bulb.along;
  const level = Math.hypot(dx, dz);
  // On a wire running straight up or down there's no slope to follow, so it hangs plumb.
  const tilt = level < 0.2 ? 0 : Math.max(-MOST_TILT, Math.min(MOST_TILT, Math.atan2(dy, level)));
  const flat = level < 0.2 ? new Vector3(1, 0, 0) : new Vector3(dx / level, 0, dz / level);
  const up = new Vector3(0, Math.cos(tilt), 0).addScaledVector(flat, -Math.sin(tilt));
  const right = flat.clone().multiplyScalar(Math.cos(tilt)).add(new Vector3(0, Math.sin(tilt), 0));
  const place = new Matrix4().makeBasis(right, up, right.clone().cross(up)).scale(new Vector3().setScalar(bulb.size)).setPosition(...bulb.at);
  faces.triangles(shape.glass.points, shape.glass.normals, (point) => 1 + point.y / shape.drop, place, cell);
  plain.triangles(shape.cap.points, shape.cap.normals, () => 0.5, place, DRESSING.wire);
}

/** Without the pack: a small box's sides and bottom. It has no top, which snow would cover. */
function squareBulb({ faces, cell }: BulbFaces, bulb: Bulb): void {
  const [x, y, z] = bulb.at;
  const w = (BULB.width / 2) * bulb.size;
  const top = y - (WIRE / 2) * bulb.size;
  const low = top - BULB.height * bulb.size;
  const corners = [[-w, w], [w, w], [w, -w], [-w, -w]] as const;
  const at = (i: number, height: number): Point => {
    const [dx, dz] = corners[i % 4] ?? corners[0];
    return [x + dx, height, z + dz];
  };
  for (let i = 0; i < 4; i++) faces.quad(at(i, low), at(i + 1, low), at(i + 1, top), at(i, top), cell);
  faces.quad(at(3, low), at(2, low), at(1, low), at(0, low), cell);
}

/** A bulb against a window, seen only from outside. */
function flatBulb({ faces, cell }: BulbFaces, bulb: Bulb, facing: Facing, size: number): void {
  const at = plane(bulb.at, facing);
  const h = size / 2;
  // Clear of the wire, which runs through its middle.
  faces.quad(at(-h, -h, WIRE), at(h, -h, WIRE), at(h, h, WIRE), at(-h, h, WIRE), cell);
}

/** Points on a wall: right, up and out from `origin`, tilted by `roll`. */
function plane([x, y, z]: Point, facing: Facing, roll = 0) {
  const [nx, , nz] = FACING_NORMAL[facing];
  const [rx, , rz] = FACING_RIGHT[facing];
  const [cos, sin] = [Math.cos(roll), Math.sin(roll)];
  return (right: number, up: number, out: number): Point => {
    const across = right * cos - up * sin;
    const above = right * sin + up * cos;
    return [x + rx * across + nx * out, y + above, z + rz * across + nz * out];
  };
}

/** A knot, two loops and two uneven tails. */
function bow(plain: Faces, at: ReturnType<typeof plane>, size: number, out: number): void {
  const cell = DRESSING.bow;
  const s = size;
  plain.quad(at(-s, -s * 0.42, out), at(0, -s * 0.12, out + 0.02), at(0, s * 0.12, out + 0.02), at(-s * 0.92, s * 0.5, out), cell);
  plain.quad(at(0, -s * 0.12, out + 0.02), at(s * 0.95, -s * 0.36, out), at(s, s * 0.46, out), at(0, s * 0.12, out + 0.02), cell);
  plain.quad(at(-s * 0.62, -s * 1.5, out), at(-s * 0.26, -s * 1.6, out), at(0.02, 0, out + 0.015), at(-s * 0.2, 0, out + 0.015), cell);
  plain.quad(at(s * 0.2, -s * 1.25, out), at(s * 0.56, -s * 1.15, out), at(s * 0.2, 0, out + 0.015), at(-0.02, 0, out + 0.015), cell);
}

/** A thick ring of pine with sloping faces, so snow settles along its top, over a ragged one. */
function wreath(plain: Faces, piece: Wreath, rng: Rng): void {
  // Slightly lopsided: hung a few degrees off, and a bit out of round.
  const at = plane(piece.at, piece.facing, (rng() - 0.5) * 0.3);
  const outer = piece.size / 2;
  const squash = 0.94 + rng() * 0.05;
  const h = outer * 1.12;
  plain.quad(at(-h, -h * squash, 0.02), at(h, -h * squash, 0.02), at(h, h * squash, 0.02), at(-h, h * squash, 0.02), DRESSING.ring);
  const [rim, crest, hole] = [outer * 0.93, outer * 0.75, outer * 0.5];
  const depth = 0.1;
  const SEGMENTS = 10;
  const round = (i: number, r: number, out: number): Point => {
    const angle = (i / SEGMENTS) * Math.PI * 2;
    return at(Math.sin(angle) * r, Math.cos(angle) * r * squash, out);
  };
  for (let i = 0; i < SEGMENTS; i++) {
    plain.quad(round(i, crest, depth), round(i + 1, crest, depth), round(i + 1, rim, 0.02), round(i, rim, 0.02), DRESSING.needles);
    plain.quad(round(i, hole, 0.02), round(i + 1, hole, 0.02), round(i + 1, crest, depth), round(i, crest, depth), DRESSING.needles);
  }
  // Off to one side of the bottom, never quite centred.
  const lean = (rng() - 0.5) * 0.5;
  const knot = at(Math.sin(lean) * crest, -Math.cos(lean) * crest, 0);
  bow(plain, plane(knot, piece.facing, lean * 0.6), piece.size * 0.2, depth + 0.02);
}

/** Pine wound up a post, loosening toward the bottom where it has slipped, and a bow. */
function garland(plain: Faces, piece: Garland, rng: Rng): void {
  const TURNS = 3;
  const STEPS = 8;
  const start = rng() * Math.PI * 2;
  const reach = piece.post * Math.SQRT2 + 0.025;
  const points = Array.from({ length: TURNS * STEPS + 1 }, (_, i): Point => {
    const t = i / (TURNS * STEPS);
    const angle = start + t * TURNS * Math.PI * 2;
    const loose = reach + 0.05 * (1 - t) * (0.5 + 0.5 * rng());
    return [piece.x + Math.cos(angle) * loose, piece.bottom + (piece.top - piece.bottom) * t ** 1.15, piece.z + Math.sin(angle) * loose];
  });
  for (let i = 0; i < points.length - 1; i++) plain.bar(points[i] as Point, points[i + 1] as Point, 0.13, DRESSING.needles);
  bow(plain, plane([piece.x, piece.top - 0.12, piece.z], piece.facing, (rng() - 0.5) * 0.3), 0.16, reach + 0.1);
}

/** How far the tree's lowest branches are pressed flat under it, in metres. */
const PRESSED = 0.13;

/**
 * The tree on its side, its widest branches flattened by its weight so its tip nearly reaches
 * the ground. `turn` is about the vertical, 0 with the tip to the east.
 */
function kerbTree(tree: Object3D, { at: [x, y, z], turn }: KerbTree): Object3D {
  const size = new Box3().setFromObject(tree).getSize(new Vector3());
  // Its branches start about a sixth of the way up. Resting on them, it leans toward its tip.
  tree.rotation.z = -(Math.PI / 2 + Math.atan2(size.x / 2 - 2 * PRESSED, size.y * 0.82));
  const lying = new Group();
  lying.add(tree);
  const bounds = new Box3().setFromObject(lying);
  const middle = bounds.getCenter(new Vector3());
  tree.position.sub(new Vector3(middle.x, bounds.min.y + PRESSED, middle.z));
  lying.position.set(x, y, z);
  lying.rotation.y = turn;
  return lying;
}

/** Cut from paper by a class, taped up at whatever height each could reach. */
function snowflakes(plain: Faces, piece: Snowflakes, rng: Rng): void {
  for (let i = 0; i < piece.count; i++) {
    // Kept off the frame at either side.
    const u = 0.17 + (0.66 * (i + (rng() - 0.5) * 0.3)) / Math.max(1, piece.count - 1);
    const v = 0.3 + rng() * 0.45;
    const half = (piece.size ?? 0.38) * (0.5 + rng() * 0.184);
    const at = plane(onGlass(piece, u, v, 0), piece.facing, rng() * 0.8);
    plain.quad(at(-half, -half, 0.03), at(half, -half, 0.03), at(half, half, 0.03), at(-half, half, 0.03), DRESSING.snowflake);
  }
}
