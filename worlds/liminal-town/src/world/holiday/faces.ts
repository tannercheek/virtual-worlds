import { BufferGeometry, Float32BufferAttribute, Mesh, Vector3, type Material, type Matrix4 } from 'three';
import type { Point } from './scatter';
import type { Cell } from './textures';

/**
 * Collects flat faces into one mesh. A string of lights is dozens of tiny boxes: as faces they
 * are one draw call and no objects, where the kit's boxes would each be a mesh to merge.
 */
export class Faces {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];

  /** `texture` is the atlas's size in pixels: cells are given in pixels of it. */
  constructor(private readonly texture: readonly [width: number, height: number]) {}

  get isEmpty(): boolean {
    return this.indices.length === 0;
  }

  /** Corners run bottom left, bottom right, top right, top left, seen from the front. */
  quad(a: Point, b: Point, c: Point, d: Point, [left, bottom, width, height]: Cell): void {
    const first = this.positions.length / 3;
    // Across the diagonals, so a face pinched to a point still has a normal.
    const normal = vector(a, c).cross(vector(b, d)).normalize();
    // Half a texel in, so a face never picks up its neighbour's pixels.
    const [u0, u1] = [(left + 0.5) / this.texture[0], (left + width - 0.5) / this.texture[0]];
    const [v0, v1] = [(bottom + 0.5) / this.texture[1], (bottom + height - 0.5) / this.texture[1]];
    for (const corner of [a, b, c, d]) {
      this.positions.push(...corner);
      this.normals.push(normal.x, normal.y, normal.z);
    }
    this.uvs.push(u0, v0, u1, v0, u1, v1, u0, v1);
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /**
   * A square bar from one point to another, without its ends. It stands on an edge, so from
   * below its upper side still shows, with the snow on it.
   */
  bar(from: Point, to: Point, thickness: number, cell: Cell): void {
    const along = vector(from, to).normalize();
    const side = new Vector3(0, 1, 0).cross(along);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize().multiplyScalar(thickness * Math.SQRT1_2);
    const up = along.clone().cross(side);
    // Its four edges, in order round it.
    const edges = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ] as const;
    const corner = (p: Point, [s, u]: readonly [number, number]): Point => [
      p[0] + side.x * s + up.x * u,
      p[1] + side.y * s + up.y * u,
      p[2] + side.z * s + up.z * u,
    ];
    edges.forEach((edge, i) => {
      const next = edges[(i + 1) % 4] ?? edges[0];
      this.quad(corner(from, edge), corner(to, edge), corner(to, next), corner(from, next), cell);
    });
  }

  /**
   * Loose triangles, moved by `place`. Their texture runs up the cell with `up`, from 0 to 1 for
   * each corner.
   */
  triangles(points: readonly Vector3[], normals: readonly Vector3[], up: (point: Vector3) => number, place: Matrix4, [left, bottom, width, height]: Cell): void {
    points.forEach((point, i) => {
      const at = point.clone().applyMatrix4(place);
      const normal = (normals[i] ?? point).clone().transformDirection(place);
      this.indices.push(this.positions.length / 3);
      this.positions.push(at.x, at.y, at.z);
      this.normals.push(normal.x, normal.y, normal.z);
      this.uvs.push((left + width / 2) / this.texture[0], (bottom + 0.5 + up(point) * (height - 1)) / this.texture[1]);
    });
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

const vector = (from: Point, to: Point) => new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
