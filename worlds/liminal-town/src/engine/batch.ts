import {
  BufferGeometry,
  Box3,
  Float32BufferAttribute,
  Group,
  Matrix3,
  Matrix4,
  Mesh,
  Vector3,
  type Material,
  type Object3D,
} from 'three';

/**
 * Static batching (SPEC §6.13): once a zone is built, every mesh that never changes is merged
 * with the others that share its material, so the graphics card gets a few big jobs instead of
 * thousands of small ones. The picture is meant to be identical to the unmerged one.
 */

/** Merged meshes cover this much ground at most, so the ones out of view can still be skipped. */
export const BATCH_CELL = 64;

/** What `batchStatic` did, for the tests and the HUD's curious. */
export interface BatchReport {
  /** Meshes merged away. */
  merged: number;
  /** Meshes made by merging. */
  made: number;
  /** Meshes left as they were. */
  kept: number;
}

/** A mesh opts out by setting `userData.static = false`, as anything that moves must. */
function isStatic(mesh: Mesh): boolean {
  return mesh.constructor === Mesh && mesh.visible && mesh.renderOrder === 0 && mesh.userData.static !== false;
}

const MERGEABLE_ATTRIBUTES = ['position', 'normal', 'uv'];

function onlyPlainAttributes(geometry: BufferGeometry): boolean {
  const names = Object.keys(geometry.attributes);
  return (
    names.length === MERGEABLE_ATTRIBUTES.length &&
    MERGEABLE_ATTRIBUTES.every((name) => names.includes(name))
  );
}

function materialsOf(mesh: Mesh): Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

/** Whether the wind bends this material, which makes the height above the mesh's origin matter. */
function sways(material: Material): boolean {
  const uniforms = (material as { uniforms?: Record<string, { value: unknown } | undefined> }).uniforms;
  const sway = uniforms?.uSway?.value;
  return typeof sway === 'number' && sway > 0;
}

/**
 * Wind bends a leaf by its height above its own object's origin. Merging must keep that
 * height, so a swaying mesh may only be moved sideways and turned about the vertical.
 */
function keepsHeight(matrix: Matrix4): boolean {
  const e = matrix.elements;
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  return near(e[1] ?? 1, 0) && near(e[9] ?? 1, 0) && near(e[5] ?? 0, 1) && near(e[13] ?? 1, 0);
}

/** Vertices and triangles on their way to becoming one mesh. */
class Bucket {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly uvs: number[] = [];
  readonly indices: number[] = [];

  constructor(
    readonly material: Material,
    /** Merged meshes are placed here. Null: the vertices are already in world space. */
    readonly anchor: Object3D | null,
  ) {}

  /** Adds the triangles of one material group, moved by `matrix`. */
  add(geometry: BufferGeometry, start: number, count: number, matrix: Matrix4): void {
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const uv = geometry.getAttribute('uv');
    const index = geometry.getIndex();
    const normalMatrix = new Matrix3().getNormalMatrix(matrix);
    const slot = new Int32Array(position.count).fill(-1);
    const point = new Vector3();
    for (let i = start; i < start + count; i++) {
      const vertex = index ? index.getX(i) : i;
      let at = slot[vertex] ?? -1;
      if (at < 0) {
        at = this.positions.length / 3;
        slot[vertex] = at;
        point.fromBufferAttribute(position, vertex).applyMatrix4(matrix);
        this.positions.push(point.x, point.y, point.z);
        point.fromBufferAttribute(normal, vertex).applyMatrix3(normalMatrix).normalize();
        this.normals.push(point.x, point.y, point.z);
        this.uvs.push(uv.getX(vertex), uv.getY(vertex));
      }
      this.indices.push(at);
    }
  }

  build(): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    const mesh = new Mesh(geometry, this.material);
    if (this.anchor) mesh.applyMatrix4(this.anchor.matrixWorld);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    return mesh;
  }
}

/** The mesh's box in the world, to find which cell it sits in and whether it's too big. */
function worldBox(mesh: Mesh, scratch: Box3): Box3 {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox;
  if (!box) throw new Error('A mesh with no bounds can not be batched.');
  return scratch.copy(box).applyMatrix4(mesh.matrixWorld);
}

/**
 * Replaces everything inside `zone` with merged meshes where it can. Meshes that move, glow
 * in their own way, see through, or are bigger than a cell are left alone, with their place
 * in the world unchanged.
 */
export function batchStatic(zone: Group, cell: number = BATCH_CELL): BatchReport {
  zone.updateMatrixWorld(true);
  const buckets = new Map<string, Bucket>();
  const kept = new Set<Object3D>();
  const gone: Mesh[] = [];
  const box = new Box3();
  const center = new Vector3();
  const size = new Vector3();
  const relative = new Matrix4();

  zone.traverse((object) => {
    if (object === zone) return;
    if (!(object instanceof Mesh)) {
      // Lines, points and so on stay. Plain groups are only containers and are dropped.
      if ('geometry' in object) kept.add(object);
      return;
    }
    const geometry = object.geometry;
    const materials = materialsOf(object);
    const plain =
      isStatic(object) &&
      onlyPlainAttributes(geometry) &&
      materials.every((material) => !material.transparent);
    if (!plain) {
      kept.add(object);
      return;
    }

    const bounds = worldBox(object, box);
    bounds.getSize(size);
    if (size.x > cell || size.z > cell) {
      kept.add(object);
      return;
    }

    const swaying = materials.some(sways);
    const anchor = swaying ? object.parent : null;
    if (swaying) {
      // Directly in the zone, a leaf's height is its own. Folding that into a merge would change it.
      relative.copy(object.matrix);
      if (!anchor || anchor === zone || !keepsHeight(relative)) {
        kept.add(object);
        return;
      }
    }

    bounds.getCenter(center);
    const place = anchor
      ? `${anchor.uuid}`
      : `${Math.floor(center.x / cell)},${Math.floor(center.z / cell)}`;
    const matrix = anchor
      ? relative.copy(anchor.matrixWorld).invert().multiply(object.matrixWorld)
      : object.matrixWorld;

    // With one material, three.js draws the whole geometry and ignores its groups. A box
    // has six groups, numbered 0–5, so honouring them would drop the faces of any box.
    const groups = Array.isArray(object.material) && geometry.groups.length
      ? geometry.groups
      : [{ start: 0, count: geometry.index?.count ?? geometry.getAttribute('position').count, materialIndex: 0 }];
    for (const { start, count, materialIndex = 0 } of groups) {
      const material = materials[materialIndex];
      if (!material || count === 0) continue;
      const key = `${material.id}|${place}`;
      let bucket = buckets.get(key);
      if (!bucket) buckets.set(key, (bucket = new Bucket(material, anchor)));
      bucket.add(geometry, start, count, matrix);
    }
    gone.push(object);
  });

  // Leftovers keep where they stand in the world.
  const leftovers = [...kept];
  for (const object of leftovers) zone.attach(object);
  for (const child of [...zone.children]) {
    if (!kept.has(child)) zone.remove(child);
  }
  const made = [...buckets.values()].map((bucket) => bucket.build());
  // three.js complains about being given nothing, as in a zone that was all moving parts.
  if (made.length > 0) zone.add(...made);
  return { merged: gone.length, made: made.length, kept: leftovers.length };
}
