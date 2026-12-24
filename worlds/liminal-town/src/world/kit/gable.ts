import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3, type Material } from 'three';

type Point = [number, number, number];

/**
 * A pitched roof over a house from x0–x1 and z0–z1, with its ridge running along x. The two
 * slopes overhang by `overhang`; the two triangular ends close the attic.
 */
export function gable(
  x0: number,
  x1: number,
  z0: number,
  z1: number,
  y: number,
  rise: number,
  material: Material,
  overhang = 0.4,
): Mesh {
  const positions: number[] = [];
  const uvs: number[] = [];
  const ridgeZ = (z0 + z1) / 2;
  const [west, east] = [x0 - overhang, x1 + overhang];
  const [north, south] = [z0 - overhang, z1 + overhang];
  const top = y + rise;

  /** One triangle, wound so it faces `outward`. */
  const triangle = (a: Point, b: Point, c: Point, outward: Point, uv: (p: Point) => number[]) => {
    const pa = new Vector3(...a);
    const normal = new Vector3(...b).sub(pa).cross(new Vector3(...c).sub(pa));
    const [p, q, r] = normal.dot(new Vector3(...outward)) < 0 ? [a, c, b] : [a, b, c];
    for (const corner of [p, q, r]) {
      positions.push(...corner);
      uvs.push(...uv(corner));
    }
  };
  const fromAbove = ([x, , z]: Point) => [x, z];
  const fromSide = ([, yy, z]: Point) => [z, yy];

  triangle([west, y, north], [east, y, north], [east, top, ridgeZ], [0, 1, -1], fromAbove);
  triangle([west, y, north], [east, top, ridgeZ], [west, top, ridgeZ], [0, 1, -1], fromAbove);
  triangle([west, y, south], [east, top, ridgeZ], [east, y, south], [0, 1, 1], fromAbove);
  triangle([west, y, south], [west, top, ridgeZ], [east, top, ridgeZ], [0, 1, 1], fromAbove);
  triangle([x0, y, z0], [x0, y, z1], [x0, top, ridgeZ], [-1, 0, 0], fromSide);
  triangle([x1, y, z0], [x1, top, ridgeZ], [x1, y, z1], [1, 0, 0], fromSide);
  triangle([west, y, north], [west, y, south], [east, y, south], [0, -1, 0], fromAbove);
  triangle([west, y, north], [east, y, south], [east, y, north], [0, -1, 0], fromAbove);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  return new Mesh(geometry, material);
}
