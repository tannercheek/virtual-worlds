import { Mesh, PlaneGeometry, type Material } from 'three';

/**
 * A flat rectangle at height `y`, split into squares of about `seg` metres for lighting.
 * Its texture is measured in metres from `origin`, a point on the ground: by default its own
 * north-west corner, as in the prototype. Pieces of one long road share an origin, so the
 * texture runs on across their joins.
 */
export function ground(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  material: Material,
  seg = 1,
  origin?: readonly [x: number, z: number],
): Mesh {
  const width = x1 - x0;
  const depth = z1 - z0;
  const pieces = (size: number) => Math.max(1, Math.min(320, Math.ceil(size / seg)));
  const geometry = new PlaneGeometry(width, depth, pieces(width), pieces(depth));
  const uv = geometry.getAttribute('uv');
  if (origin) {
    // Across runs east from the origin and up runs north from it, as the default does.
    const [shiftU, shiftV] = [x0 - origin[0], origin[1] - z1];
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, uv.getX(i) * width + shiftU, uv.getY(i) * depth + shiftV);
    }
  } else {
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * depth);
  }
  geometry.rotateX(-Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
  return mesh;
}
