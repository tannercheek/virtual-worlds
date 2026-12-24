import { CylinderGeometry, Group, Mesh } from 'three';
import { box } from '../kit';
import type { PropMaterials } from './materials';
import { bar } from './shapes';

/**
 * Things fixed to buildings (DESIGN §6: "something on its roofline or walls"). Each is built
 * with its back against a wall along its north side, its bottom at y = 0, so an area puts it
 * at the height it belongs.
 */

/** Platforms this far above the fire escape's bottom: the second and third floors. */
const ESCAPE_FLOORS = [1.0, 4.2] as const;

/**
 * A fire escape for a three-storey building: two railed platforms, a stair between them and
 * a drop ladder hanging below the first. Its bottom is the ladder's foot, 2.2 m up the wall.
 */
export function fireEscape(m: PropMaterials): Group {
  const iron = m.town.darkMetal;
  const g = new Group();
  for (const y of ESCAPE_FLOORS) {
    g.add(box(0, y, -0.05, 3.0, 0.05, 1.1, iron));
    g.add(box(0, y + 0.95, 0.48, 3.0, 0.04, 0.04, iron));
    for (const x of [-1.48, 1.48]) g.add(box(x, y + 0.95, -0.05, 0.04, 0.04, 1.1, iron));
    for (let x = -1.48; x <= 1.49; x += 0.37) g.add(box(x, y, 0.48, 0.03, 0.95, 0.03, iron));
    for (const x of [-1.3, 1.3]) g.add(bar([x, y - 0.02, 0.45], [x, y - 0.7, -0.6], 0.04, iron));
  }
  // The stair, from the lower platform's east end up to the upper one's west end.
  const [low, high] = ESCAPE_FLOORS;
  const from = [0.9, low + 0.05, 0.15] as const;
  const to = [-1.0, high, 0.15] as const;
  for (const z of [-0.15, 0.45]) g.add(bar([from[0], from[1], z], [to[0], to[1], z], 0.04, iron, 0.2));
  for (let i = 1; i < 10; i++) {
    const k = i / 10;
    g.add(box(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, 0.15, 0.22, 0.03, 0.6, iron));
  }
  // The drop ladder, from the ground-floor side of the first platform.
  for (const x of [0.95, 1.35]) g.add(box(x, 0, 0.42, 0.03, low, 0.03, iron));
  for (let y = 0.15; y < low; y += 0.28) g.add(box(1.15, y, 0.42, 0.4, 0.025, 0.025, iron));
  return g;
}

/** A window air-conditioner on two brackets, its grille to the street. */
export function acUnit(m: PropMaterials): Group {
  const g = new Group();
  for (const x of [-0.25, 0.25]) g.add(box(x, 0, -0.03, 0.04, 0.04, 0.56, m.town.darkMetal));
  g.add(box(0, 0.04, -0.01, 0.66, 0.42, 0.6, m.beigeMetal));
  g.add(box(0, 0.08, 0.295, 0.6, 0.34, 0.01, m.grille));
  return g;
}

/**
 * A downpipe from the roof to the ground: a length of gutter at the top, brackets up the wall
 * and a shoe at the foot that throws the water clear.
 */
export function downpipe(m: PropMaterials): Group {
  const pipe = m.town.metal;
  const g = new Group();
  g.add(box(0, 0.3, -0.08, 0.1, 5.9, 0.1, pipe));
  g.add(box(0, 0.18, -0.08, 0.1, 0.12, 0.1, pipe));
  g.add(box(0, 0.08, -0.02, 0.1, 0.1, 0.24, pipe));
  g.add(box(0, 6.2, -0.02, 0.3, 0.12, 0.22, pipe));
  for (let y = 1.2; y < 6; y += 1.6) g.add(box(0, y, -0.13, 0.14, 0.04, 0.04, m.town.darkMetal));
  return g;
}

/** A kitchen or bathroom vent: a sloping hood over a louvred grille. */
export function vent(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 0, -0.05, 0.55, 0.45, 0.3, m.town.metal));
  g.add(box(0, 0.04, 0.105, 0.48, 0.34, 0.01, m.grille));
  g.add(bar([0, 0.46, -0.19], [0, 0.42, 0.1], 0.6, m.town.metal, 0.04));
  return g;
}

/** A satellite dish on a wall bracket, tipped up to the southern sky. */
export function satelliteDish(m: PropMaterials): Group {
  const metal = m.town.metal;
  const g = new Group();
  g.add(box(0, 0.1, -0.37, 0.12, 0.25, 0.03, m.town.darkMetal));
  g.add(bar([0, 0.22, -0.36], [0, 0.35, -0.08], 0.04, m.town.darkMetal));
  // An open, shallow bowl. Both faces show and catch light.
  const bowl = new Mesh(new CylinderGeometry(0.36, 0.08, 0.12, 8, 1, true), m.dishMetal);
  bowl.position.set(0, 0.42, 0.02);
  bowl.rotation.x = 1.0;
  g.add(bowl);
  g.add(bar([0, 0.3, 0.06], [0, 0.62, 0.3], 0.025, metal));
  g.add(box(0, 0.6, 0.3, 0.06, 0.06, 0.08, m.town.darkMetal));
  return g;
}
