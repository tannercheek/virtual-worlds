import { Group, Mesh, PlaneGeometry } from 'three';
import { box, cyl } from '../kit';
import { singlePine } from '../forest';
import type { PropMaterials } from './materials';

/**
 * Procedural nature for the forest, the trail and the overlook. Each stands on the ground,
 * centred. The stand-ins for the imported pieces.
 */

/** A low, blocky boulder about 1.6 m long. */
export function rock(m: PropMaterials): Group {
  const rock = new Group();
  rock.add(box(0, 0, 0, 1.1, 0.55, 1.6, m.rock, { ry: 0.3 }));
  rock.add(box(0.15, 0.4, -0.1, 0.7, 0.3, 0.9, m.rock, { ry: -0.2 }));
  return rock;
}

/** A fallen log, 3 m long, lying east–west. */
export function log(m: PropMaterials): Group {
  const log = new Group();
  const trunk = cyl(0, -1.5, 0, 0.2, 3.0, m.town.bark);
  // On its side: the upright cylinder turned to lie along x, resting on the ground.
  trunk.rotation.z = Math.PI / 2;
  trunk.position.set(0, 0.2, 0);
  log.add(trunk);
  return log;
}

/** A cut stump, 0.5 m tall. */
export function stump(m: PropMaterials): Group {
  const stump = new Group();
  stump.add(cyl(0, 0, 0, 0.28, 0.5, m.town.bark, 7));
  return stump;
}

/** A low bush: two crossed cut-out leaf cards, 0.9 m tall. */
export function bush(m: PropMaterials): Group {
  const bush = new Group();
  for (const turn of [0, Math.PI / 2]) {
    const card = new Mesh(new PlaneGeometry(1.2, 0.9, 1, 1).translate(0, 0.45, 0), m.town.foliage);
    card.rotation.y = turn;
    bush.add(card);
  }
  return bush;
}

/** One forest pine, 11 m tall. */
export function pine(m: PropMaterials): Group {
  const pine = new Group();
  pine.add(singlePine(11, m.town.pine));
  return pine;
}
