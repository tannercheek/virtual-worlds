import { Group, type Material } from 'three';
import { box, cyl } from '../kit';
import type { PropMaterials } from './materials';

/**
 * Procedural room furniture for the motel and apartments (DESIGN §12, §14). Each stands on
 * the floor, centred, with its front facing south (+z). The stand-ins for the imported pieces.
 */

/** A single bed, about 0.95 × 0.55 × 2 m, its head to the north. */
export function bed(m: PropMaterials): Group {
  const bed = new Group();
  bed.add(box(0, 0, 0, 0.95, 0.3, 2.0, m.roomWood));
  bed.add(box(0, 0.3, 0, 0.9, 0.18, 1.95, m.bedding));
  bed.add(box(0, 0.48, 0.25, 0.92, 0.05, 1.4, m.blanket));
  bed.add(box(0, 0.48, -0.75, 0.6, 0.1, 0.35, m.bedding));
  bed.add(box(0, 0, -0.97, 0.95, 0.8, 0.06, m.roomWood));
  return bed;
}

/** A plain desk, 1.2 × 0.75 × 0.6 m, with solid sides. */
export function desk(m: PropMaterials): Group {
  const desk = new Group();
  desk.add(box(0, 0.71, 0, 1.2, 0.04, 0.6, m.roomWood));
  for (const x of [-0.58, 0.58]) desk.add(box(x, 0, 0, 0.04, 0.71, 0.58, m.roomWood));
  desk.add(box(0, 0.35, -0.28, 1.12, 0.36, 0.02, m.roomWood));
  return desk;
}

/** A wooden chair, 0.45 m square and 0.9 m to the top of its back. */
export function chair(m: PropMaterials): Group {
  const chair = new Group();
  chair.add(box(0, 0.42, 0, 0.45, 0.04, 0.45, m.roomWood));
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]] as const) {
    chair.add(box(x, 0, z, 0.04, 0.42, 0.04, m.roomWood));
  }
  chair.add(box(0, 0.46, -0.21, 0.45, 0.44, 0.03, m.roomWood));
  return chair;
}

/** A boxy CRT television, 0.6 m wide, its screen to the south. */
export function crtTv(m: PropMaterials, screen: Material = m.screen): Group {
  const tv = new Group();
  tv.add(box(0, 0, 0, 0.6, 0.5, 0.5, m.darkPlastic));
  tv.add(box(0, 0.08, 0.25, 0.44, 0.34, 0.015, screen));
  return tv;
}

/** A small lamp, 0.5 m tall: base, stem and a shade. */
export function tableLamp(m: PropMaterials, shade: Material = m.lampShade): Group {
  const lamp = new Group();
  lamp.add(cyl(0, 0, 0, 0.1, 0.03, m.roomMetal));
  lamp.add(cyl(0, 0.03, 0, 0.015, 0.27, m.roomMetal));
  lamp.add(cyl(0, 0.3, 0, 0.15, 0.2, shade, 8));
  return lamp;
}

/** A bedside cabinet with one drawer, 0.45 × 0.55 × 0.4 m. */
export function nightstand(m: PropMaterials): Group {
  const stand = new Group();
  stand.add(box(0, 0, 0, 0.45, 0.55, 0.4, m.roomWood));
  stand.add(box(0, 0.38, 0.2, 0.39, 0.12, 0.02, m.roomWood));
  stand.add(box(0, 0.43, 0.215, 0.08, 0.02, 0.02, m.roomMetal));
  return stand;
}
