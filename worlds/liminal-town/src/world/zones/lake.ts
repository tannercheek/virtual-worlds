import { GROUND_Y, LAKE_SHORE } from '../layout';
import type { ZoneContext } from './zone';

/**
 * The lake north of the overlook, out to z −700 (SPEC §9), inside its shore. Every area now
 * stands built, so the grey pads and name boards that marked empty plots (step 2.2, D24, D47)
 * are gone: the overlook's was the last (step 4.9).
 */

/** Just above the bare ground, as the placeholder pads stood, so the shore meets it cleanly. */
const WATER_Y = GROUND_Y + 0.04;

export function buildLake(ctx: ZoneContext): void {
  // Cut into 256 m squares, not 128: from high up a dozen of them showed at once (D47).
  ctx.add(...ctx.water.surface(LAKE_SHORE, { y: WATER_Y, cell: 2, square: 256 }));
}
