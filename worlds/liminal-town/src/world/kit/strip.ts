import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3, type Material } from 'three';

type Point = readonly [x: number, z: number];

export interface StripOptions {
  /** Pieces across, from one edge to the other, for lighting. */
  across?: number;
  /** The ground point the texture is measured from, so neighbouring paving lines up. */
  origin?: Point;
  /** Raises it into a kerb this tall, standing on `y`, with a face down each edge. */
  height?: number;
}

/**
 * A band of ground between two edges, such as a curving road or the sidewalk round a turning
 * circle: `left[i]` and `right[i]` are the two ends of row `i`. Its top faces up, with the
 * texture measured in metres along the ground, as `ground` measures it.
 */
export function strip(
  left: readonly Point[],
  right: readonly Point[],
  y: number,
  material: Material,
  options: StripOptions = {},
): Mesh {
  if (left.length !== right.length || left.length < 2) {
    throw new Error('A strip needs matching edges of at least two points.');
  }
  const { across = 1, origin = [0, 0], height = 0 } = options;
  const mesh = new MeshBuilder();
  const top = y + height;

  // The top, as a grid of rows by pieces across.
  const grid = left.map((l, i) => {
    const r = right[i] ?? l;
    return Array.from({ length: across + 1 }, (_, k) => {
      const t = k / across;
      const x = l[0] + (r[0] - l[0]) * t;
      const z = l[1] + (r[1] - l[1]) * t;
      return mesh.vertex([x, top, z], [0, 1, 0], [x - origin[0], origin[1] - z]);
    });
  });
  for (let i = 0; i < grid.length - 1; i++) {
    for (let k = 0; k < across; k++) {
      const [a, b, c, d] = [grid[i]?.[k], grid[i]?.[k + 1], grid[i + 1]?.[k + 1], grid[i + 1]?.[k]];
      mesh.quad(a, b, c, d, [0, 1, 0]);
    }
  }

  if (height > 0) {
    edgeFace(mesh, left, right, y, top);
    edgeFace(mesh, right, left, y, top);
  }
  return mesh.build(material);
}

/** The upright face along `edge`, looking away from `other`: the kerb. */
function edgeFace(
  mesh: MeshBuilder,
  edge: readonly Point[],
  other: readonly Point[],
  bottom: number,
  top: number,
): void {
  let along = 0;
  let previous: { low: number; high: number } | undefined;
  edge.forEach(([x, z], i) => {
    const [ox, oz] = other[i] ?? [x, z];
    const out = new Vector3(x - ox, 0, z - oz).normalize();
    const normal = [out.x, 0, out.z] as const;
    if (i > 0) {
      const [px, pz] = edge[i - 1] ?? [x, z];
      along += Math.hypot(x - px, z - pz);
    }
    const low = mesh.vertex([x, bottom, z], normal, [along, bottom]);
    const high = mesh.vertex([x, top, z], normal, [along, top]);
    if (previous) mesh.quad(previous.low, low, high, previous.high, normal);
    previous = { low, high };
  });
}

/** Collects vertices and triangles, turning each triangle to face the way it should. */
class MeshBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  vertex(position: readonly number[], normal: readonly number[], uv: readonly number[]): number {
    this.positions.push(...position);
    this.normals.push(...normal);
    this.uvs.push(...uv);
    return this.positions.length / 3 - 1;
  }

  /** Corners in order round the edge. Each triangle is flipped if it would face away from `facing`. */
  quad(
    a: number | undefined,
    b: number | undefined,
    c: number | undefined,
    d: number | undefined,
    facing: readonly number[],
  ): void {
    if (a === undefined || b === undefined || c === undefined || d === undefined) return;
    this.triangle(a, b, c, facing);
    this.triangle(a, c, d, facing);
  }

  private triangle(a: number, b: number, c: number, facing: readonly number[]): void {
    const p = (i: number) => new Vector3().fromArray(this.positions, i * 3);
    const normal = p(b).sub(p(a)).cross(p(c).sub(p(a)));
    // A row that narrows to a point, like the tip of a turning circle, makes nothing to draw.
    if (normal.lengthSq() < 1e-12) return;
    const [fx = 0, fy = 0, fz = 0] = facing;
    if (normal.x * fx + normal.y * fy + normal.z * fz >= 0) this.indices.push(a, b, c);
    else this.indices.push(a, c, b);
  }

  build(material: Material): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.setIndex(this.indices);
    return new Mesh(geometry, material);
  }
}
