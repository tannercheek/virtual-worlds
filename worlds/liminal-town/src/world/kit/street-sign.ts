import { Group, type Material } from 'three';
import { box } from './box';

/** A blade's length and height, in metres. Its label material should cover it once. */
export const BLADE_SIZE = [0.9, 0.18] as const;

export interface Blade {
  /** The way the blade points: along the street it names. */
  along: 'x' | 'z';
  /** The name, on both faces. */
  label: Material;
}

/**
 * A street-name sign: a thin post with one or two blades at the top, crossed when there are
 * two. Each blade runs along the street it names, so it's read from the street crossing it.
 */
export function streetSign(
  x: number,
  z: number,
  blades: readonly Blade[],
  post: Material,
  edge: Material,
): Group {
  const sign = new Group();
  sign.add(box(x, 0, z, 0.07, 2.95, 0.07, post));
  const [length, height] = BLADE_SIZE;
  blades.forEach(({ along, label }, i) => {
    const bottom = 2.74 - i * 0.22;
    // Faces in three.js order: +x, −x, top, bottom, +z, −z.
    if (along === 'x') {
      sign.add(box(x, bottom, z, length, height, 0.025, [edge, edge, edge, edge, label, label]));
    } else {
      sign.add(box(x, bottom, z, 0.025, height, length, [label, label, edge, edge, edge, edge]));
    }
  });
  return sign;
}
