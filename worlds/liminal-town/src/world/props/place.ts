import { Color, Vector3, type Object3D } from 'three';
import { mulberry32 } from '../../engine/clock';
import type { LightRegistry } from '../../engine/lights';
import type { Params } from '../../state/params';
import type { Models } from '../assets/models';
import { PROPS, type PropId } from './catalog';
import type { PropMaterials } from './materials';
import { glowsOf, type LightColour, type PropLight } from './prop';

/** Where a prop goes in the town. */
export interface PropPlacement {
  x: number;
  z: number;
  /** Its bottom. A wall fixture defaults to its usual mounting height, anything else to 0. */
  y?: number;
  /** Turn about the vertical, in radians. 0 faces south (+z). */
  turn?: number;
  /** Varies the props that vary (books, bins, fences). The same seed gives the same prop. */
  seed?: number;
  /**
   * Dims its lights, and the parts that glow with them, over the loop: a TV's flicker. It must
   * give the same value at 0 and 1 (SPEC §6.2).
   */
  flicker?: (t01: number) => number;
  /**
   * Build the procedural prop even when its model is downloaded: an imported TV's screen
   * can't glow, so a TV that must flicker uses the town's own (step 4.3).
   */
  procedural?: boolean;
}

/** What the areas place props with (SPEC §6.13: `ctx` provides the props). */
export interface Props {
  /** Builds the prop, or copies its imported model, puts it in place and switches on its lights. */
  place: (id: PropId, at: PropPlacement) => Object3D;
}

/** DESIGN §4.2's light colours. The streetlight's comes from the mood. */
const FIXED_COLOURS: Record<Exclude<LightColour, 'lamp'>, Color> = {
  incandescent: new Color('#ffc890'),
  fluorescent: new Color('#d8f0e0'),
  crt: new Color('#8fb0ff'),
};

const UP = new Vector3(0, 1, 0);

export function createProps(m: PropMaterials, models: Models, lights: LightRegistry, params: Params): Props {
  const lampColour = new Color();
  const colourOf = (colour: LightColour) =>
    colour === 'lamp' ? () => lampColour.set(params.lampColor) : () => FIXED_COLOURS[colour];

  return {
    place: (id, { x, z, y, turn = 0, seed = 1, flicker, procedural = false }) => {
      const spec = PROPS[id];
      const model = !procedural && 'model' in spec && models.has(spec.model) ? models.imported(spec.model) : null;
      const prop = model ?? spec.build(m, mulberry32(seed));
      prop.name = id;
      prop.position.set(x, y ?? ('mount' in spec ? spec.mount : 0), z);
      prop.rotation.y = turn;

      const specLights: readonly PropLight[] = 'lights' in spec ? spec.lights : [];
      const placed = specLights.map((light) => {
        const at = new Vector3(...light.at).applyAxisAngle(UP, turn).add(prop.position);
        return lights.add({
          kind: light.kind,
          pos: at,
          range: light.range,
          color: colourOf(light.colour),
          intensity: (t01) => light.strength * params[light.by] * (flicker ? flicker(t01) : 1),
          ...(light.interior ? { interior: true } : {}),
        });
      });
      // Each glowing part goes with a light, in turn, so a canopy's six tubes share three.
      glowsOf(prop).forEach((material, i) => {
        const light = placed[i % placed.length];
        const scale = specLights[i % specLights.length]?.glowScale ?? 1;
        if (light) lights.link(material, light, { scale });
      });
      return prop;
    },
  };
}
