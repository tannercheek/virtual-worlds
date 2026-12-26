/** Runs in the page, served by Vite. Checks where the town map's clicks land (step 7.4). */
import { FrontSide, Raycaster, Vector3, type Material, type Mesh, type Object3D } from 'three';
import { buildingAt } from '../../../src/world/buildings';
import { landingAt } from '../../../src/world/landing';
import { ZONES } from '../../../src/world/layout';

function root(): Object3D {
  const group = window.__town?.scene.getObjectByName('buildDowntownAndSchool')?.parent;
  if (!group) throw new Error('The app has no test hooks.');
  return group;
}

/** Every mesh with one-sided faces: walls, roofs and floors, but not leaves or glass cards. */
function solidMeshes(): Mesh[] {
  const meshes: Mesh[] = [];
  root().updateWorldMatrix(true, true);
  root().traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (materials.every((one) => one.side === FrontSide)) meshes.push(mesh);
  });
  return meshes;
}

type Point = [number, number, number];
const UP = new Vector3(0, 1, 0);

/**
 * Whether each point is shut inside something. Straight up from open ground, or from under a
 * canopy, three.js finds as many undersides (faces turned down) as tops (faces turned up).
 * From inside a closed shape it finds one more top, since that shape's own underside is below.
 */
function shutIn(points: readonly Point[]): boolean[] {
  const meshes = solidMeshes();
  const above = new Raycaster();
  above.layers.enableAll();
  const below = new Raycaster();
  below.far = 40;
  below.layers.enableAll();
  const height = 40;
  return points.map(([x, y, z]) => {
    // One-sided faces are only found from their front, so each way finds one kind of face.
    above.set(new Vector3(x, y + height, z), UP.clone().negate());
    above.far = height;
    below.set(new Vector3(x, y, z), UP);
    return above.intersectObjects(meshes, false).length > below.intersectObjects(meshes, false).length;
  });
}

export interface Landings {
  tried: number;
  onBuildings: number;
  /** Clicks that ended up inside something, or in a building's outline. */
  inside: string[];
  /** Clicks on open ground that were moved more than a couple of steps. */
  moved: string[];
}

/** A click on every spot of a grid `step` metres apart, over every area. */
export function landEverywhere(step: number): Landings {
  const surroundings = { root: root(), ignore: new Set<Object3D>() };
  const clicks: { name: string; p: Point; onBuilding: boolean; away: number }[] = [];
  for (const { id, bounds } of ZONES) {
    for (let x = bounds.x0 + 1.3; x < bounds.x1; x += step) {
      for (let z = bounds.z0 + 1.3; z < bounds.z1; z += step) {
        const { p } = landingAt(x, z, 0, surroundings);
        clicks.push({
          name: `${id} ${x.toFixed(1)}, ${z.toFixed(1)} -> ${p.map((n) => n.toFixed(1)).join(', ')}`,
          p,
          onBuilding: buildingAt(x, z) !== undefined,
          away: Math.hypot(p[0] - x, p[2] - z),
        });
      }
    }
  }
  const shut = shutIn(clicks.map(({ p }) => p));
  return {
    tried: clicks.length,
    onBuildings: clicks.filter(({ onBuilding }) => onBuilding).length,
    inside: clicks.filter(({ p }, i) => shut[i] || buildingAt(p[0], p[2])).map(({ name }) => name),
    moved: clicks.filter(({ onBuilding, away }) => !onBuilding && away > 2.5).map(({ name }) => name),
  };
}

/** The check above must be able to see a building it wasn't told about. */
export function noticesBuildings(): boolean[] {
  return shutIn([[33, 1.6, -15], [-87, 1.6, 30], [150, 1.6, 0], [-150.7, 1.6, 17.3]]);
}

/** How high the drawn ground is under a point, found by three.js. */
export function groundUnder([x, y, z]: Point): number {
  const ray = new Raycaster(new Vector3(x, y, z), UP.clone().negate());
  ray.layers.enableAll();
  const hit = ray.intersectObjects(solidMeshes(), false)[0];
  if (!hit) throw new Error('There is no ground there.');
  return hit.point.y;
}
