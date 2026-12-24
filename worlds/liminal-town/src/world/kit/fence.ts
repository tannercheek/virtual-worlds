import type { Material, Mesh } from 'three';
import { quad, type Facing } from './quad';

/**
 * A run of chain-link fence: one see-through quad with the mesh measured in metres, split
 * about every 2 m so it catches light.
 */
export function fence(
  cx: number,
  cy: number,
  cz: number,
  length: number,
  height: number,
  facing: Facing,
  material: Material,
  pieces: { sx: number; sy: number } = { sx: Math.max(1, Math.round(length / 2)), sy: 2 },
): Mesh {
  return quad(cx, cy, cz, length, height, facing, material, { ...pieces, meters: true });
}
