import { Group } from 'three';
import { batchStatic } from '../engine/batch';
import { createRebuiltLayer, type RebuiltLayer } from './rebuilt-layer';
import type { ClutterBuilder, ClutterContext } from './zones/zone';

/**
 * Clutter merges over a whole area, not the town's 64 m squares (SPEC §6.13): its pieces are
 * small and light to draw, so skipping the ones out of view saves less than the extra draw
 * calls cost. Each area's clutter is its own group, so this makes one mesh per material per
 * area. (Any finite size would still split downtown, which straddles x = 0 and z = 0.)
 */
export const CLUTTER_CELL = Infinity;

/**
 * The clutter layer (step 2.5, DESIGN §8): every zone's clutter in one group, built for the
 * Clutter slider's setting and built again whenever it moves. At 0 the layer is empty.
 */
export type ClutterLayer = RebuiltLayer<[clutter: number]>;

export function createClutterLayer(
  base: Omit<ClutterContext, 'add'>,
  builders: readonly ClutterBuilder[],
  batch: boolean,
): ClutterLayer {
  return createRebuiltLayer('clutter', base.lights, (group, clutter) => {
    if (clutter <= 0) return;
    // One group for every area, so a decal material is drawn once for the whole town, not
    // once per area (SPEC §8's draw-call target, D46).
    const merged = new Group();
    merged.name = 'clutterAreas';
    for (const build of builders) build({ ...base, add: (...objects) => merged.add(...objects) }, clutter);
    if (batch) batchStatic(merged, CLUTTER_CELL);
    group.add(merged);
  });
}
