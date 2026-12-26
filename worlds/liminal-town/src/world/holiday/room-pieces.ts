import { Vector3 } from 'three';
import type { Rng } from '../../engine/clock';
import type { Faces } from './faces';
import { TREE_TIERS, type Card, type Point, type RoomTree } from './scatter';
import { DRESSING, type Cell } from './textures';

/** What only rooms have (step 6.2, DESIGN §18): a small tree in a pot, and a card. */

const SIDES = 8;

/**
 * Three tiers of pine in the same texture as the wreaths, on a stub of trunk in a red pot.
 * Every other corner of a tier hangs lower and further out, so its foot is ragged.
 */
export function roomTree(plain: Faces, { at: [x, y, z], height }: RoomTree, rng: Rng): void {
  const turn = rng() * Math.PI;
  const ring = (i: number, radius: number, up: number): Point => {
    const angle = turn + (i / SIDES) * Math.PI * 2;
    return [x + Math.cos(angle) * radius * height, y + up * height, z + Math.sin(angle) * radius * height];
  };
  const wall = (cell: Cell, [low, high]: readonly [number, number], [wide, narrow]: readonly [number, number]) => {
    for (let i = 0; i < SIDES; i++) plain.quad(ring(i + 1, wide, low), ring(i, wide, low), ring(i, narrow, high), ring(i + 1, narrow, high), cell);
  };
  wall(DRESSING.bow, [0, 0.13], [0.075, 0.1]);
  wall(DRESSING.wire, [0.1, 0.3], [0.022, 0.022]);
  // The soil, just under the pot's rim.
  for (let i = 0; i < SIDES; i += 2) plain.quad(ring(i, 0.095, 0.115), [x, y + 0.115 * height, z], ring(i + 2, 0.095, 0.115), ring(i + 1, 0.095, 0.115), DRESSING.wire);

  TREE_TIERS.forEach(({ foot, tip, reach }, tier) => {
    // Each tier turned from the one below, and the whole tree a touch uneven.
    const spin = tier * 0.5;
    const corners = Array.from({ length: SIDES }, (_, i) => {
      const low = i % 2 === 0;
      return { radius: reach * (low ? 1.04 : 0.86) * (0.95 + rng() * 0.1), up: foot + (low ? -0.02 : 0.025) };
    });
    const rim = (i: number): Point => {
      const { radius, up } = corners[i % SIDES] ?? { radius: reach, up: foot };
      return ring((i % SIDES) + spin, radius, up);
    };
    const top: Point = [x, y + tip * height, z];
    for (let i = 0; i < SIDES; i++) plain.quad(rim(i + 1), rim(i), top, top, DRESSING.needles);
  });
}

const CARD = { width: 0.125, height: 0.175 } as const;
/** How far open it stands, in radians. */
const OPEN = 0.95;

/** Folded down its left side: its picture faces one way, and its back leaf holds it up. */
export function card(plain: Faces, { at, turn }: Card): void {
  const leaf = (angle: number, cell: Cell) => {
    const along = new Vector3(CARD.width, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), angle);
    const [x, y, z] = at;
    const [ex, ez] = [x + along.x, z + along.z];
    plain.quad([x, y, z], [ex, y, ez], [ex, y + CARD.height, ez], [x, y + CARD.height, z], cell);
  };
  leaf(turn, DRESSING.card);
  leaf(turn + OPEN, DRESSING.cardBack);
}
