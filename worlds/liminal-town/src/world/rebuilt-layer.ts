import { Group, Mesh, type Object3D } from 'three';
import type { LightRegistry } from '../engine/lights';

/**
 * A part of the town that's built again whenever the settings it depends on move: the clutter
 * (step 2.5) and the holiday decorations (step 6.1). The rest of the town never changes.
 */
export interface RebuiltLayer<Settings extends readonly unknown[]> {
  group: Group;
  /** Rebuilds the layer if these aren't what it was built for. Call before the lights update. */
  update: (...settings: Settings) => void;
}

/**
 * `build` fills the empty group for the settings it's given. Every light and glow it adds is
 * taken away before the next build, so nothing piles up.
 */
export function createRebuiltLayer<Settings extends readonly unknown[]>(
  name: string,
  lights: LightRegistry,
  build: (group: Group, ...settings: Settings) => void,
): RebuiltLayer<Settings> {
  const group = new Group();
  group.name = name;
  // Identifies this layer's lights and glows to the registry.
  const owner = {};
  let builtFor: Settings | undefined;

  return {
    group,
    update: (...settings) => {
      if (builtFor && settings.every((value, i) => value === builtFor?.[i])) return;
      for (const material of lights.removeOwned(owner)) material.dispose();
      group.traverse((object: Object3D) => {
        if (object instanceof Mesh) object.geometry.dispose();
      });
      group.clear();
      builtFor = settings;
      lights.own(owner, () => build(group, ...settings));
    },
  };
}
