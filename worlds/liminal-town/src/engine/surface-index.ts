import { Triangle, Vector3, type BufferGeometry, type Mesh, type Object3D } from 'three';
import type { Surface } from './surfaces';

/**
 * The town's triangles sorted into squares of ground, so the few around someone walking are
 * found many times a second (step 7.10). Going through a whole merged area each time, as
 * `gatherSurfaces` does, would make every step stutter. Each mesh is sorted once, the first
 * time anyone comes near it, and forgotten when it's thrown away (the clutter is rebuilt
 * whenever its slider moves).
 */

const SQUARE = 4;
/** Squares are numbered from this far west and north of the middle, past the edge of the land. */
const OFFSET = 512;
const ROW = 2 * OFFSET;

export interface NearSurface extends Surface {
  mesh: Mesh;
  /** Its lowest and highest corners. */
  y0: number;
  y1: number;
}

/**
 * A mesh that's drawn as see-through cards but has something solid in it, such as a pine's
 * trunk, says what that is here. It's only built if someone walks nearby.
 */
export type SolidPart = () => BufferGeometry;

export function setSolidPart(mesh: Mesh, build: SolidPart): void {
  let built: BufferGeometry | undefined;
  mesh.userData.solidPart = (): BufferGeometry => (built ??= build());
}

export function hasSolidPart(mesh: Mesh): boolean {
  return typeof mesh.userData.solidPart === 'function';
}

const solidGeometry = (mesh: Mesh): BufferGeometry =>
  hasSolidPart(mesh) ? (mesh.userData.solidPart as SolidPart)() : mesh.geometry;

type Squares = ReadonlyMap<number, readonly number[]>;

const square = (metres: number): number => Math.max(0, Math.min(ROW - 1, Math.floor(metres / SQUARE) + OFFSET));

export class SurfaceIndex {
  private readonly sorted = new WeakMap<BufferGeometry, Squares>();

  /** `counts` picks the meshes that matter. It's asked again each time, so keep it quick. */
  constructor(
    private readonly root: Object3D,
    private readonly ignore: ReadonlySet<Object3D>,
    private readonly counts: (mesh: Mesh) => boolean,
  ) {}

  /** Every triangle within about `reach` metres of a place on the ground, at any height. */
  near(x: number, z: number, reach: number): NearSurface[] {
    const found: NearSurface[] = [];
    const visit = (object: Object3D): void => {
      if (this.ignore.has(object)) return;
      // Whether an area is shown this frame doesn't matter: its walls are still there.
      if ((object as Partial<Mesh>).isMesh && this.counts(object as Mesh)) this.gather(object as Mesh, x, z, reach, found);
      for (const child of object.children) visit(child);
    };
    visit(this.root);
    return found;
  }

  private gather(mesh: Mesh, x: number, z: number, reach: number, into: NearSurface[]): void {
    const geometry = solidGeometry(mesh);
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    if (!geometry.boundingSphere) return;
    const { center, radius } = geometry.boundingSphere;
    middle.copy(center).applyMatrix4(mesh.matrixWorld);
    if (Math.hypot(middle.x - x, middle.z - z) > radius * mesh.matrixWorld.getMaxScaleOnAxis() + reach) return;

    let squares = this.sorted.get(geometry);
    if (!squares) this.sorted.set(geometry, (squares = sortIntoSquares(geometry, mesh)));
    const taken = new Set<number>();
    for (let i = square(x - reach); i <= square(x + reach); i++) {
      for (let j = square(z - reach); j <= square(z + reach); j++) {
        for (const first of squares.get(i * ROW + j) ?? []) {
          if (taken.has(first)) continue;
          taken.add(first);
          into.push(surfaceAt(geometry, mesh, first));
        }
      }
    }
  }
}

const middle = new Vector3();
const corners = [new Vector3(), new Vector3(), new Vector3()] as const;

/** The triangle whose first corner is the `first`, in the world. */
function readTriangle(geometry: BufferGeometry, mesh: Mesh, first: number): void {
  const position = geometry.getAttribute('position');
  const { index } = geometry;
  corners.forEach((corner, k) => {
    corner.fromBufferAttribute(position, index ? index.getX(first + k) : first + k).applyMatrix4(mesh.matrixWorld);
  });
}

function sortIntoSquares(geometry: BufferGeometry, mesh: Mesh): Squares {
  const squares = new Map<number, number[]>();
  const count = geometry.index?.count ?? geometry.getAttribute('position').count;
  const [a, b, c] = corners;
  for (let first = 0; first + 2 < count; first += 3) {
    readTriangle(geometry, mesh, first);
    const [i1, j1] = [square(Math.max(a.x, b.x, c.x)), square(Math.max(a.z, b.z, c.z))];
    for (let i = square(Math.min(a.x, b.x, c.x)); i <= i1; i++) {
      for (let j = square(Math.min(a.z, b.z, c.z)); j <= j1; j++) {
        const key = i * ROW + j;
        const here = squares.get(key);
        if (here) here.push(first);
        else squares.set(key, [first]);
      }
    }
  }
  return squares;
}

function surfaceAt(geometry: BufferGeometry, mesh: Mesh, first: number): NearSurface {
  readTriangle(geometry, mesh, first);
  const [a, b, c] = corners;
  const centre = new Vector3().add(a).add(b).add(c).divideScalar(3);
  return {
    mesh,
    triangle: new Triangle(a.clone(), b.clone(), c.clone()),
    middle: centre,
    radius: Math.max(centre.distanceTo(a), centre.distanceTo(b), centre.distanceTo(c)),
    y0: Math.min(a.y, b.y, c.y),
    y1: Math.max(a.y, b.y, c.y),
  };
}
