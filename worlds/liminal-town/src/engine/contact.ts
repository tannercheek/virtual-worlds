import type { Vector3 } from 'three';
import type { NearSurface } from './surface-index';

/**
 * What an upright body touches (step 7.10): the nearest edge of anything in its way, seen from
 * straight above. The body is a round column, so only the part of each surface between its foot
 * and its head counts.
 */
export interface Contact {
  /** The nearest point, on the ground plan. */
  x: number;
  z: number;
  distance: number;
}

/**
 * The nearest surface to `x`, `z` between the heights `y0` and `y1`, if any is closer than
 * `within`. A distance of 0 means the middle of the body is over or under part of it.
 */
export function nearestContact(
  surfaces: readonly NearSurface[],
  x: number,
  z: number,
  y0: number,
  y1: number,
  within: number,
): Contact | undefined {
  let nearest: Contact | undefined;
  let closest = within;
  for (const surface of surfaces) {
    if (surface.y1 <= y0 || surface.y0 >= y1) continue;
    if (Math.hypot(surface.middle.x - x, surface.middle.z - z) - surface.radius >= closest) continue;
    const { a, b, c } = surface.triangle;
    const found = nearestOnOutline(between([a, b, c], y0, y1), x, z);
    if (!found || found.distance >= closest) continue;
    nearest = found;
    closest = found.distance;
  }
  return nearest;
}

type Point = readonly [x: number, y: number, z: number];

/** The part of a triangle between two heights: a shape of up to five corners. */
function between(triangle: readonly Vector3[], y0: number, y1: number): Point[] {
  const points = triangle.map(({ x, y, z }): Point => [x, y, z]);
  return cut(cut(points, y0, 1), y1, -1);
}

/** Cuts away what's below `height`, or above it when `side` is −1. */
function cut(points: readonly Point[], height: number, side: 1 | -1): Point[] {
  const kept: Point[] = [];
  points.forEach((from, i) => {
    const to = points[(i + 1) % points.length] ?? from;
    const [fromIn, toIn] = [(from[1] - height) * side >= 0, (to[1] - height) * side >= 0];
    if (fromIn) kept.push(from);
    if (fromIn === toIn) return;
    const share = (height - from[1]) / (to[1] - from[1]);
    kept.push([from[0] + (to[0] - from[0]) * share, height, from[2] + (to[2] - from[2]) * share]);
  });
  return kept;
}

function nearestOnOutline(points: readonly Point[], x: number, z: number): Contact | undefined {
  let nearest: Contact | undefined;
  let [left, right] = [false, false];
  points.forEach(([ax, , az], i) => {
    const [bx, , bz] = points[(i + 1) % points.length] ?? [ax, 0, az];
    const [dx, dz] = [bx - ax, bz - az];
    const length2 = dx * dx + dz * dz;
    const side = dx * (z - az) - dz * (x - ax);
    if (length2 > 1e-12) {
      if (side > 1e-9) left = true;
      else if (side < -1e-9) right = true;
      // On the edge's own line: over the shape's border at best, which the distance finds.
      else [left, right] = [true, true];
    }
    const along = length2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / length2)) : 0;
    const [px, pz] = [ax + dx * along, az + dz * along];
    const distance = Math.hypot(x - px, z - pz);
    if (!nearest || distance < nearest.distance) nearest = { x: px, z: pz, distance };
  });
  // The same side of every edge is inside.
  if (nearest && left !== right) return { x, z, distance: 0 };
  return nearest;
}
