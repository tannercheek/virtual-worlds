import { Group } from 'three';
import type { Rng } from '../../engine/clock';
import { box, boxBetween as between, cyl } from '../kit';
import type { PropMaterials } from './materials';
import { glowing } from './prop';
import { propGlow } from './materials';
import { bar, lid, lying, taper } from './shapes';

/**
 * Street furniture (DESIGN §8's mid props): what stands on a sidewalk or at the kerb. Each is
 * built standing on the ground, centred, its front to the south (+z).
 */

/** A squat fire hydrant, 0.85 m tall, with a nozzle each side and one to the front. */
export function hydrant(m: PropMaterials): Group {
  const red = m.town.paintedRed;
  const g = new Group();
  g.add(cyl(0, 0, 0, 0.2, 0.08, red, 8));
  g.add(cyl(0, 0.08, 0, 0.16, 0.54, red, 8));
  g.add(cyl(0, 0.62, 0, 0.19, 0.06, red, 8));
  g.add(taper(0, 0.68, 0, 0.14, 0.06, 0.12, red));
  g.add(cyl(0, 0.8, 0, 0.03, 0.05, m.town.darkMetal, 5));
  for (const x of [-0.2, 0.2]) g.add(box(x, 0.36, 0, 0.1, 0.1, 0.1, red));
  g.add(box(0, 0.33, 0.19, 0.13, 0.13, 0.1, red));
  return g;
}

/** A traffic cone in faded orange, with one pale band. */
export function cone(m: PropMaterials): Group {
  const orange = m.coneOrange;
  const g = new Group();
  g.add(box(0, 0, 0, 0.38, 0.03, 0.38, orange));
  g.add(taper(0, 0.03, 0, 0.17, 0.11, 0.32, orange));
  g.add(taper(0, 0.35, 0, 0.11, 0.085, 0.12, m.town.whitePaint));
  g.add(taper(0, 0.47, 0, 0.085, 0.035, 0.25, orange));
  return g;
}

/** A coin parking meter on its post, its dial to the south. */
export function parkingMeter(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 0, 0, 0.08, 1.05, 0.08, m.town.darkMetal));
  g.add(box(0, 1.05, 0, 0.24, 0.36, 0.18, m.town.metal));
  g.add(box(0, 1.41, 0, 0.2, 0.04, 0.14, m.town.metal));
  g.add(box(0, 1.18, 0.095, 0.14, 0.12, 0.01, m.town.carGlass));
  return g;
}

/** A round litter bin with a rim and a low lid. */
export function litterBin(m: PropMaterials): Group {
  const g = new Group();
  g.add(cyl(0, 0, 0, 0.28, 0.85, m.town.darkMetal, 8));
  g.add(cyl(0, 0.85, 0, 0.3, 0.05, m.town.darkMetal, 8));
  g.add(taper(0, 0.9, 0, 0.3, 0.2, 0.08, m.town.darkMetal));
  return g;
}

/** A wheeled bin put out at the kerb, its handle to the north. Green or grey. */
export function wheelieBin(m: PropMaterials, rng: Rng): Group {
  const body = rng() < 0.5 ? m.town.paintedGreen : m.town.darkMetal;
  const g = new Group();
  g.add(box(0, 0.08, 0, 0.58, 0.9, 0.68, body));
  g.add(box(0, 0.98, -0.02, 0.6, 0.06, 0.74, body));
  g.add(box(0, 0.9, -0.37, 0.5, 0.04, 0.04, m.town.darkMetal));
  for (const x of [-0.25, 0.25]) g.add(box(x, 0, -0.28, 0.06, 0.18, 0.18, m.town.tire));
  return g;
}

/** A coin newspaper box on legs, in one of four faded colours. */
export function newspaperBox(m: PropMaterials, rng: Rng): Group {
  const paints = [m.town.paintedBlue, m.town.paintedGreen, m.town.paintedRed, m.town.yellowPaint];
  const paint = paints[Math.floor(rng() * paints.length)] ?? m.town.paintedBlue;
  const g = new Group();
  for (const [x, z] of [[-0.18, -0.16], [0.18, -0.16], [-0.18, 0.16], [0.18, 0.16]] as const) {
    g.add(box(x, 0, z, 0.04, 0.3, 0.04, m.town.darkMetal));
  }
  g.add(box(0, 0.3, 0, 0.42, 0.62, 0.4, paint));
  g.add(box(0, 0.92, 0, 0.44, 0.06, 0.42, paint));
  g.add(box(0, 0.55, 0.205, 0.32, 0.26, 0.01, m.town.carGlass));
  g.add(box(0.12, 0.84, 0.205, 0.1, 0.05, 0.01, m.town.metal));
  return g;
}

/** A blue collection mailbox: a box with a rounded top on four short legs. */
export function mailbox(m: PropMaterials): Group {
  const blue = m.town.paintedBlue;
  const g = new Group();
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]] as const) {
    g.add(box(x, 0, z, 0.05, 0.12, 0.05, m.town.darkMetal));
  }
  g.add(box(0, 0.12, 0, 0.5, 0.85, 0.55, blue));
  g.add(lying('z', 0, 0.97, 0, 0.25, 0.55, blue));
  g.add(box(0, 0.95, 0.276, 0.3, 0.04, 0.01, m.town.doorway));
  return g;
}

