import { CylinderGeometry, Group, Mesh, SphereGeometry } from 'three';
import { box, boxBetween as between, cyl, streetSign as kitStreetSign } from '../kit';
import { propGlow, type PropMaterials } from './materials';
import { glowing } from './prop';
import { around, bar, cone, disc, ring, taper } from './shapes';

/**
 * Signs, lamps and tall things on poles. Each stands on the ground, centred, facing south
 * (+z), except the porch light, which is fixed to a wall at its back.
 */

/** A street-name sign at a corner: MAIN ST one way, ELM ST the other. */
export function streetSign(m: PropMaterials): Group {
  return kitStreetSign(
    0,
    0,
    [
      { along: 'x', label: m.bladeMain },
      { along: 'z', label: m.bladeElm },
    ],
    m.town.metal,
    m.town.paintedGreen,
  );
}

/** An eight-sided STOP sign on a post. */
export function stopSign(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 0, 0, 0.06, 2.2, 0.06, m.town.metal));
  g.add(disc(0, 2.1, 0.05, 0.3, 0.03, m.stopFace, m.town.paintedRed));
  return g;
}

/** A NO PARKING plate on a post. */
export function noParkingSign(m: PropMaterials): Group {
  const metal = m.town.metal;
  const g = new Group();
  g.add(box(0, 0, 0, 0.06, 2.3, 0.06, metal));
  g.add(box(0, 1.9, 0.04, 0.5, 0.25, 0.015, [metal, metal, metal, metal, m.noParking, metal]));
  return g;
}

/** The town's cobra-head streetlight (DESIGN §6): a 6.2 m pole, a 1.7 m arm out to the south. */
export function cobraLamp(m: PropMaterials): Group {
  const head = propGlow.lamp();
  const g = new Group();
  g.add(box(0, 0, -0.85, 0.18, 6.2, 0.18, m.town.darkMetal));
  g.add(between(-0.06, 0.06, 6.05, 6.15, -0.85, 0.85, m.town.darkMetal));
  g.add(box(0, 5.9, 0.85, 0.6, 0.2, 0.36, head));
  return glowing(g, head);
}

/** A park lamp: a short dark post with a white globe on top. */
export function globeLamp(m: PropMaterials): Group {
  const globe = propGlow.lamp();
  const g = new Group();
  g.add(cyl(0, 0, 0, 0.16, 0.3, m.town.darkMetal, 8));
  g.add(cyl(0, 0.3, 0, 0.06, 3.2, m.town.darkMetal, 6));
  g.add(cyl(0, 3.5, 0, 0.1, 0.08, m.town.darkMetal, 8));
  const ball = new Mesh(new SphereGeometry(0.22, 8, 6), globe);
  ball.position.set(0, 3.8, 0);
  g.add(ball);
  return glowing(g, globe);
}

/** A porch light: a small lantern on a back plate, fixed to a wall. */
export function porchLight(m: PropMaterials): Group {
  const lens = propGlow.lamp();
  const g = new Group();
  g.add(box(0, 0, -0.085, 0.16, 0.3, 0.03, m.town.darkMetal));
  g.add(box(0, 0.06, -0.01, 0.14, 0.2, 0.12, lens));
  g.add(box(0, 0.26, -0.01, 0.2, 0.04, 0.18, m.town.darkMetal));
  return glowing(g, lens);
}

/** A flagpole on a concrete base, with only its rope: there's never a flag (DESIGN §14). */
export function flagpole(m: PropMaterials): Group {
  const g = new Group();
  g.add(cyl(0, 0, 0, 0.3, 0.25, m.town.concrete, 8));
  g.add(taper(0, 0.25, 0, 0.07, 0.04, 8.8, m.town.metal, 6));
  const ball = new Mesh(new SphereGeometry(0.07, 6, 4), m.town.metal);
  ball.position.set(0, 9.1, 0);
  g.add(ball);
  g.add(box(0.06, 0.9, 0, 0.012, 8.15, 0.012, m.rope));
  g.add(box(0.075, 0.95, 0, 0.03, 0.12, 0.03, m.town.darkMetal));
  return g;
}

/**
 * The water tower on four legs, with braces, a catwalk, a ladder and a cone roof. Its tank
 * is blank: the owner hasn't named the town yet (DESIGN §9).
 */
export function waterTower(m: PropMaterials): Group {
  const steel = m.town.darkMetal;
  const g = new Group();
  const legs = [[-3.2, -3.2], [3.2, -3.2], [3.2, 3.2], [-3.2, 3.2]] as const;
  for (const [x, z] of legs) g.add(box(x, 0, z, 0.3, 20.2, 0.3, steel));
  legs.forEach(([x0, z0], i) => {
    const [x1, z1] = legs[(i + 1) % legs.length] ?? legs[0];
    for (const [low, high] of [[1, 9], [10, 19]] as const) {
      g.add(bar([x0, low, z0], [x1, high, z1], 0.08, steel));
      g.add(bar([x1, low, z1], [x0, high, z0], 0.08, steel));
    }
    g.add(bar([x0, 10, z0], [x1, 10, z1], 0.12, steel));
  });
  g.add(cyl(0, 19.9, 0, 4.4, 0.15, steel, 8));
  g.add(...ring(0, 21, 0, 4.4, 0.06, steel));
  for (const [x, z] of around(8, 4.4, Math.PI / 8)) g.add(box(x, 20.05, z, 0.05, 0.95, 0.05, steel));
  // Split into short edges, so the tank catches light along its height (DESIGN §3).
  const tank = new Mesh(new CylinderGeometry(4, 4, 5, 16, 4), m.tankPaint);
  tank.position.set(0, 20.05 + 2.5, 0);
  g.add(tank);
  g.add(cone(0, 25.05, 0, 4.2, 1.6, m.tankPaint));
  g.add(box(0, 26.65, 0, 0.2, 0.3, 0.2, steel));
  // A ladder up the south-east leg to the catwalk.
  for (const x of [2.95, 3.35]) g.add(box(x, 0, 3.45, 0.04, 20.9, 0.04, steel));
  for (let y = 0.4; y < 20.9; y += 0.4) g.add(box(3.15, y, 3.45, 0.4, 0.03, 0.03, steel));
  return g;
}
