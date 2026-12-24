import { Group, type Material } from 'three';
import type { Rng } from '../../engine/clock';
import { boxBetween } from './box';
import { quad } from './quad';
import type { WindowBatch } from './windows';

export interface BuildingKit {
  windows: WindowBatch;
  /** Decides where air-conditioners hang. Shared, so it must be used in a fixed order. */
  rng: Rng;
  materials: { trim: Material; roof: Material; shutter: Material; airConditioner: Material };
}

export interface BuildingOptions {
  /** +1: on the north side of the street, its front facing south (+z). −1: the opposite. */
  side: 1 | -1;
  floors?: number;
  /** A ground-floor shopfront. On by default. */
  store?: boolean;
  /** The shopfront has a roll-down shutter instead of a window. */
  shutter?: boolean;
  /** Some upper windows get an air-conditioner. */
  ac?: boolean;
}

/**
 * A flat-roofed main-street building from x0 to x1, with its front wall at `frontZ`, `depth`
 * deep and `height` tall: a parapet trim, a shopfront, and a row of windows on each floor.
 */
export function building(
  kit: BuildingKit,
  x0: number,
  x1: number,
  frontZ: number,
  depth: number,
  height: number,
  wall: Material,
  options: BuildingOptions,
): Group {
  const { side, floors = 1 } = options;
  const { trim, roof, shutter, airConditioner } = kit.materials;
  const building = new Group();
  const z0 = side > 0 ? frontZ - depth : frontZ;
  const z1 = side > 0 ? frontZ : frontZ + depth;
  const facing = side > 0 ? 'pz' : 'nz';
  const width = x1 - x0;

  building.add(boxBetween(x0, x1, 0, height, z0, z1, [wall, wall, roof, wall, wall, wall]));
  const [trimBack, trimFront] =
    side > 0 ? [frontZ - 0.3, frontZ + 0.05] : [frontZ - 0.05, frontZ + 0.3];
  building.add(boxBetween(x0 - 0.05, x1 + 0.05, height - 0.35, height + 0.25, trimBack, trimFront, trim));

  if (options.store !== false) {
    const storeWidth = width - 2.4;
    if (options.shutter) {
      building.add(
        quad((x0 + x1) / 2, 1.45, frontZ + side * 0.02, storeWidth, 2.4, facing, shutter, {
          meters: true,
          sx: 4,
          sy: 2,
        }),
      );
    } else {
      const panes = Math.max(1, Math.round(storeWidth / 1.6));
      kit.windows.add((x0 + x1) / 2, 1.45, frontZ, storeWidth, 2.2, facing, panes, 1, false);
    }
  }

  const perFloor = Math.max(1, Math.floor((width - 1) / 2.6));
  for (let floor = options.store === false ? 0 : 1; floor < floors; floor++) {
    for (let i = 0; i < perFloor; i++) {
      const cx = x0 + ((i + 0.5) * width) / perFloor;
      const cy = floor * 3.2 + 1.9;
      kit.windows.add(cx, cy, frontZ, 1.1, 1.5, facing);
      // Only buildings with air-conditioners draw from the sequence, as in the prototype.
      if (options.ac && kit.rng() < 0.22) {
        const [back, front] = side > 0 ? [frontZ, frontZ + 0.45] : [frontZ - 0.45, frontZ];
        building.add(boxBetween(cx - 0.35, cx + 0.35, cy - 1.15, cy - 0.7, back, front, airConditioner));
      }
    }
  }
  return building;
}
