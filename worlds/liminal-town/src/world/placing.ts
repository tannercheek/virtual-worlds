import {
  BufferGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  Vector2,
  Vector3,
  type Camera,
  type Intersection,
  type Material,
  type Object3D,
} from 'three';
import type { Vec3 } from '../engine/io';
import { gatherSurfaces } from '../engine/surfaces';

/**
 * Where a click in the picture stands the person, or sits him (step 7.5). Only used while
 * placing: what's drawn depends on nothing but the place that was found.
 */

/** Flat enough to stand on. */
const FLOOR = 0.6;
/** Clicking a wall stands him this far out from it. */
const FROM_WALL = 0.4;
/** Further than this is all fog. */
const FURTHEST = 250;

/** A seat is this far above the floor in front of it. Higher, and his feet hang. */
const SEAT = { low: 0.28, high: 1.3 } as const;
/** How far from a click a seat's edge is looked for, how far his middle sits back from it, and where else it's measured. */
const EDGE = { within: 0.75, step: 0.05, back: 0.2, beside: 0.12, gaps: [0.04, 0.08] } as const;
/** Room his knees need in front of the edge. */
const KNEES = 0.35;
const ROUND = 16;
/** All that decides whether something is a seat is this near. */
const REACH = 2;
/**
 * A far seat is a few pixels tall, and a slatted one has gaps, so a click that just misses
 * counts. These are shares of half the picture, nearest first.
 */
const NEARBY: readonly Vector2[] = [
  new Vector2(0, 0),
  ...[0.012, 0.025, 0.04].flatMap((far) =>
    [Math.PI / 2, -Math.PI / 2, 0, Math.PI].map((way) => new Vector2((Math.cos(way) * far * 9) / 16, Math.sin(way) * far)),
  ),
];

export interface Seat {
  p: Vec3;
  /** Radians about the vertical: 0 faces south (+z). */
  facing: number;
}

const ray = new Raycaster();
const DOWN = new Vector3(0, -1, 0);

const round = (value: number): number => Math.round(value * 100) / 100 || 0;
const asPlace = ({ x, y, z }: Vector3): Vec3 => [round(x), round(y), round(z)];

