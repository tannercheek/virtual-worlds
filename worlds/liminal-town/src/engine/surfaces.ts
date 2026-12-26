import { Sphere, Triangle, Vector3, type BufferGeometry, type Object3D } from 'three';

/**
 * The solid town near a point, as plain triangles. Camera moves use it to keep out of walls
 * (step 7.2), the town map to land clear of everything (step 7.4), and the placed person to find
 * a seat's edge (step 7.5).
 */

/** Everything under `root` except the pieces in `ignore`. */
export interface Surroundings {
  root: Object3D;
  ignore: ReadonlySet<Object3D>;
}

export interface Surface {
  triangle: Triangle;
  middle: Vector3;
  /** From the middle to its furthest corner, to rule out far triangles cheaply. */
  radius: number;
}

const bounds = new Sphere();
const closest = new Vector3();

/** Every triangle that comes within `reach` metres of `centre`, on objects that `counts` lets in. */
export function gatherSurfaces(
  { root, ignore }: Surroundings,
  centre: Vector3,
  reach: number,
  counts: (object: Object3D) => boolean = () => true,
): Surface[] {
  const surfaces: Surface[] = [];
  root.updateWorldMatrix(true, true);

  const visit = (object: Object3D): void => {
    if (ignore.has(object)) return;
    // Whether an area is shown this frame doesn't matter: its walls are still there.
    const { isMesh, geometry } = object as Object3D & { isMesh?: boolean; geometry?: BufferGeometry };
    if (isMesh && geometry && counts(object)) gatherFrom(object, geometry, centre, reach, surfaces);
    for (const child of object.children) visit(child);
  };
  visit(root);
  return surfaces;
}

function gatherFrom(mesh: Object3D, geometry: BufferGeometry, centre: Vector3, reach: number, into: Surface[]): void {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!geometry.boundingSphere) return;
  bounds.copy(geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
  if (bounds.center.distanceTo(centre) - bounds.radius > reach) return;

  const position = geometry.getAttribute('position');
  const { index } = geometry;
  const count = index ? index.count : position.count;
  const a = new Vector3();
  const b = new Vector3();
  const c = new Vector3();
  const corner = (out: Vector3, i: number): Vector3 =>
    out.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
  for (let i = 0; i + 2 < count; i += 3) {
    corner(a, i);
    corner(b, i + 1);
    corner(c, i + 2);
    bounds.center.copy(a).add(b).add(c).divideScalar(3);
    const { center } = bounds;
    const radius = Math.sqrt(
      Math.max(center.distanceToSquared(a), center.distanceToSquared(b), center.distanceToSquared(c)),
    );
    if (center.distanceTo(centre) - radius > reach) continue;
    into.push({ triangle: new Triangle(a.clone(), b.clone(), c.clone()), middle: center.clone(), radius });
  }
}

/** Metres from `point` to the nearest surface, or `within` if nothing is closer than that. */
export function distanceToSurfaces(surfaces: readonly Surface[], point: Vector3, within: number): number {
  let nearest = within;
  for (const { triangle, middle, radius } of surfaces) {
    const reach = nearest + radius;
    if (middle.distanceToSquared(point) >= reach * reach) continue;
    triangle.closestPointToPoint(point, closest);
    nearest = Math.min(nearest, closest.distanceTo(point));
  }
  return nearest;
}
