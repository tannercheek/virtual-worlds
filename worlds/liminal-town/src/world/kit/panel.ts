import type { Material, Mesh } from 'three';
import { quad, type Facing } from './quad';

/**
 * A piece of wall between two points along it and two heights, its texture measured from
 * `origin` rather than its own corner. So the pieces round a door or a window carry on one
 * pattern: a painted band stays level, a course of bricks unbroken.
 */
export function panel(
  facing: Facing,
  at: number,
  [from, to]: readonly [number, number],
  [y0, y1]: readonly [number, number],
  material: Material,
  { seg = 1.6, origin = [0, 0] }: { seg?: number; origin?: readonly [along: number, y: number] } = {},
): Mesh {
  const alongX = facing === 'pz' || facing === 'nz';
  const middle = (from + to) / 2;
  const [width, height] = [to - from, y1 - y0];
  const pieces = (size: number) => Math.max(1, Math.ceil(size / seg));
  const mesh = quad(alongX ? middle : at, (y0 + y1) / 2, alongX ? at : middle, width, height, facing, material, {
    sx: pieces(width),
    sy: pieces(height),
  });
  // Seen from the front, "right" runs along +x or +z for two of the facings, and back for the others.
  const start = facing === 'pz' || facing === 'nx' ? from - origin[0] : origin[0] - to;
  const uv = mesh.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width + start, uv.getY(i) * height + y0 - origin[1]);
  return mesh;
}
