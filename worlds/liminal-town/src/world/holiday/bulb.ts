import { Vector3, type BufferGeometry } from 'three';

/**
 * One bulb taken out of Kenney's string of lights (SPEC §13, D62). The model is a single swag
 * with its colours painted on, and nothing on it glows. Taking a bulb off lets the town hang
 * them from its own hooks, any distance apart, each with its own colour, fade or dead glass.
 */
export interface BulbShape {
  /** Corners, three to a triangle, with the bulb hanging down from the origin. */
  glass: BulbPart;
  cap: BulbPart;
  /** How far the bulb reaches below the wire, in metres. */
  drop: number;
}

export interface BulbPart {
  points: readonly Vector3[];
  normals: readonly Vector3[];
}

/** How far apart two swatches of the model's palette are, at least, across its texture. */
const SWATCH = 0.05;

/** `strand` is a swag centred on x = 0, whose middle bulb hangs straight down. */
export function middleBulb(strand: BufferGeometry): BulbShape | null {
  const position = strand.getAttribute('position');
  const normal = strand.getAttribute('normal');
  const uv = strand.getAttribute('uv');
  const pieces = joinedPieces(strand);
  if (pieces.length < 2) return null;
  // The wire is the biggest piece. The caps are painted from the same swatch as the wire.
  const wire = pieces.reduce((a, b) => (b.length > a.length ? b : a));
  const wireSwatch = uv.getX(wire[0] ?? 0);
  const across = (piece: readonly number[]) => Math.abs(piece.reduce((sum, i) => sum + position.getX(i), 0) / piece.length);
  const bulb = pieces.filter((piece) => piece !== wire).reduce((a, b) => (across(b) < across(a) ? b : a));

  const top = Math.max(...bulb.map((i) => position.getY(i)));
  const bottom = Math.min(...bulb.map((i) => position.getY(i)));
  const part = (isGlass: boolean): BulbPart => {
    const corners = bulb.filter((_, k) => {
      const first = bulb[k - (k % 3)] ?? 0;
      return Math.abs(uv.getX(first) - wireSwatch) > SWATCH === isGlass;
    });
    return {
      points: corners.map((i) => new Vector3(position.getX(i), position.getY(i) - top, position.getZ(i))),
      normals: corners.map((i) => new Vector3().fromBufferAttribute(normal, i)),
    };
  };
  const shape = { glass: part(true), cap: part(false), drop: top - bottom };
  return shape.glass.points.length > 0 ? shape : null;
}

/** The corners of each separate piece, whole triangles at a time. The geometry has no index. */
function joinedPieces(geometry: BufferGeometry): number[][] {
  const position = geometry.getAttribute('position');
  const parent = Array.from({ length: position.count }, (_, i) => i);
  const root = (i: number): number => {
    let at = i;
    while (parent[at] !== at) at = parent[at] ?? at;
    parent[i] = at;
    return at;
  };
  const seen = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    // Corners in the same place belong together, to a tenth of a millimetre.
    const place = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => Math.round(v * 1e4)).join();
    const same = seen.get(place);
    if (same === undefined) seen.set(place, i);
    else parent[root(i)] = root(same);
    if (i % 3 > 0) parent[root(i)] = root(i - (i % 3));
  }
  const pieces = new Map<number, number[]>();
  for (let i = 0; i < position.count; i++) {
    const piece = pieces.get(root(i)) ?? [];
    piece.push(i);
    pieces.set(root(i), piece);
  }
  return [...pieces.values()];
}
