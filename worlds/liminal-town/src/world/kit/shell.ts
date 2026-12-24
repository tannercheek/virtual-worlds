import { Group, type Material } from 'three';
import { boxBetween as between } from './box';

/**
 * The outside of a room that's open to the south: a thin skin over its back, its two sides and
 * its roof, in an outdoor material. A room's own surfaces take its thin interior fog, so seen
 * from outside they would show through fog that hides everything else around them.
 * `x0`–`x1`, `z0` and `top` are the room's outer edges; it runs south to `z1`.
 */
export function shell(x0: number, x1: number, z0: number, z1: number, top: number, material: Material, skin = 0.05): Group {
  const outside = new Group();
  outside.add(between(x0 - skin, x1 + skin, 0, top, z0 - skin, z0, material));
  outside.add(between(x0 - skin, x0, 0, top, z0, z1, material));
  outside.add(between(x1, x1 + skin, 0, top, z0, z1, material));
  outside.add(between(x0 - skin, x1 + skin, top, top + skin, z0 - skin, z1, material));
  return outside;
}
