import { ZONES, distanceToRect, type Vec2 } from './layout';

/**
 * Which way the horizon glow is strongest (SPEC §6.6), as a flat direction (x east, y south).
 * Anywhere in town it's the west, where a dusk would be. By the lake it swings north, so the
 * warm band sits behind the mountains, as in reference 2 (DESIGN §1). It turns gradually over
 * the 150 m before the overlook, so flying there never makes the sky jump.
 */
const WEST: Vec2 = [-1, 0];
const NORTH: Vec2 = [0, -1];
const BLEND_METRES = 150;

const LAKESIDE = ZONES.find((zone) => zone.id === 'lakeside')?.bounds;

export function glowDirectionAt(x: number, z: number): Vec2 {
  if (!LAKESIDE) return WEST;
  const near = 1 - Math.min(1, Math.max(0, distanceToRect(x, z, LAKESIDE) / BLEND_METRES));
  // Smoothly eased, so the turn starts and ends gently.
  const k = near * near * (3 - 2 * near);
  return [WEST[0] + (NORTH[0] - WEST[0]) * k, WEST[1] + (NORTH[1] - WEST[1]) * k];
}
