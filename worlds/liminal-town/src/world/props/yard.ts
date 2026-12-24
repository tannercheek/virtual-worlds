import { CylinderGeometry, Group, Mesh, type Material } from 'three';
import type { Rng } from '../../engine/clock';
import { box, cyl, fence } from '../kit';
import type { PropMaterials } from './materials';
import { bar, lying, ring } from './shapes';

/**
 * Front yards and back yards (DESIGN §14, suburbs): fences, a hedge, a mailbox on a post and
 * a basketball hoop. Fences are 4 m runs along x, centred, to be lined up end to end.
 */

/** 4 m of chain-link with three posts and a top rail. */
export function chainLinkFence(m: PropMaterials): Group {
  const g = new Group();
  for (const x of [-2, 0, 2]) g.add(cyl(x, 0, 0, 0.03, 1.85, m.town.metal, 5));
  g.add(box(0, 1.75, 0, 4.0, 0.04, 0.04, m.town.metal));
  g.add(fence(0, 0.9, 0, 4, 1.75, 'pz', m.town.chainLink, { sx: 2, sy: 2 }));
  return g;
}

/** 4 m of picket fence gone grey, each picket a little different, one leaning. */
export function picketFence(m: PropMaterials, rng: Rng): Group {
  const paint = m.whiteWood;
  const g = new Group();
  for (const x of [-1.96, 1.96]) g.add(box(x, 0, -0.03, 0.08, 1.05, 0.08, paint));
  for (const y of [0.3, 0.75]) g.add(box(0, y, -0.03, 3.84, 0.08, 0.03, paint));
  const leaning = Math.floor(rng() * 23);
  for (let i = 0; i < 23; i++) {
    const x = -1.76 + i * 0.16;
    const picket = box(x, 0, 0.0, 0.09, 0.96 + rng() * 0.04, 0.02, paint);
    if (i === leaning) picket.rotation.z = 0.06;
    g.add(picket);
  }
  return g;
}

/** 4 m of tall board fence on two rails. */
export function woodFence(m: PropMaterials, rng: Rng): Group {
  const g = new Group();
  for (const x of [-1.95, 1.95]) g.add(box(x, 0, -0.04, 0.1, 1.85, 0.1, m.town.wood));
  for (const y of [0.35, 1.4]) g.add(box(0, y, -0.05, 3.8, 0.08, 0.04, m.town.wood));
  for (let i = 0; i < 25; i++) {
    g.add(box(-1.8 + i * 0.15, 0.02, 0, 0.14, 1.76 + rng() * 0.04, 0.02, m.town.wood));
  }
  return g;
}

/** A clipped hedge, 3 m long, in a few lumps of slightly different heights. */
export function hedge(m: PropMaterials, rng: Rng): Group {
  const g = new Group();
  const lumps = 4;
  for (let i = 0; i < lumps; i++) {
    const x = -1.5 + (i + 0.5) * (3 / lumps);
    const height = 1.0 + rng() * 0.2;
    g.add(box(x, 0, (rng() - 0.5) * 0.08, 3 / lumps + 0.12, height, 0.88, m.hedge));
  }
  return g;
}

/** A roadside mailbox on a wooden post, its flag down. */
export function mailboxPost(m: PropMaterials): Group {
  const metal = m.town.metal;
  const g = new Group();
  g.add(box(0, 0, -0.05, 0.1, 1.0, 0.1, m.town.wood));
  g.add(box(0, 1.0, 0, 0.2, 0.2, 0.48, metal));
  g.add(lying('z', 0, 1.2, 0, 0.1, 0.48, metal));
  g.add(box(0.115, 1.05, -0.15, 0.02, 0.06, 0.2, m.town.paintedRed));
  return g;
}

/** A driveway basketball hoop: a pole, an arm, the backboard, a rim and a wire net. */
export function basketballHoop(m: PropMaterials): Group {
  const white = m.town.whitePaint;
  const g = new Group();
  g.add(box(0, 0, -0.6, 0.12, 3.4, 0.12, m.town.darkMetal));
  g.add(bar([0, 3.25, -0.6], [0, 3.3, -0.07], 0.08, m.town.darkMetal));
  g.add(box(0, 2.9, -0.05, 1.8, 1.05, 0.04, [white, white, white, white, m.backboard, white]));
  g.add(...ring(0, 3.05, 0.26, 0.23, 0.02, m.town.paintedRed));
  g.add(netCone(m.wireMesh));
  return g;
}

/** An open wire net hanging from the rim, narrower at the bottom. */
function netCone(material: Material): Mesh {
  const net = new Mesh(new CylinderGeometry(0.23, 0.15, 0.4, 8, 1, true), material);
  net.position.set(0, 2.85, 0.26);
  return net;
}
