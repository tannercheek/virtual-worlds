import { Ray, Vector3 } from 'three';
import type { CameraView } from '../engine/camera';
import { distanceToSurfaces, gatherSurfaces, type Surface, type Surroundings } from '../engine/surfaces';
import { buildingAt, nearestDoor } from './buildings';
import type { Facing } from './kit';
import { terrain } from './terrain';

/**
 * Where a click in the town map puts the camera (step 7.4): at eye height over whatever is
 * underfoot there, outside the door if the click was on a building, and a step aside if
 * something such as a car or a tree is in the way.
 */

/** Eye level (DESIGN §15). */
export const EYE_HEIGHT = 1.6;
/** Out from the door: far enough to see the front, near enough to stay on its side of the road. */
const FROM_DOOR = 4;
/** Kerbs, porches and steps up to this high are stood on. Anything higher is in the way. */
const STEP_UP = 0.65;
/** Nothing may be closer than this to the eye, or to a point at waist height. */
const CLEAR = 0.35;
const WAIST = 0.9;
/** How far to look for a clear spot, in rings this far apart, and how many places on each. */
const FURTHEST = 10;
const RING = 0.5;
const ROUND = 16;
/** Faces seen from behind on every side, all this near, mean the point is inside something. */
const SOLID = 4;

export type Landing = Pick<CameraView, 'p' | 'yaw' | 'pitch'>;

const OUTWARD: Readonly<Record<Facing, readonly [x: number, z: number]>> = {
  pz: [0, 1],
  nz: [0, -1],
  px: [1, 0],
  nx: [-1, 0],
};
const SIDEWAYS = Object.values(OUTWARD).map(([x, z]) => new Vector3(x, 0, z));

/** `yaw` is the way the camera looks now, kept unless there's a door to face. */
export function landingAt(x: number, z: number, yaw: number, surroundings: Surroundings): Landing {
  const building = buildingAt(x, z);
  let [toX, toZ, facing] = [x, z, yaw];
  if (building) {
    const door = nearestDoor(building, x, z);
    const [outX, outZ] = OUTWARD[door.facing];
    toX = door.at[0] + outX * FROM_DOOR;
    toZ = door.at[1] + outZ * FROM_DOOR;
    // Looking back at the door. Yaw 0 looks north, along −z.
    facing = Math.atan2(outX, outZ);
  }
  const centre = new Vector3(toX, groundAt(toX, toZ) + 1, toZ);
  const surfaces = gatherSurfaces(surroundings, centre, FURTHEST + EYE_HEIGHT);
  return { p: clearSpot(toX, toZ, surfaces), yaw: facing, pitch: 0 };
}

const groundAt = (x: number, z: number): number => terrain().heightAt(x, z);

/** The place itself if there's room to stand, or the nearest place that has some. */
function clearSpot(x: number, z: number, surfaces: readonly Surface[]): [number, number, number] {
  for (let away = 0; away <= FURTHEST; away += RING) {
    for (let i = 0; i < (away === 0 ? 1 : ROUND); i++) {
      const angle = (i / ROUND) * Math.PI * 2;
      const [px, pz] = [x + Math.sin(angle) * away, z + Math.cos(angle) * away];
      if (buildingAt(px, pz)) continue;
      const floor = floorAt(px, pz, surfaces);
      const free = [EYE_HEIGHT, WAIST].every((height) => isFree(new Vector3(px, floor + height, pz), surfaces));
      if (free) return [px, floor + EYE_HEIGHT, pz];
    }
  }
  // Nowhere to stand within reach, which the town has no example of: the spot asked for.
  return [x, floorAt(x, z, surfaces) + EYE_HEIGHT, z];
}

const down = new Ray(new Vector3(), new Vector3(0, -1, 0));
const hit = new Vector3();

/** The height of what's underfoot: paving, a step, a lawn, the land itself, or the water. */
function floorAt(x: number, z: number, surfaces: readonly Surface[]): number {
  const ground = groundAt(x, z);
  let floor = ground;
  down.origin.set(x, ground + STEP_UP, z);
  for (const { triangle, middle, radius } of surfaces) {
    if (Math.hypot(middle.x - x, middle.z - z) > radius) continue;
    if (!down.intersectTriangle(triangle.a, triangle.b, triangle.c, false, hit)) continue;
    floor = Math.max(floor, hit.y);
  }
  return floor;
}

function isFree(point: Vector3, surfaces: readonly Surface[]): boolean {
  return distanceToSurfaces(surfaces, point, CLEAR) >= CLEAR && !isInside(point, surfaces);
}

/** Inside a closed shape, such as a van, the nearest face on every side is seen from behind. */
export function isInside(point: Vector3, surfaces: readonly Surface[]): boolean {
  return SIDEWAYS.every((direction) => {
    const ray = new Ray(point, direction);
    let nearest = SOLID;
    let fromBehind = false;
    const normal = new Vector3();
    for (const { triangle, middle, radius } of surfaces) {
      if (middle.distanceTo(point) - radius > nearest) continue;
      if (!ray.intersectTriangle(triangle.a, triangle.b, triangle.c, false, hit)) continue;
      const away = hit.distanceTo(point);
      if (away >= nearest) continue;
      nearest = away;
      fromBehind = triangle.getNormal(normal).dot(direction) > 0;
    }
    return fromBehind;
  });
}