function isShown(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

/** Glass is looked through, and so are leaves, whose cards are mostly holes. */
function isOpaque(material: Material | undefined): boolean {
  if (!material || material.transparent) return false;
  const { uniforms } = material as Material & { uniforms?: Record<string, { value: unknown } | undefined> };
  return !(Number(uniforms?.uAlphaTest?.value) > 0);
}

function isSolid(hit: Intersection): boolean {
  const { material } = hit.object as Object3D & { material?: Material | Material[] };
  const one = Array.isArray(material) ? material[hit.face?.materialIndex ?? 0] : material;
  return !!hit.face && isOpaque(one) && isShown(hit.object);
}

/** Only for measuring against: it's never drawn. */
const MEASURED = new MeshBasicMaterial({ side: DoubleSide });

/**
 * What's solid within `reach` of a point, as one small mesh. Finding a seat's edge takes
 * hundreds of rays: against the whole merged town that's seconds, against this milliseconds.
 */
function solidsNear(root: Object3D, centre: Vector3, reach: number): Mesh {
  const surfaces = gatherSurfaces({ root, ignore: new Set() }, centre, reach, (object) => {
    const { material } = object as Mesh;
    return [material].flat().some(isOpaque) && isShown(object);
  });
  const corners = surfaces.flatMap(({ triangle: { a, b, c } }) => [a, b, c]);
  return new Mesh(new BufferGeometry().setFromPoints(corners), MEASURED);
}

const firstSolid = (root: Object3D): Intersection | undefined => ray.intersectObject(root, true).find(isSolid);

const facingOf = (hit: Intersection): Vector3 =>
  (hit.face?.normal.clone() ?? new Vector3(0, 1, 0)).transformDirection(hit.object.matrixWorld);

/** The first thing below `from`, no further down than `reach`. */
function below(root: Object3D, from: Vector3, reach = 40): Vector3 | undefined {
  ray.set(from, DOWN);
  ray.far = reach;
  return firstSolid(root)?.point.clone();
}

function clicked(root: Object3D, camera: Camera, at: Vector2): { point: Vector3; normal: Vector3 } | undefined {
  camera.updateMatrixWorld();
  ray.setFromCamera(at, camera);
  ray.far = FURTHEST;
  const hit = firstSolid(root);
  return hit && { point: hit.point.clone(), normal: facingOf(hit) };
}

/** What's underfoot where the picture was clicked, or at the foot of the wall that was. */
export function standingSpot(root: Object3D, camera: Camera, at: Vector2): Vec3 | undefined {
  const hit = clicked(root, camera, at);
  if (!hit) return undefined;
  if (hit.normal.y >= FLOOR) return asPlace(hit.point);
  const out = hit.normal.setY(0);
  if (out.lengthSq() > 0) out.setLength(FROM_WALL);
  const foot = below(root, hit.point.add(out));
  return foot && asPlace(foot);
}

/** The edge of the seat that was clicked, or the nearest one to the click. Undefined if there's none. */
export function sittingSpot(root: Object3D, camera: Camera, at: Vector2): Seat | undefined {
  const viewer = camera.getWorldPosition(new Vector3());
  for (const near of NEARBY) {
    const top = seatTop(root, camera, at.clone().add(near));
    const seat = top && seatAt(root, top, viewer);
    if (seat) return seat;
  }
  return undefined;
}

function seatTop(root: Object3D, camera: Camera, at: Vector2): Vector3 | undefined {
  const hit = clicked(root, camera, at);
  if (!hit || hit.normal.y >= FLOOR) return hit?.point;
  // A bench's front: its seat is just behind and a little above.
  return below(root, hit.point.addScaledVector(hit.normal.setY(0), -0.12).add(new Vector3(0, 0.45, 0)), 0.6);
}

/** Which way someone would sit here: over the nearest edge with room for his legs. */
export function seatAt(town: Object3D, top: Vector3, viewer: Vector3): Seat | undefined {
  const root = solidsNear(town, top, REACH);
  const toViewer = Math.atan2(viewer.x - top.x, viewer.z - top.z);
  let best: { cost: number; facing: number } | undefined;
  for (let i = 0; i < ROUND; i++) {
    const facing = toViewer + (i / ROUND) * Math.PI * 2;
    const ahead = new Vector3(Math.sin(facing), 0, Math.cos(facing));
    const edge = edgeAlong(root, top, ahead);
    if (edge === undefined) continue;
    // Something in the way, such as the bench's own back.
    ray.set(top.clone().add(new Vector3(0, 0.14, 0)), ahead);
    ray.far = edge + KNEES;
    if (firstSolid(root)) continue;
    // Straight over the edge beats slantwise, and of two edges alike, the one towards the camera.
    const turned = Math.min(i, ROUND - i) / ROUND;
    const cost = edge + turned * 0.1;
    if (best && best.cost <= cost) continue;
    best = { cost, facing };
  }
  if (!best) return undefined;
  const facing = squareTo(root, top, best.facing);
  const ahead = new Vector3(Math.sin(facing), 0, Math.cos(facing));
  const edge = edgeAlong(root, top, ahead);
  return edge === undefined ? undefined : { p: asPlace(top.clone().addScaledVector(ahead, edge - EDGE.back)), facing };
}

/** The same way, turned to be square with the seat's edge, measured a little to either side. */
function squareTo(root: Object3D, top: Vector3, facing: number): number {
  const ahead = new Vector3(Math.sin(facing), 0, Math.cos(facing));
  const right = new Vector3(Math.cos(facing), 0, -Math.sin(facing));
  const [there, here] = [EDGE.beside, -EDGE.beside].map((side) =>
    edgeAlong(root, top.clone().addScaledVector(right, side), ahead),
  );
  if (there === undefined || here === undefined) return facing;
  const turn = Math.atan2(there - here, EDGE.beside * 2);
  // More than half a step of the search is a corner, not a slant.
  return Math.abs(turn) <= (Math.PI / ROUND) * 1.2 ? facing - turn : facing;
}

/** How far ahead the seat ends, if it ends in a drop of a seat's height. */
function edgeAlong(root: Object3D, top: Vector3, ahead: Vector3): number | undefined {
  const dropAt = (away: number): number => {
    const floor = below(root, top.clone().addScaledVector(ahead, away).add(new Vector3(0, 0.1, 0)));
    return floor ? top.y - floor.y : Infinity;
  };
  for (let away: number = EDGE.step; away <= EDGE.within; away += EDGE.step) {
    const drop = dropAt(away);
    if (drop < SEAT.low) continue;
    // The gap between two slats isn't the edge: the seat carries on past it.
    if (EDGE.gaps.some((past) => dropAt(away + past) < SEAT.low)) continue;
    if (drop > SEAT.high) return undefined;
    let on = away - EDGE.step;
    let off = away;
    for (let i = 0; i < 5; i++) {
      const middle = (on + off) / 2;
      if (dropAt(middle) < SEAT.low) on = middle;
      else off = middle;
    }
    return off;
  }
  return undefined;
}

/** Where he stands when he gets up: on the floor a step ahead of the seat. */
export function standUp(root: Object3D, [x, y, z]: Vec3, facing: number): Vec3 {
  const ahead = new Vector3(x + Math.sin(facing) * 0.5, y + 0.1, z + Math.cos(facing) * 0.5);
  const floor = below(root, ahead);
  return floor ? asPlace(floor) : [x, y, z];
}
