import { BufferGeometry, Float32BufferAttribute, Matrix3, Vector3, type Box3, type Material, type Mesh } from 'three';

/**
 * Cuts a box out of a mesh (step 7.10): what's inside it, what's left of the triangles it cuts
 * through, and the mesh without any of them. A door that swings is taken out of its wall this
 * way, so nothing has to be built twice or kept apart from what it's merged with.
 */

/** A corner in the world. `rest` is everything else it carries, one list per attribute. */
interface Corner {
  at: Vector3;
  normal: Vector3;
  rest: readonly (readonly number[])[];
}

/** A flat shape with three corners or more, and what it's drawn with. */
export interface Shape {
  corners: readonly Corner[];
  /** The mesh it came from, for its material's settings and its place in the drawing order. */
  from: Mesh;
  material: Material;
}

export interface CutMesh {
  mesh: Mesh;
  /** The mesh without any triangle that reaches into the box. Shares the original's corners. */
  without: BufferGeometry;
  /** What's left of those triangles outside the box, and what's in it. */
  outside: Shape[];
  inside: Shape[];
}

export type Axis = 'x' | 'y' | 'z';

/** Slivers thinner than this are left out: they'd be far less than a pixel. */
const LEAST_WIDTH = 0.003;

/** The part of a shape below `height` along an axis, and the part above it. */
export function split(shape: Shape, axis: Axis, height: number): { below?: Shape; above?: Shape } {
  const { corners } = shape;
  if (corners.every(({ at }) => at[axis] <= height)) return { below: shape };
  if (corners.every(({ at }) => at[axis] >= height)) return { above: shape };
  const [below, above]: [Corner[], Corner[]] = [[], []];
  corners.forEach((from, i) => {
    const to = corners[(i + 1) % corners.length] ?? from;
    const [a, b] = [from.at[axis] - height, to.at[axis] - height];
    if (a <= 0) below.push(from);
    if (a >= 0) above.push(from);
    if (a * b < 0) {
      const crossing = blend(from, to, a / (a - b));
      below.push(crossing);
      above.push(crossing);
    }
  });
  return { below: { ...shape, corners: below }, above: { ...shape, corners: above } };
}

function blend(from: Corner, to: Corner, share: number): Corner {
  return {
    at: from.at.clone().lerp(to.at, share),
    normal: from.normal.clone().lerp(to.normal, share).normalize(),
    rest: from.rest.map((values, i) => values.map((value, k) => value + ((to.rest[i]?.[k] ?? value) - value) * share)),
  };
}

function areaOf({ corners }: Shape): number {
  const [first, ...others] = corners;
  if (!first) return 0;
  const sum = new Vector3();
  const [a, b] = [new Vector3(), new Vector3()];
  for (let i = 0; i + 1 < others.length; i++) {
    sum.add(a.copy(others[i]?.at ?? first.at).sub(first.at).cross(b.copy(others[i + 1]?.at ?? first.at).sub(first.at)));
  }
  return sum.length() / 2;
}

/** Roughly how wide a shape is across its longest side. */
function widthOf(shape: Shape): number {
  const { corners } = shape;
  const longest = Math.max(...corners.map(({ at }, i) => at.distanceTo((corners[(i + 1) % corners.length] ?? { at }).at)));
  return longest > 0 ? areaOf(shape) / longest : 0;
}

const AXES = ['x', 'y', 'z'] as const;
const PLAIN = new Set(['position', 'normal']);

/**
 * `mesh` with `box` cut out of it, or undefined if it has nothing there. `ignore` leaves a
 * triangle whole that reaches into the box, given its lowest and highest corner.
 *
 * `order` is which way it's cut first. Light is worked out at corners, so each new one changes
 * the wall's light a little: the pieces cut off first keep the fewest.
 */
