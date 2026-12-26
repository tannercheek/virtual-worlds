import { Group } from 'three';
import { box, cyl } from '../kit';
import type { PropMaterials } from './materials';
import { bar, cone, type Point } from './shapes';

/**
 * Stand-ins for the two models from Kenney's Holiday Kit (SPEC §13, D62), for when the pack
 * isn't downloaded.
 */

/** A small cut tree, 1.6 m tall: a stub of trunk and three tiers. */
export function smallTree(m: PropMaterials): Group {
  const tree = new Group();
  tree.add(cyl(0, 0, 0, 0.09, 0.34, m.town.bark, 6));
  tree.add(cone(0, 0.28, 0, 0.5, 0.62, m.town.foliage));
  tree.add(cone(0, 0.66, 0, 0.38, 0.52, m.town.foliage));
  tree.add(cone(0, 1.04, 0, 0.28, 0.56, m.town.foliage));
  return tree;
}

/** One swag of bulbs, 1.2 m across, drooping between its ends. */
export function lightStrand(m: PropMaterials): Group {
  const strand = new Group();
  const at = (t: number): Point => [(t - 0.5) * 1.2, 0.37 - 0.23 * 4 * t * (1 - t), 0];
  const PIECES = 8;
  for (let i = 0; i < PIECES; i++) strand.add(bar(at(i / PIECES), at((i + 1) / PIECES), 0.024, m.town.darkMetal));
  for (const t of [0.15, 0.325, 0.5, 0.675, 0.85]) {
    const [x, y] = at(t);
    strand.add(box(x, y - 0.14, 0, 0.07, 0.13, 0.07, m.town.paintedRed));
  }
  return strand;
}
