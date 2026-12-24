import { BufferGeometry, Float32BufferAttribute } from 'three';

/**
 * Models are lit per corner, like the rest of the town, so a long face with no corners in the
 * middle would miss a light pool across it (DESIGN §3). Models are split a little finer than
 * the kit's 1.6 m (SPEC §6.14).
 */
export const MODEL_MAX_EDGE = 1.5;

interface Layout {
  name: string;
  size: number;
  offset: number;
}

/**
 * Splits every triangle with an edge longer than `maxEdge` across its longest edge, again and
 * again, until none is left. Every attribute is blended at the new corners, and normals are
 * made unit length again. Returns geometry with no index and no groups.
 */
export function tessellate(source: BufferGeometry, maxEdge = MODEL_MAX_EDGE): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  const position = geometry.getAttribute('position');
  if (!position) throw new Error('Geometry with no positions.');

  // Position first, so a corner's first three numbers are always where it is.
  const names = ['position', ...Object.keys(geometry.attributes).filter((name) => name !== 'position')];
  let stride = 0;
  const layout: Layout[] = names.map((name) => {
    const size = geometry.getAttribute(name).itemSize;
    const entry = { name, size, offset: stride };
    stride += size;
    return entry;
  });

  const corner = (index: number): number[] => {
    const values: number[] = [];
    for (const { name, size } of layout) {
      const attribute = geometry.getAttribute(name);
      for (let c = 0; c < size; c++) values.push(attribute.getComponent(index, c));
    }
    return values;
  };

  const limit = maxEdge * maxEdge;
  const output: number[][] = [];
  const pending: number[][][] = [];
  for (let i = 0; i + 2 < position.count; i += 3) pending.push([corner(i), corner(i + 1), corner(i + 2)]);

  const normal = layout.find((entry) => entry.name === 'normal');
  const midpoint = (a: number[], b: number[]): number[] => {
    const middle = a.map((value, c) => (value + (b[c] ?? 0)) / 2);
    if (normal) {
      const { offset } = normal;
      const length = Math.hypot(middle[offset] ?? 0, middle[offset + 1] ?? 0, middle[offset + 2] ?? 0);
      if (length > 0) for (let c = 0; c < 3; c++) middle[offset + c] = (middle[offset + c] ?? 0) / length;
    }
    return middle;
  };

  for (let triangle = pending.pop(); triangle !== undefined; triangle = pending.pop()) {
    let longest = 0;
    let longestLength = 0;
    for (let e = 0; e < 3; e++) {
      const length = squaredDistance(triangle[e] ?? [], triangle[(e + 1) % 3] ?? []);
      if (length > longestLength) {
        longest = e;
        longestLength = length;
      }
    }
    if (longestLength <= limit) {
      output.push(...triangle);
      continue;
    }
    // Keeps the corners in the same turning order, so the faces still face the same way.
    const from = triangle[longest] ?? [];
    const to = triangle[(longest + 1) % 3] ?? [];
    const opposite = triangle[(longest + 2) % 3] ?? [];
    const middle = midpoint(from, to);
    pending.push([from, middle, opposite], [middle, to, opposite]);
  }

  const result = new BufferGeometry();
  for (const { name, size, offset } of layout) {
    const values = new Float32Array(output.length * size);
    output.forEach((vertex, v) => {
      for (let c = 0; c < size; c++) values[v * size + c] = vertex[offset + c] ?? 0;
    });
    result.setAttribute(name, new Float32BufferAttribute(values, size));
  }
  return result;
}

function squaredDistance(a: readonly number[], b: readonly number[]): number {
  const dx = (a[0] ?? 0) - (b[0] ?? 0);
  const dy = (a[1] ?? 0) - (b[1] ?? 0);
  const dz = (a[2] ?? 0) - (b[2] ?? 0);
  return dx * dx + dy * dy + dz * dz;
}

/** The longest edge of any triangle, for the tests. */
export function longestEdge(geometry: BufferGeometry): number {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute('position');
  let longest = 0;
  const at = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)];
  for (let i = 0; i + 2 < position.count; i += 3) {
    for (let e = 0; e < 3; e++) {
      longest = Math.max(longest, Math.sqrt(squaredDistance(at(i + e), at(i + ((e + 1) % 3)))));
    }
  }
  return longest;
}