export function cutBox(
  mesh: Mesh,
  box: Box3,
  ignore: (y0: number, y1: number) => boolean = () => false,
  order: readonly Axis[] = AXES,
): CutMesh | undefined {
  const { geometry } = mesh;
  const position = geometry.getAttribute('position');
  const { index } = geometry;
  const total = index?.count ?? position.count;
  const cornerAt = (i: number): number => (index ? index.getX(i) : i);
  const materials = [mesh.material].flat();
  const groups =
    Array.isArray(mesh.material) && geometry.groups.length > 0
      ? geometry.groups
      : [{ start: 0, count: total, materialIndex: 0 }];

  // Only the corners' places at first: nearly every triangle is somewhere else.
  const places = new Float32Array(position.count * 3);
  const at = new Vector3();
  for (let i = 0; i < position.count; i++) at.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).toArray(places, i * 3);
  const reaches = (a: number, b: number, c: number): boolean =>
    AXES.every((axis, k) => {
      const [p, q, r] = [places[a * 3 + k] ?? 0, places[b * 3 + k] ?? 0, places[c * 3 + k] ?? 0];
      return !(p <= box.min[axis] && q <= box.min[axis] && r <= box.min[axis]) && !(p >= box.max[axis] && q >= box.max[axis] && r >= box.max[axis]);
    });

  const others = Object.keys(geometry.attributes).filter((name) => !PLAIN.has(name));
  const turn = new Matrix3().getNormalMatrix(mesh.matrixWorld);
  // A mirrored mesh is drawn with its triangles the other way round, and these won't be mirrored.
  const mirrored = mesh.matrixWorld.determinant() < 0;
  const readCorner = (i: number): Corner => ({
    at: new Vector3().fromArray(places, i * 3),
    normal: new Vector3().fromBufferAttribute(geometry.getAttribute('normal'), i).applyMatrix3(turn).normalize(),
    rest: others.map((name) => {
      const attribute = geometry.getAttribute(name);
      return Array.from({ length: attribute.itemSize }, (_, k) => attribute.getComponent(i, k));
    }),
  });

  const [inside, outside]: [Shape[], Shape[]] = [[], []];
  const kept: number[] = [];
  const keptGroups: { start: number; count: number; materialIndex: number }[] = [];
  let cut = 0;
  for (const { start, count, materialIndex = 0 } of groups) {
    const material = materials[materialIndex];
    const from = kept.length;
    for (let i = start; i + 2 < start + count; i += 3) {
      const [a, b, c] = [cornerAt(i), cornerAt(i + 1), cornerAt(i + 2)];
      const parts = material && reaches(a, b, c) && partsOf({ corners: (mirrored ? [a, c, b] : [a, b, c]).map(readCorner), from: mesh, material }, box, ignore, order);
      if (!parts) {
        kept.push(a, b, c);
        continue;
      }
      cut++;
      inside.push(parts.inside);
      outside.push(...parts.outside);
    }
    keptGroups.push({ start: from, count: kept.length - from, materialIndex });
  }
  if (cut === 0) return undefined;

  const without = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) without.setAttribute(name, attribute);
  without.setIndex(kept);
  if (Array.isArray(mesh.material)) for (const group of keptGroups) without.addGroup(group.start, group.count, group.materialIndex);
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  // What's left is culled exactly as the whole was.
  without.boundingSphere = geometry.boundingSphere;
  return { mesh, without, outside, inside };
}

function partsOf(triangle: Shape, box: Box3, ignore: (y0: number, y1: number) => boolean, order: readonly Axis[]): { inside: Shape; outside: Shape[] } | undefined {
  const heights = triangle.corners.map(({ at }) => at.y);
  if (ignore(Math.min(...heights), Math.max(...heights))) return undefined;
  const outside: Shape[] = [];
  let left: Shape | undefined = triangle;
  for (const axis of order) {
    const low: ReturnType<typeof split> = split(left, axis, box.min[axis]);
    if (low.below) outside.push(low.below);
    if (!low.above) return undefined;
    const high: ReturnType<typeof split> = split(low.above, axis, box.max[axis]);
    if (high.above) outside.push(high.above);
    if (!high.below) return undefined;
    left = high.below;
  }
  if (areaOf(left) < 1e-7) return undefined;
  return { inside: left, outside: outside.filter((shape) => widthOf(shape) >= LEAST_WIDTH) };
}

/** Shapes that share a material and carry the same things, as one geometry each. */
export function joinShapes(shapes: readonly Shape[]): { geometry: BufferGeometry; material: Material; from: Mesh }[] {
  const joined = new Map<string, Shape[]>();
  for (const shape of shapes) {
    const key = `${shape.material.id}|${shape.from.id}`;
    joined.set(key, [...(joined.get(key) ?? []), shape]);
  }
  return [...joined.values()].flatMap((group) => {
    const [first] = group;
    if (!first) return [];
    const { from, material } = first;
    const corners = group.flatMap((shape) => shape.corners.slice(2).flatMap((corner, i) => [shape.corners[0], shape.corners[i + 1], corner])).filter((corner) => corner !== undefined);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(corners.flatMap(({ at }) => at.toArray()), 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(corners.flatMap(({ normal }) => normal.toArray()), 3));
    Object.keys(from.geometry.attributes)
      .filter((name) => !PLAIN.has(name))
      .forEach((name, i) => {
        const size = from.geometry.getAttribute(name).itemSize;
        geometry.setAttribute(name, new Float32BufferAttribute(corners.flatMap(({ rest }) => rest[i] ?? []), size));
      });
    return [{ geometry, material, from }];
  });
}
