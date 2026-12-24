import type { Group, Object3D, ShaderMaterial } from 'three';
import type { Rng } from '../../engine/clock';
import type { LightKind } from '../../engine/lights';
import type { PropMaterials } from './materials';
import type { Point } from './shapes';

/**
 * What a prop is (DESIGN §8, §14). Every prop is built in its own space: centred on x and z,
 * standing on y = 0, its front facing south (+z). A wall fixture's back is its north side.
 */

/** The prop's real size in metres, east–west, up and north–south. Nothing it builds goes past it. */
export interface PropSize {
  width: number;
  height: number;
  length: number;
}

/** Where a light's colour comes from: the mood's lamp colour, or one of DESIGN §4.2's. */
export type LightColour = 'lamp' | 'incandescent' | 'fluorescent' | 'crt';

/** A light the prop gives off, in the prop's own space (SPEC §6.4). */
export interface PropLight {
  at: Point;
  kind: LightKind;
  /** Metres (DESIGN §5's default ranges). */
  range: number;
  colour: LightColour;
  /** Its strength at full setting. */
  strength: number;
  /** The slider that turns it up and down. */
  by: 'lamp' | 'signs' | 'interior';
  /** Lights only room surfaces. */
  interior?: boolean;
  /** How bright its glowing part is, compared with the light. */
  glowScale?: number;
}

/**
 * How a prop stands: on the ground or a floor, on a table top, or fixed to a wall at
 * `mount` metres up, its back against the wall.
 */
export type Rest = 'ground' | 'table' | 'wall';

export interface PropSpec {
  name: string;
  family: PropFamily;
  size: PropSize;
  /** Outdoor props get wet and snowy. Interior ones take room lights and thinner fog. */
  placement: 'outdoor' | 'interior';
  /** The procedural prop. Only `rng` may vary it, so a seed always gives the same one. */
  build: (m: PropMaterials, rng: Rng) => Group;
  /** The manifest model used in its place when its pack is downloaded (SPEC §6.14). */
  model?: string;
  lights?: readonly PropLight[];
  rest?: Rest;
  /** For a wall fixture: how high its bottom usually sits. */
  mount?: number;
}

export type PropFamily = 'street' | 'signs' | 'walls' | 'yard' | 'park' | 'gas' | 'room' | 'nature' | 'cars' | 'landmark';

const GLOWS = new WeakMap<Object3D, ShaderMaterial[]>();

/**
 * Marks a prop's glowing parts. The first glows with the prop's first light, and so on round
 * its lights, so a canopy's tubes can share three lights.
 */
export function glowing<T extends Object3D>(prop: T, ...materials: ShaderMaterial[]): T {
  GLOWS.set(prop, [...(GLOWS.get(prop) ?? []), ...materials]);
  return prop;
}

export function glowsOf(prop: Object3D): readonly ShaderMaterial[] {
  return GLOWS.get(prop) ?? [];
}
