import { Group, type Material } from 'three';
import { box } from '../kit';
import type { PropMaterials } from './materials';

/**
 * Procedural parked cars (DESIGN §11): plain boxes standing on the ground, centred, long side
 * north–south. The stand-ins for the imported cars.
 */

const WHEEL = { width: 0.25, size: 0.6 } as const;

function wheels(car: Group, halfTrack: number, front: number, back: number, tire: Material): void {
  for (const [x, z] of [[-halfTrack, front], [halfTrack, front], [-halfTrack, back], [halfTrack, back]] as const) {
    car.add(box(x, 0, z, WHEEL.width, WHEEL.size, WHEEL.size, tire));
  }
}

/** The prototype's car in the diner lot, exactly. */
export function sedan(m: PropMaterials, paint: Material = m.town.carPaint): Group {
  const car = new Group();
  car.add(box(0, 0.3, 0, 1.8, 0.65, 4.3, paint, { seg: 0.9 }));
  car.add(box(0, 0.95, 0.25, 1.6, 0.52, 2.2, m.town.carGlass));
  wheels(car, 0.85, 1.3, -1.35, m.town.tire);
  return car;
}

/** Taller, with the glass running most of its length. */
export function suv(m: PropMaterials, paint: Material = m.carPaints[4] ?? m.town.carPaint): Group {
  const car = new Group();
  car.add(box(0, 0.35, 0, 1.85, 0.75, 4.5, paint, { seg: 0.9 }));
  car.add(box(0, 1.1, -0.35, 1.7, 0.65, 3.2, m.town.carGlass));
  wheels(car, 0.88, 1.4, -1.45, m.town.tire);
  return car;
}

/** A tall box with a short bonnet at the front. */
export function van(m: PropMaterials, paint: Material = m.carPaints[1] ?? m.town.carPaint): Group {
  const car = new Group();
  car.add(box(0, 0.3, 0, 1.9, 0.7, 4.8, paint, { seg: 0.9 }));
  car.add(box(0, 1.0, -0.5, 1.9, 1.0, 3.8, paint, { seg: 0.9 }));
  car.add(box(0, 1.15, 1.35, 1.75, 0.6, 0.12, m.town.carGlass));
  wheels(car, 0.9, 1.6, -1.6, m.town.tire);
  return car;
}

/** A cab at the front and an open bed behind it. */
export function pickup(m: PropMaterials, paint: Material = m.carPaints[2] ?? m.town.carPaint): Group {
  const car = new Group();
  car.add(box(0, 0.35, 0, 1.9, 0.6, 5.0, paint, { seg: 0.9 }));
  car.add(box(0, 0.95, 0.75, 1.75, 0.8, 1.6, m.town.carGlass));
  // The bed's sides, open at the top.
  for (const x of [-0.9, 0.9]) car.add(box(x, 0.95, -1.35, 0.1, 0.4, 2.2, paint));
  car.add(box(0, 0.95, -2.42, 1.9, 0.4, 0.1, paint));
  wheels(car, 0.9, 1.65, -1.65, m.town.tire);
  return car;
}
