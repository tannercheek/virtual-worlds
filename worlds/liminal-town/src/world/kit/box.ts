import { BoxGeometry, Mesh, type Material } from 'three';

/** One material, or one per face in three.js order: +x, −x, +y (top), −y, +z, −z. */
export type BoxMaterial =
  | Material
  | readonly [px: Material, nx: Material, py: Material, ny: Material, pz: Material, nz: Material];

export interface BoxOptions {
  /** Longest edge, in metres, before a face is split. Vertex lighting needs short edges. */
  seg?: number;
  /** Most pieces along any side. */
  max?: number;
  /** Turn about the vertical axis, in radians. */
  ry?: number;
}

/** Longer edges have too few corners to light smoothly (CLAUDE.md gotchas). */
export const MAX_EDGE = 1.6;

/**
 * A box whose `x` and `z` are its centre and `y` its bottom, as in the prototype. Its faces
 * are split into short edges, and each face's texture is measured in metres.
 */
export function box(
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  depth: number,
  material: BoxMaterial,
  options: BoxOptions = {},
): Mesh {
  const { seg = MAX_EDGE, max = 40, ry } = options;
  const pieces = (size: number) => Math.max(1, Math.min(max, Math.ceil(size / seg)));
  const [sw, sh, sd] = [pieces(width), pieces(height), pieces(depth)];
  const geometry = new BoxGeometry(width, height, depth, sw, sh, sd);
  uvInMetres(geometry, [width, height, depth], [sw, sh, sd]);
  const mesh = new Mesh(geometry, material as Material | Material[]);
  mesh.position.set(x, y + height / 2, z);
  if (ry) mesh.rotation.y = ry;
  return mesh;
}

/** A box given by its two corners. The prototype's `B`. */
export function boxBetween(
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  z0: number,
  z1: number,
  material: BoxMaterial,
  options?: BoxOptions,
): Mesh {
  return box((x0 + x1) / 2, y0, (z0 + z1) / 2, x1 - x0, y1 - y0, z1 - z0, material, options);
}

/** Each face's UVs run 0–1. This stretches them to that face's size in metres. */
function uvInMetres(
  geometry: BoxGeometry,
  [w, h, d]: readonly number[],
  [sw, sh, sd]: readonly number[],
): void {
  const uv = geometry.getAttribute('uv');
  const corners = (a = 0, b = 0) => (a + 1) * (b + 1);
  // The size each face's U and V cover, and how many corners it has, in face order.
  const faces = [
    [d, h, corners(sd, sh)],
    [d, h, corners(sd, sh)],
    [w, d, corners(sw, sd)],
    [w, d, corners(sw, sd)],
    [w, h, corners(sw, sh)],
    [w, h, corners(sw, sh)],
  ] as const;
  let first = 0;
  for (const [across = 1, up = 1, count] of faces) {
    for (let i = first; i < first + count; i++) uv.setXY(i, uv.getX(i) * across, uv.getY(i) * up);
    first += count;
  }
}

/** A box's faces, by their number in three.js order. */
const FACE = { px: 0, nx: 1, py: 2, ny: 3, pz: 4, nz: 5 } as const;

/**
 * The same box with some faces left out, for a building with a real room behind a wall: the
 * wall is put back in pieces round its opening. The box must have one material per face.
 */
export function withoutFaces(mesh: Mesh, ...faces: (keyof typeof FACE)[]): Mesh {
  const { geometry } = mesh;
  const index = geometry.getIndex();
  if (!index || !Array.isArray(mesh.material)) throw new Error('Only a box with a material per face can lose one.');
  const gone = new Set<number>(faces.map((face) => FACE[face]));
  const kept: number[] = [];
  const groups = geometry.groups.filter(({ materialIndex }) => !gone.has(materialIndex ?? -1));
  geometry.clearGroups();
  for (const { start, count, materialIndex } of groups) {
    geometry.addGroup(kept.length, count, materialIndex);
    for (let i = start; i < start + count; i++) kept.push(index.getX(i));
  }
  geometry.setIndex(kept);
  return mesh;
}
