import { Group, Mesh, PlaneGeometry, type Material } from 'three';
import { box } from './box';

export interface TreeMaterials {
  bark: Material;
  /** A see-through, two-sided, swaying PSX material. */
  foliage: Material;
}

/**
 * A PS1-style tree: a trunk and three crossed cut-out cards, plus a flat card on top so it
 * reads from above. `turn` (0–1) spins it, so a row of trees doesn't look stamped.
 */
export function tree(x: number, z: number, scale: number, turn: number, materials: TreeMaterials): Group {
  const tree = new Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  tree.rotation.y = turn * Math.PI;
  tree.add(box(0, 0, 0, 0.26, 2.6, 0.26, materials.bark));
  for (let k = 0; k < 3; k++) {
    const card = new PlaneGeometry(3.4, 3.8, 2, 3).translate(0, 3.9, 0);
    const leaves = new Mesh(card, materials.foliage);
    leaves.rotation.y = (k * Math.PI) / 3;
    tree.add(leaves);
  }
  const crown = new PlaneGeometry(2.6, 2.6, 1, 1).rotateX(-Math.PI / 2).translate(0, 4.9, 0);
  tree.add(new Mesh(crown, materials.foliage));
  return tree;
}
