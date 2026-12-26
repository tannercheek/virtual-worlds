import { Ray, Vector3, type Mesh } from 'three';
import { nearestContact, type Contact } from '../engine/contact';
import type { NearSurface } from '../engine/surface-index';
import { EYE_HEIGHT } from './landing';

/**
 * How someone walking or jumping stands among the triangles round them (steps 7.10 and 7.10b):
 * what they can get onto, what they'd touch, and what's underfoot. `walking.ts` moves them.
 */

/** The highest thing stepped up onto. A bench is 0.45, so it's in the way. */
export const STEP = 0.4;
/** Anything lower than this over the floor is in the way of the head. */
export const HEAD = EYE_HEIGHT + 0.1;
/** How far the feet are drawn up in the air to get onto something. With the jump, that's a picnic table (0.78). */
export const TUCK = 0.35;
/** And to get over something with no top to stand on: not much, so a picket fence can't be jumped even from a kerb. */
export const OVER = 0.1;
/** A top is at least this deep, in metres. Fences are thinner. */
const TOP = 0.1;

export interface Spot {
  x: number;
  z: number;
  /** The height of the walker's feet. */
  feet: number;
  /** The height of the floor under them: the same, except in the air. */
  floor: number;
}

export type Footing = Pick<Spot, 'feet' | 'floor'>;

export interface Touch extends Contact {
  /** How far away it has to be kept. */
  room: number;
}

/** The highest thing that can be stepped or climbed onto from here. Anything over it is in the way. */
export const reachOf = ({ feet, floor }: Footing): number => Math.max(feet + TUCK, floor + STEP);

/** The nearest thing between two heights that's closer than `room`. */
export function touch(surfaces: readonly NearSurface[], x: number, z: number, low: number, high: number, room: number): Touch | undefined {
  const contact = nearestContact(surfaces, x, z, low, high, room);
  return contact && contact.distance <= room - 1e-4 ? { ...contact, room } : undefined;
}

const hit = new Vector3();
const DOWN = new Vector3(0, -1, 0);
const downwards = new Ray(new Vector3(), DOWN);

/** Everything facing up below a point. */
export function underfoot(surfaces: readonly NearSurface[], x: number, y: number, z: number): { height: number; mesh: Mesh }[] {
  downwards.origin.set(x, y, z);
  return surfaces.flatMap(({ triangle: { a, b, c }, middle, radius, y0, mesh }) => {
    if (y0 > y || Math.hypot(middle.x - x, middle.z - z) > radius) return [];
    return downwards.intersectTriangle(a, b, c, true, hit) ? [{ height: hit.y, mesh }] : [];
  });
}

/** Whether nothing stands between two places at the same height. */
export function canSee(surfaces: readonly NearSurface[], x: number, y: number, z: number, toX: number, toZ: number): boolean {
  const length = Math.hypot(toX - x, toZ - z);
  if (length === 0) return true;
  const ray = new Ray(new Vector3(x, y, z), new Vector3((toX - x) / length, 0, (toZ - z) / length));
  return !surfaces.some(
    ({ triangle: { a, b, c }, y0, y1 }) => y0 <= y && y1 >= y && ray.intersectTriangle(a, b, c, false, hit) && hit.distanceTo(ray.origin) <= length,
  );
}

/** Whether something touched has a top to stand on, between these heights, rather than being a fence. */
export function hasTop(surfaces: readonly NearSurface[], { x: atX, z: atZ, distance }: Contact, x: number, z: number, low: number, high: number): boolean {
  const on = distance < 1e-6 ? 0 : TOP / distance;
  return underfoot(surfaces, atX + (atX - x) * on, high, atZ + (atZ - z) * on).some(({ height }) => height > low - 0.02);
}
