import { Group, Mesh, CylinderGeometry } from 'three';
import type { Rng } from '../../engine/clock';
import { box } from '../kit';
import type { PropMaterials } from './materials';
import { around, bar, cone, triangle } from './shapes';

/**
 * The playground, the park and the school field (DESIGN §14). Each stands on the ground,
 * centred, facing south (+z).
 */

/** A swing set: A-frame legs, a top bar and two seats on chains. One seat hangs a little turned. */
export function swings(m: PropMaterials, rng: Rng): Group {
  const frame = m.town.paintedBlue;
  const g = new Group();
  for (const x of [-1.8, 1.8]) {
    g.add(bar([x, 0.03, -0.9], [x, 2.4, 0], 0.07, frame));
    g.add(bar([x, 0.03, 0.9], [x, 2.4, 0], 0.07, frame));
  }
  g.add(box(0, 2.36, 0, 3.7, 0.08, 0.08, frame));
  const turned = rng() < 0.5 ? -0.7 : 0.7;
  for (const x of [-0.7, 0.7]) {
    const seat = new Group();
    seat.position.set(x, 0, 0);
    for (const side of [-0.2, 0.2]) seat.add(box(side, 0.45, 0, 0.015, 1.91, 0.015, m.town.metal));
    seat.add(box(0, 0.42, 0, 0.45, 0.03, 0.18, m.town.tire));
    if (x === turned) seat.rotation.y = 0.25;
    g.add(seat);
  }
  return g;
}

/** A slide: a ladder up the back to a railed platform, and the chute down to the south. */
export function slide(m: PropMaterials): Group {
  const frame = m.town.paintedBlue;
  const g = new Group();
  for (const x of [-0.25, 0.25]) g.add(bar([x, 0.02, -1.7], [x, 1.55, -1.38], 0.05, frame));
  for (let k = 1; k < 6; k++) {
    const t = k / 6;
    g.add(box(0, 1.55 * t, -1.7 + 0.32 * t, 0.5, 0.03, 0.04, frame));
  }
  g.add(box(0, 1.5, -1.15, 0.7, 0.05, 0.5, frame));
  for (const x of [-0.33, 0.33]) {
    g.add(box(x, 1.55, -1.15, 0.04, 0.6, 0.5, frame));
    g.add(box(x, 0, -0.95, 0.06, 1.5, 0.06, frame));
  }
  // The chute, and its low sides.
  g.add(bar([0, 1.52, -0.9], [0, 0.32, 1.35], 0.5, m.town.metal, 0.03));
  for (const x of [-0.26, 0.26]) g.add(bar([x, 1.6, -0.9], [x, 0.4, 1.35], 0.03, frame, 0.12));
  g.add(box(0, 0.26, 1.5, 0.5, 0.04, 0.32, m.town.metal));
  g.add(box(0, 0, 1.5, 0.06, 0.26, 0.06, frame));
  return g;
}

/** A climbing frame: a 2 m cube of bars with rungs at three heights. */
export function climbingFrame(m: PropMaterials): Group {
  const bars = m.town.paintedGreen;
  const g = new Group();
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(x, 0, z, 0.05, 2.0, 0.05, bars));
  for (const y of [0.7, 1.35, 1.97]) {
    for (const z of [-1, 1]) g.add(box(0, y, z, 2.0, 0.03, 0.03, bars));
    for (const x of [-1, 1]) g.add(box(x, y, 0, 0.03, 0.03, 2.0, bars));
  }
  for (const x of [-0.5, 0, 0.5]) g.add(box(x, 1.97, 0, 0.03, 0.03, 2.0, bars));
  return g;
}

