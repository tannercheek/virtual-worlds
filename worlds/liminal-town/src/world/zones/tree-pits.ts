import { Group, type Material } from 'three';
import { boxBetween, ground } from '../kit';
import { KERB_HEIGHT, type Rect, type Vec2 } from '../layout';

/**
 * Where a street tree comes up through the sidewalk (SPEC §13, D63): a square of bare soil
 * inside a low concrete edge. Without one the trunk came straight out of the paving.
 */

/** Across and front to back, edge included. It leaves a metre of sidewalk to walk past on. */
export const PIT = { width: 1.3, depth: 1.2, edge: 0.09 } as const;
/** Above the paving and every crack, stain and leaf lying on it, so none shows through. */
const SOIL_LIFT = 0.032;
/** Nearly flush: any higher and the pit looks like a tray set down on the sidewalk. */
const EDGE_LIFT = 0.045;

export const pitAround = ([x, z]: Vec2): Rect => ({
  x0: x - PIT.width / 2,
  x1: x + PIT.width / 2,
  z0: z - PIT.depth / 2,
  z1: z + PIT.depth / 2,
});

export function treePit(tree: Vec2, soil: Material, edging: Material): Group {
  const { x0, x1, z0, z1 } = pitAround(tree);
  const [e, y0, y1] = [PIT.edge, KERB_HEIGHT, KERB_HEIGHT + EDGE_LIFT];
  const pit = new Group();
  pit.add(ground(x0 + e, x1 - e, z0 + e, z1 - e, KERB_HEIGHT + SOIL_LIFT, soil, 0.5));
  pit.add(boxBetween(x0, x1, y0, y1, z0, z0 + e, edging), boxBetween(x0, x1, y0, y1, z1 - e, z1, edging));
  pit.add(boxBetween(x0, x0 + e, y0, y1, z0 + e, z1 - e, edging), boxBetween(x1 - e, x1, y0, y1, z0 + e, z1 - e, edging));
  return pit;
}
