import { Group } from 'three';
import { box, cyl } from '../kit';
import { propGlow, type PropMaterials } from './materials';
import { glowing } from './prop';
import { bar } from './shapes';

/**
 * The gas station's pieces (DESIGN §14). Each stands on the ground, centred, facing south
 * (+z). The canopy's tubes all glow steadily here: which one is dead and which flickers is
 * the gas station's own choice (step 4.2).
 */

/** A pump on its island: blank screen, a holstered nozzle and its hose, a bollard each end. */
export function gasPump(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 0, 0, 2.4, 0.2, 1.0, m.town.concrete));
  for (const x of [-1.05, 1.05]) g.add(cyl(x, 0.2, 0, 0.08, 0.9, m.town.yellowPaint, 6));
  g.add(box(0, 0.2, 0, 0.75, 1.45, 0.45, m.appliance));
  g.add(box(0, 1.65, 0, 0.85, 0.3, 0.5, m.town.paintedRed));
  g.add(box(0, 1.15, 0.226, 0.4, 0.22, 0.01, m.town.carGlass));
  g.add(box(0.12, 0.85, 0.226, 0.2, 0.14, 0.01, m.town.darkMetal));
  g.add(box(0.42, 0.85, 0.05, 0.08, 0.3, 0.14, m.town.darkMetal));
  g.add(box(0.44, 1.0, 0.1, 0.05, 0.14, 0.06, m.town.darkMetal));
  g.add(bar([0.46, 0.98, 0.14], [0.6, 0.35, 0.32], 0.035, m.town.tire));
  g.add(bar([0.6, 0.35, 0.32], [0.4, 1.3, 0.2], 0.035, m.town.tire));
  return g;
}

/** Where the canopy's tubes hang, and the three lights they share (west, middle, east). */
export const CANOPY_TUBES_X = [-3.5, 0, 3.5] as const;
const CANOPY_TUBES_Z = [-1.6, 1.6] as const;

/**
 * The canopy over the pumps: a deep flat roof on four columns, a pale fascia with a red band,
 * and six tubes underneath. Its tubes glow with three lights.
 */
export function gasCanopy(m: PropMaterials): Group {
  const fascia = m.fascia;
  const g = new Group();
  for (const x of [-4.5, 4.5]) for (const z of [-2.5, 2.5]) g.add(box(x, 0, z, 0.4, 4.8, 0.4, m.appliance));
  // Faces in three.js order: +x, −x, top, bottom (the lit ceiling), +z, −z.
  g.add(box(0, 4.8, 0, 12, 0.8, 8, [fascia, fascia, m.town.gravel, m.appliance, fascia, fascia]));
  const tubes = CANOPY_TUBES_Z.flatMap((z) => CANOPY_TUBES_X.map((x) => ({ x, z, glow: propGlow.tube() })));
  for (const { x, z, glow } of tubes) g.add(box(x, 4.72, z, 1.4, 0.08, 0.25, glow));
  return glowing(g, ...tubes.map((tube) => tube.glow));
}

/** An ice chest: an enamelled white box with ICE across its doors. */
export function iceMachine(m: PropMaterials): Group {
  const white = m.appliance;
  const g = new Group();
  g.add(box(0, 0, 0, 1.45, 0.1, 0.75, m.town.darkMetal));
  g.add(box(0, 0.1, 0, 1.5, 1.1, 0.8, white));
  g.add(box(0, 0.4, 0.401, 1.1, 0.5, 0.01, m.iceDoor));
  for (const x of [-0.35, 0.35]) g.add(box(x, 1.02, 0.41, 0.2, 0.04, 0.03, m.town.metal));
  g.add(box(0, 1.2, 0, 1.54, 0.04, 0.84, white));
  return g;
}

/** A drinks machine: rows of cans behind a lit front, a selection panel and the tray below. */
export function vendingMachine(m: PropMaterials): Group {
  const front = propGlow.backlit(m.tex.vendingFront);
  const g = new Group();
  g.add(box(0, 0, 0, 0.9, 1.8, 0.8, m.carPaints[1] ?? m.town.paintedBlue));
  g.add(box(-0.1, 0.5, 0.401, 0.6, 1.15, 0.01, front));
  g.add(box(0.33, 0.9, 0.401, 0.16, 0.5, 0.01, m.town.metal));
  g.add(box(-0.1, 0.12, 0.401, 0.6, 0.2, 0.01, m.town.doorway));
  return glowing(g, front);
}