/** A wooden picnic table with its benches joined on, on crossed legs. */
export function picnicTable(m: PropMaterials): Group {
  const wood = m.town.wood;
  const g = new Group();
  g.add(box(0, 0.72, 0, 1.8, 0.05, 0.75, wood));
  for (const z of [-0.6, 0.6]) g.add(box(0, 0.42, z, 1.8, 0.04, 0.28, wood));
  for (const x of [-0.7, 0.7]) {
    g.add(bar([x, 0.03, -0.68], [x, 0.72, 0.15], 0.06, wood));
    g.add(bar([x, 0.03, 0.68], [x, 0.72, -0.15], 0.06, wood));
    g.add(box(x, 0.38, 0, 0.06, 0.04, 1.5, wood));
  }
  return g;
}

/** An eight-sided gazebo: a raised floor, posts and railings, a shingle roof, a step at the front. */
export function gazebo(m: PropMaterials): Group {
  const wood = m.whiteWood;
  const g = new Group();
  const floor = new Mesh(new CylinderGeometry(2.2, 2.2, 0.3, 8, 1, false, Math.PI / 8), m.town.wood);
  floor.position.set(0, 0.15, 0);
  g.add(floor);
  const posts = around(8, 2.0, Math.PI / 8);
  for (const [x, z] of posts) g.add(box(x, 0.3, z, 0.12, 2.6, 0.12, wood));
  posts.forEach(([x0, z0], i) => {
    const [x1, z1] = posts[(i + 1) % posts.length] ?? posts[0] ?? [0, 0];
    // The entrance faces south: no railing across it.
    if (z0 > 1 && z1 > 1) return;
    for (const y of [0.4, 1.2]) g.add(bar([x0, y, z0], [x1, y, z1], 0.06, wood));
    g.add(bar([x0, 2.8, z0], [x1, 2.8, z1], 0.1, wood));
  });
  g.add(cone(0, 2.9, 0, 2.5, 1.0, m.town.shingles));
  g.add(box(0, 3.9, 0, 0.12, 0.15, 0.12, wood));
  g.add(box(0, 0, 2.3, 1.2, 0.15, 0.45, m.town.wood));
  return g;
}

/** Four rows of aluminium bleachers on a frame, with a rail along the back. */
export function bleachers(m: PropMaterials): Group {
  const g = new Group();
  for (let i = 0; i < 4; i++) {
    const seatY = 0.45 * (i + 1);
    const z = 1.1 - i * 0.7;
    g.add(box(0, seatY, z, 6.0, 0.05, 0.3, m.town.metal));
    g.add(box(0, seatY - 0.4, z + 0.38, 6.0, 0.03, 0.26, m.town.metal));
  }
  for (const x of [-2.9, 0, 2.9]) {
    g.add(bar([x, 0.05, 1.55], [x, 1.85, -1.1], 0.08, m.town.darkMetal));
    g.add(box(x, 0, -1.15, 0.08, 2.05, 0.08, m.town.darkMetal));
  }
  g.add(box(0, 2.0, -1.15, 6.0, 0.05, 0.05, m.town.darkMetal));
  return g;
}

/** A football goal: posts and crossbar, a frame running back and a net on the back and sides. */
export function goalposts(m: PropMaterials): Group {
  const white = m.whiteWood;
  // The goal line is at the front, the net's foot 1.5 m behind it.
  const [line, back] = [0.75, -0.75];
  const g = new Group();
  for (const x of [-3.66, 3.66]) {
    g.add(box(x, 0, line, 0.12, 2.44, 0.12, white));
    g.add(bar([x, 2.4, line - 0.04], [x, 0.02, back], 0.05, m.town.metal));
    g.add(triangle([x, 2.38, line - 0.06], [x, 0.02, line - 0.06], [x, 0.02, back], m.net));
  }
  g.add(box(0, 2.32, line, 7.44, 0.12, 0.12, white));
  g.add(box(0, 0, back, 7.3, 0.05, 0.05, m.town.metal));
  g.add(bar([0, 2.38, line - 0.08], [0, 0.04, back], 7.3, m.net, 0.01));
  return g;
}
