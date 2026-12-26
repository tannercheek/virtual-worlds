import type { Object3D, Vector3 } from 'three';
import type { LightRegistry } from '../../engine/lights';
import type { Water } from '../../engine/water';
import type { Weather } from '../../engine/weather';
import type { Params } from '../../state/params';
import type { Models } from '../assets/models';
import type { DecalMaterials } from '../decals';
import type { TownMaterials } from '../materials';
import type { Props } from '../props';
import type { TextureSet } from '../textures';

/** What every zone's `build` is given (SPEC §6.13). */
export interface ZoneContext {
  add: (...objects: Object3D[]) => void;
  materials: TownMaterials;
  /** Imported models, or their procedural stand-ins (SPEC §6.14). */
  models: Models;
  /** The props library (step 2.4): street furniture, lamps, room things, each lit if it's a light. */
  props: Props;
  /** What the decals are made of (step 2.5): cracks, stains, puddles, leaves, litter, weeds, posters. */
  decals: DecalMaterials;
  textures: TextureSet;
  lights: LightRegistry;
  /** Register every interior as dry, and every window glass that should gather drops. */
  weather: Pick<Weather, 'addDryVolume' | 'addGlass'>;
  /** Still water (step 3.3): the lake, ponds. Every surface shares one material. */
  water: Pick<Water, 'surface'>;
  /** Read these inside light and glow functions, not while building: they change live. */
  params: Params;
  /**
   * Runs every frame, after the lights are set, for things that follow them. `eye` is the
   * shot's still view, so what depends on it holds through a camera move.
   */
  onFrame: (update: (t01: number, eye: Vector3) => void) => void;
}

/**
 * A zone's clutter layer is rebuilt whenever the Clutter slider moves, so it can't register
 * anything that would pile up: no dry volumes, glass or per-frame updates. Lights and glows
 * are fine: the town takes them away before each rebuild.
 */
export type ClutterContext = Omit<ZoneContext, 'weather' | 'onFrame'>;

/** Builds a zone's clutter for a Clutter setting above 0 (DESIGN §8). */
export type ClutterBuilder = (ctx: ClutterContext, clutter: number) => void;
