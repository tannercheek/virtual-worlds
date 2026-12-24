import {
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Mesh,
  Vector3,
  type Material,
} from 'three';
import { box } from '../kit';

/**
 * Shapes the props need beyond the kit's boxes and upright cylinders: slanted bars, tapered
 * posts, flat discs and triangles. Each returns one mesh, placed in the prop's own space.
 */

export type Point = readonly [x: number, y: number, z: number];

const UP = new Vector3(0, 1, 0);

/** A square bar from one point to another, such as a leg, a brace or a ladder rail. */
export function bar(from: Point, to: Point, thickness: number, material: Material, depth = thickness): Mesh {
  const a = new Vector3(...from);
  const b = new Vector3(...to);
  const along = b.clone().sub(a);
  const mesh = box(0, 0, 0, thickness, along.length(), depth, material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(UP, along.normalize());
  return mesh;
}

/** An upright cylinder narrower at the top, standing on `y`: a cone's body, a flagpole. */
export function taper(
  x: number,
  y: number,
  z: number,
  bottom: number,
  top: number,
  height: number,
  material: Material,
  sides = 8,
): Mesh {
  const mesh = new Mesh(new CylinderGeometry(top, bottom, height, sides, 1), material);
  mesh.position.set(x, y + height / 2, z);
  return mesh;
}

/** A cone with its base on `y`, such as a roof. The base is closed. */
export function cone(x: number, y: number, z: number, radius: number, height: number, material: Material, sides = 8): Mesh {
  const mesh = new Mesh(new ConeGeometry(radius, height, sides, 1, false, Math.PI / sides), material);
  mesh.position.set(x, y + height / 2, z);
  return mesh;
}

/**
 * A flat disc standing upright and facing south (+z), centred on `x, y, z`, with a flat edge
 * at the bottom: a stop sign is an 8-sided one. `face` covers the front once, the right way
 * up. The back and the rim use `back`.
 */
export function disc(
  x: number,
  y: number,
  z: number,
  radius: number,
  thickness: number,
  face: Material,
  back: Material,
  sides = 8,
): Mesh {
  const geometry = new CylinderGeometry(radius, radius, thickness, sides, 1, false, Math.PI / sides);
  // The top cap turns to face +z.
  geometry.rotateX(Math.PI / 2);
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < position.count; i++) {
    const facing = normal.getZ(i);
    if (Math.abs(facing) < 0.99) continue;
    // Seen from its own side, each face reads left to right.
    const across = (facing > 0 ? position.getX(i) : -position.getX(i)) / (2 * radius) + 0.5;
    uv.setXY(i, across, position.getY(i) / (2 * radius) + 0.5);
  }
  // Groups: the rim, then the top cap (now the front), then the bottom cap (the back).
  const mesh = new Mesh(geometry, [back, face, back]);
  mesh.position.set(x, y, z);
  return mesh;
}

/** A flat round lid lying on `y`, such as a manhole cover: `top` covers it once. */
export function lid(x: number, y: number, z: number, radius: number, thickness: number, top: Material, rim: Material, sides = 8): Mesh {
  const geometry = new CylinderGeometry(radius, radius, thickness, sides, 1, false, Math.PI / sides);
  const mesh = new Mesh(geometry, [rim, top, rim]);
  mesh.position.set(x, y + thickness / 2, z);
  return mesh;
}

/** A cylinder lying down along `axis`, centred on `x, y, z`: a log, a mailbox's rounded top. */
export function lying(
  axis: 'x' | 'z',
  x: number,
  y: number,
  z: number,
  radius: number,
  length: number,
  material: Material,
  sides = 8,
): Mesh {
  const geometry = new CylinderGeometry(radius, radius, length, sides, 1, false, Math.PI / sides);
  if (axis === 'x') geometry.rotateZ(Math.PI / 2);
  else geometry.rotateX(Math.PI / 2);
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  return mesh;
}

/** One triangle, seen from both sides if its material allows. Textured in metres. */
export function triangle(a: Point, b: Point, c: Point, material: Material): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute([...a, ...b, ...c], 3));
  // Measured along its first edge and up, so a net's mesh keeps its size.
  const u = (p: Point) => Math.hypot(p[0] - a[0], p[2] - a[2]);
  geometry.setAttribute('uv', new Float32BufferAttribute([u(a), a[1], u(b), b[1], u(c), c[1]], 2));
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}

/** `count` points evenly round a circle on the ground, the first at angle `start`. */
export function around(count: number, radius: number, start = 0): [x: number, z: number][] {
  return Array.from({ length: count }, (_, i) => {
    const angle = start + (i / count) * Math.PI * 2;
    return [Math.sin(angle) * radius, Math.cos(angle) * radius];
  });
}

/** A flat ring of bars round a circle, such as a hoop's rim or a catwalk rail. */
export function ring(x: number, y: number, z: number, radius: number, thickness: number, material: Material, sides = 8): Mesh[] {
  const corners = around(sides, radius, Math.PI / sides);
  return corners.map(([ax, az], i) => {
    const [bx, bz] = corners[(i + 1) % sides] ?? corners[0] ?? [0, 0];
    return bar([x + ax, y, z + az], [x + bx, y, z + bz], thickness, material);
  });
}