/** A slatted park bench with armrests, 1.8 m long. */
export function bench(m: PropMaterials): Group {
  const g = new Group();
  for (const x of [-0.8, 0.8]) {
    g.add(box(x, 0, 0, 0.06, 0.42, 0.5, m.town.darkMetal));
    g.add(box(x, 0.42, -0.22, 0.06, 0.45, 0.06, m.town.darkMetal));
    g.add(box(x, 0.6, 0.02, 0.06, 0.04, 0.42, m.town.darkMetal));
  }
  for (const z of [-0.15, 0, 0.15]) g.add(box(0, 0.42, z, 1.8, 0.04, 0.12, m.town.wood));
  for (const y of [0.58, 0.72]) g.add(box(0, y, -0.26, 1.8, 0.1, 0.03, m.town.wood));
  return g;
}

/**
 * A bus shelter: a frame with no glass, a roof, a bench, a timetable board with squiggles
 * (DESIGN §14) and a BUS STOP plate on the front corner post.
 */
export function busShelter(m: PropMaterials): Group {
  const metal = m.town.metal;
  const g = new Group();
  for (const [x, z] of [[-1.75, -0.75], [1.75, -0.75], [-1.75, 0.75], [1.75, 0.75]] as const) {
    g.add(box(x, 0, z, 0.08, 2.4, 0.08, metal));
  }
  g.add(box(0, 2.4, 0, 3.6, 0.1, 1.6, metal));
  // The back and the west side: rails where the glass was.
  for (const y of [0.1, 0.9, 2.2]) {
    g.add(box(0, y, -0.75, 3.5, 0.05, 0.05, metal));
    g.add(box(-1.75, y, 0, 0.05, 0.05, 1.5, metal));
  }
  g.add(box(1.0, 0.95, -0.74, 0.9, 1.2, 0.03, [metal, metal, metal, metal, m.timetable, metal]));
  g.add(box(-0.5, 0.45, -0.5, 1.8, 0.05, 0.35, m.town.wood));
  for (const x of [-1.25, 0.25]) g.add(box(x, 0, -0.5, 0.05, 0.45, 0.3, m.town.darkMetal));
  g.add(box(-1.45, 2.5, 0.75, 0.6, 0.15, 0.02, [metal, metal, metal, metal, m.busStop, metal]));
  return g;
}

/**
 * A phone booth: a frame on a step, solid panels to waist height, a PHONE sign over the
 * open front that glows with the tube inside, and the phone on the back wall.
 */
export function phoneBooth(m: PropMaterials): Group {
  const metal = m.town.metal;
  const sign = propGlow.backlit(m.signWords.phone);
  const g = new Group();
  g.add(box(0, 0, 0, 1.0, 0.08, 1.0, m.town.trim));
  for (const [x, z] of [[-0.46, -0.46], [0.46, -0.46], [-0.46, 0.46], [0.46, 0.46]] as const) {
    g.add(box(x, 0.08, z, 0.08, 2.2, 0.08, metal));
  }
  g.add(box(0, 2.28, 0, 1.0, 0.12, 1.0, metal));
  g.add(box(0, 2.07, 0.47, 0.84, 0.18, 0.04, [metal, metal, metal, metal, sign, metal]));
  g.add(box(0, 0.08, -0.46, 0.84, 0.95, 0.03, metal));
  for (const x of [-0.46, 0.46]) g.add(box(x, 0.08, 0, 0.03, 0.95, 0.84, metal));
  g.add(box(0, 1.05, -0.4, 0.3, 0.45, 0.1, m.town.darkMetal));
  g.add(box(-0.1, 1.15, -0.33, 0.06, 0.24, 0.05, m.town.doorway));
  return glowing(g, sign);
}

/** A payphone on a post, under a three-sided hood, its handset off the hook and hanging by its cord (DESIGN §14). */
export function payphone(m: PropMaterials): Group {
  const metal = m.town.metal;
  const g = new Group();
  g.add(box(0, 0, -0.12, 0.1, 1.85, 0.1, m.town.darkMetal));
  g.add(box(0, 1.85, 0, 0.5, 0.04, 0.38, metal));
  for (const x of [-0.23, 0.23]) g.add(box(x, 1.2, 0, 0.04, 0.65, 0.38, metal));
  g.add(box(0, 1.2, -0.17, 0.42, 0.65, 0.03, metal));
  g.add(box(0, 1.25, -0.06, 0.3, 0.48, 0.16, m.town.darkMetal));
  g.add(box(0.05, 1.42, 0.025, 0.1, 0.12, 0.01, m.town.metal));
  // The empty hook, and the handset swinging below the box on its cord.
  g.add(box(-0.1, 1.5, 0.025, 0.05, 0.03, 0.03, m.town.darkMetal));
  g.add(bar([-0.1, 1.08, 0.05], [-0.07, 0.78, 0.12], 0.015, m.town.doorway));
  const handset = box(0, -0.24, 0, 0.06, 0.24, 0.05, m.town.doorway);
  handset.position.set(-0.07, 0.78, 0.12);
  handset.rotation.z = 0.12;
  g.add(handset);
  return g;
}

