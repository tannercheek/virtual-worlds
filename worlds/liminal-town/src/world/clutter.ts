import { Group, Mesh, type Object3D } from 'three';
import { batchStatic } from '../engine/batch';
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
 * Clutter slider's setting and built again whenever it moves. The rest of the town never
 * changes. At 0 the layer is empty.
 */
export interface ClutterLayer {
  group: Group;
  /** Rebuilds the layer if `clutter` isn't what it was built for. Call before the lights update. */
  update: (clutter: number) => void;
}

export function createClutterLayer(
  base: Omit<ClutterContext, 'add'>,
  builders: readonly ClutterBuilder[],
  batch: boolean,
): ClutterLayer {
  const group = new Group();
  group.name = 'clutter';
  // Identifies this layer's lights and glows to the registry.
  const owner = {};
  let builtFor: number | undefined;

  const rebuild = (clutter: number) => {
    for (const material of base.lights.removeOwned(owner)) material.dispose();
    group.traverse((object: Object3D) => {
      if (object instanceof Mesh) object.geometry.dispose();
    });
    group.clear();
    builtFor = clutter;
    if (clutter <= 0) return;
    base.lights.own(owner, () => {
      // One group for every area, so a decal material is drawn once for the whole town, not
      // once per area (SPEC §8's draw-call target, D46).
      const merged = new Group();
      merged.name = 'clutterAreas';
      for (const build of builders) build({ ...base, add: (...objects) => merged.add(...objects) }, clutter);
      if (batch) batchStatic(merged, CLUTTER_CELL);
      group.add(merged);
    });
  };

  return {
    group,
    update: (clutter) => {
      if (clutter !== builtFor) rebuild(clutter);
    },
  };
}