/** A road barrier: two A-frame legs and two striped boards. */
export function barrier(m: PropMaterials): Group {
  const white = m.town.whitePaint;
  const g = new Group();
  for (const x of [-0.55, 0.55]) {
    g.add(bar([x, 0.02, -0.26], [x, 1.0, 0], 0.05, m.town.whitePaint));
    g.add(bar([x, 0.02, 0.26], [x, 1.0, 0], 0.05, m.town.whitePaint));
  }
  for (const y of [0.45, 0.78]) g.add(box(0, y, 0, 1.24, 0.2, 0.03, [white, white, white, white, m.stripes, m.stripes]));
  return g;
}

/** A dumpster with forklift sleeves and casters. One of its two lids may be propped open. */
export function dumpster(m: PropMaterials, rng: Rng): Group {
  const g = new Group();
  g.add(box(0, 0.12, 0, 1.9, 1.1, 1.1, m.town.paintedGreen));
  for (const x of [-0.96, 0.96]) g.add(box(x, 0.6, 0, 0.06, 0.18, 0.9, m.town.paintedGreen));
  for (const [x, z] of [[-0.8, -0.42], [0.8, -0.42], [-0.8, 0.42], [0.8, 0.42]] as const) {
    g.add(box(x, 0, z, 0.12, 0.12, 0.12, m.town.tire));
  }
  const ajar = rng() < 0.5;
  for (const side of [-1, 1]) {
    // Each lid hinges along the back edge.
    const hinge = new Group();
    hinge.position.set(side * 0.475, 1.22, -0.575);
    hinge.add(box(0, 0, 0.575, 0.93, 0.06, 1.15, m.town.darkMetal));
    if (ajar && side > 0) hinge.rotation.x = -0.35;
    g.add(hinge);
  }
  return g;
}

/** A green utility cabinet on a concrete pad, with a door seam, a handle and a vent. */
export function utilityBox(m: PropMaterials): Group {
  const green = m.town.paintedGreen;
  const g = new Group();
  g.add(box(0, 0, 0, 0.95, 0.1, 0.6, m.town.concrete));
  g.add(box(0, 0.1, 0, 0.8, 1.2, 0.45, green));
  g.add(box(0, 1.3, 0, 0.86, 0.04, 0.5, green));
  g.add(box(0, 0.2, 0.226, 0.01, 1.0, 0.01, m.town.darkMetal));
  g.add(box(0.08, 0.7, 0.23, 0.03, 0.12, 0.02, m.town.metal));
  g.add(box(0, 1.0, 0.226, 0.5, 0.1, 0.01, m.grille));
  return g;
}

/** A round manhole cover, flush with the road (it stands 2.5 cm proud, so it never flickers). */
export function manhole(m: PropMaterials): Group {
  const g = new Group();
  g.add(lid(0, 0, 0, 0.36, 0.025, m.manhole, m.town.darkMetal));
  return g;
}

/** A storm-drain grate at the kerb, flat on the road. */
export function stormDrain(m: PropMaterials): Group {
  const g = new Group();
  const frame = m.town.darkMetal;
  g.add(box(0, 0, 0, 0.9, 0.025, 0.4, [frame, frame, m.grate, frame, frame, frame]));
  return g;
}

/** A shopping cart: a wire basket on a frame with four casters and a handle at the back. */
export function shoppingCart(m: PropMaterials): Group {
  const metal = m.town.metal;
  const g = new Group();
  // The basket's sides, front, back and floor are wire. Its top is open, with a metal rim.
  for (const x of [-0.275, 0.275]) g.add(box(x, 0.5, 0.05, 0.01, 0.45, 0.8, m.wireMesh));
  for (const z of [-0.35, 0.45]) g.add(box(0, 0.5, z, 0.55, 0.45, 0.01, m.wireMesh));
  g.add(box(0, 0.5, 0.05, 0.55, 0.01, 0.8, m.wireMesh));
  for (const x of [-0.28, 0.27]) g.add(between(x, x + 0.01, 0.94, 0.96, -0.35, 0.45, metal));
  for (const z of [-0.36, 0.44]) g.add(between(-0.28, 0.28, 0.94, 0.96, z, z + 0.01, metal));
  g.add(box(0, 0.18, 0.05, 0.5, 0.02, 0.7, m.wireMesh));
  for (const x of [-0.25, 0.25]) {
    for (const z of [-0.33, 0.4]) g.add(bar([x, 0.08, z], [x, 0.52, z], 0.025, metal));
    g.add(bar([x, 0.95, -0.35], [x, 1.0, -0.42], 0.025, metal));
  }
  g.add(box(0, 0.98, -0.42, 0.6, 0.04, 0.04, m.town.paintedRed));
  for (const [x, z] of [[-0.22, -0.33], [0.22, -0.33], [-0.22, 0.4], [0.22, 0.4]] as const) {
    g.add(box(x, 0, z, 0.04, 0.08, 0.08, m.town.tire));
  }
  return g;
}
