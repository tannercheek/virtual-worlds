import { Color, Vector3, type ShaderMaterial } from 'three';
import { cycles, pnoise } from './clock';
import { MAX_IN, MAX_OUT, psxGlobals } from './psx-material';

/**
 * Every light in the town (SPEC §6.4). There are far more than a shader can take, so each
 * frame only the ones nearest the camera are handed to the shaders. Everything here depends
 * on `t01` and the camera's position alone, so a still shot always gets the same lights.
 */

export type LightKind = 'streetlight' | 'neon' | 'sign' | 'signal' | 'tube' | 'porch' | 'bulb';

export interface LightOptions {
  pos: Vector3 | readonly [x: number, y: number, z: number];
  /** Metres. The light fades to nothing here. */
  range: number;
  /** Its colour at full strength. Called every frame, so moods can change it. */
  color: () => Color;
  /** Its strength at this point in the loop. Must give the same value at 0 and 1. */
  intensity: (t01: number) => number;
  kind: LightKind;
  /** Lights only interior surfaces, such as the diner's ceiling tubes. */
  interior?: boolean;
  /**
   * Whether the room it lights can be seen from here. Where it can't, the light isn't in the
   * choice at all, so a room shut inside a building takes no slot from the rooms in view.
   */
  seenFrom?: (eye: Vector3) => boolean;
}

export interface TownLight extends Readonly<Omit<LightOptions, 'pos'>> {
  /** Order of registration. Breaks ties when two lights are equally near. */
  readonly id: number;
  readonly pos: Vector3;
}

/** How near a light's sphere comes to the camera. Negative when the camera is inside it. */
function nearness(light: TownLight, camera: Vector3): number {
  return light.pos.distanceTo(camera) - light.range;
}

/**
 * The `count` lights whose spheres come closest to the camera, nearest first. Equally near
 * lights go by id, so the choice never depends on the order of a sort. Lights in rooms that
 * can't be seen from here are passed over.
 */
export function selectNearest(
  lights: readonly TownLight[],
  camera: Vector3,
  count: number,
): TownLight[] {
  return lights
    .filter((light) => light.seenFrom?.(camera) ?? true)
    .map((light) => ({ light, key: nearness(light, camera) }))
    .sort((a, b) => a.key - b.key || a.light.id - b.light.id)
    .slice(0, count)
    .map(({ light }) => light);
}

/** Sets `out` to a glowing surface's colour at this point in the loop. */
export type GlowSource = (t01: number, out: Color) => void;

interface Glow {
  material: ShaderMaterial;
  source: GlowSource;
}

export interface LinkOptions {
  /** How bright the surface is, compared with the light. */
  scale?: number;
  /** The surface's own colour, when it differs from the light's, as with a signal lens. */
  color?: Color;
}

interface Slots {
  positions: Vector3[];
  colors: Color[];
  ranges: number[];
}

const OUTDOOR: Slots = {
  positions: psxGlobals.uLPos.value,
  colors: psxGlobals.uLCol.value,
  ranges: psxGlobals.uLRange.value,
};
const INDOOR: Slots = {
  positions: psxGlobals.uIPos.value,
  colors: psxGlobals.uICol.value,
  ranges: psxGlobals.uIRange.value,
};

/** The lights and glowing surfaces added for one owner, so they can be taken away together. */
interface Owned {
  lights: Set<TownLight>;
  glows: Set<Glow>;
}

export class LightRegistry {
  private readonly outdoor: TownLight[] = [];
  private readonly indoor: TownLight[] = [];
  private readonly glows: Glow[] = [];
  private nextId = 0;
  /** Set while `own` builds something, so what it adds can be removed with it. */
  private owner: Owned | undefined;
  private readonly owners = new Map<object, Owned>();
  /** How many lights the last `update` handed to the shaders, for the performance HUD. */
  readonly inUse = { outdoor: 0, indoor: 0 };

  add(options: LightOptions): TownLight {
    const { pos, ...rest } = options;
    const light: TownLight = {
      ...rest,
      id: this.nextId++,
      pos: pos instanceof Vector3 ? pos.clone() : new Vector3(...pos),
    };
    (light.interior ? this.indoor : this.outdoor).push(light);
    this.owner?.lights.add(light);
    return light;
  }

  /**
   * Runs `build`, remembering every light and glow it adds as belonging to `owner`, so
   * `removeOwned` can take them all away again: the clutter layer is rebuilt whenever its
   * slider moves (SPEC §6.13).
   */
  own(owner: object, build: () => void): void {
    const owned = this.owners.get(owner) ?? { lights: new Set(), glows: new Set() };
    this.owners.set(owner, owned);
    const outer = this.owner;
    this.owner = owned;
    try {
      build();
    } finally {
      this.owner = outer;
    }
  }

  /** Takes away everything `own` added for `owner`. Returns the materials that stop glowing. */
  removeOwned(owner: object): ShaderMaterial[] {
    const owned = this.owners.get(owner);
    if (!owned) return [];
    this.owners.delete(owner);
    const keep = <T>(list: T[], gone: Set<T>) => {
      const kept = list.filter((item) => !gone.has(item));
      list.splice(0, list.length, ...kept);
    };
    keep(this.outdoor, owned.lights);
    keep(this.indoor, owned.lights);
    keep(this.glows, owned.glows);
    return [...owned.glows].map((glow) => glow.material);
  }

  get lights(): readonly TownLight[] {
    return [...this.outdoor, ...this.indoor].sort((a, b) => a.id - b.id);
  }

  /** A light's colour × strength at this point in the loop, whether or not it's selected. */
  shine(light: TownLight, t01: number, out = new Color()): Color {
    return out.copy(light.color()).multiplyScalar(light.intensity(t01));
  }

  /**
   * Makes a surface glow with its light, so a lamp head and its pool flicker together.
   * It follows the light even when the light is too far away to be handed to the shaders.
   */
  link(material: ShaderMaterial, light: TownLight, options: LinkOptions = {}): void {
    const { scale = 1, color } = options;
    this.glow(material, (t01, out) => {
      if (color) out.copy(color).multiplyScalar(light.intensity(t01));
      else this.shine(light, t01, out);
      out.multiplyScalar(scale);
    });
  }

  /** For a glowing surface that isn't a light, such as the unlit half of a traffic signal. */
  glow(material: ShaderMaterial, source: GlowSource): void {
    if (!(material.uniforms.uEmissive?.value instanceof Color)) {
      throw new Error('Only a PSX material can glow.');
    }
    const glow = { material, source };
    this.glows.push(glow);
    this.owner?.glows.add(glow);
  }

  /** Hands the shaders the nearest lights, and sets every glowing surface. Once a frame. */
  update(t01: number, camera: Vector3): void {
    const outdoor = selectNearest(this.outdoor, camera, MAX_OUT);
    const indoor = selectNearest(this.indoor, camera, MAX_IN);
    this.upload(outdoor, OUTDOOR, t01);
    this.upload(indoor, INDOOR, t01);
    this.inUse.outdoor = outdoor.length;
    this.inUse.indoor = indoor.length;
    for (const { material, source } of this.glows) {
      source(t01, material.uniforms.uEmissive?.value as Color);
    }
  }

  private upload(selected: readonly TownLight[], slots: Slots, t01: number): void {
    slots.colors.forEach((color, i) => {
      const light = selected[i];
      if (light) {
        slots.positions[i]?.copy(light.pos);
        this.shine(light, t01, color);
        slots.ranges[i] = light.range;
      } else {
        // Black adds nothing. A range of 1 keeps the shader from dividing by zero.
        color.setRGB(0, 0, 0);
        slots.ranges[i] = 1;
      }
    });
  }
}

/** Smoothly from 0 at `from` up to 1 at `to`. */
function smoothstep(from: number, to: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
}

/**
 * The prototype's flickers, as multipliers from 0 to 1. Each is built from periodic noise or
 * whole cycles per loop, so it ends exactly where it began. `amount` is the flicker slider:
 * 0 holds the light steady. The default seeds are the prototype's.
 */
export const flicker = {
  /** A streetlight that now and then sags and stutters. */
  lampDropout(t01: number, loopSeconds: number, amount: number, seed = 11): number {
    const sag = smoothstep(0.55, 0.7, pnoise(t01, cycles(loopSeconds, 1.4), seed));
    const stutter = 0.65 + 0.35 * pnoise(t01, cycles(loopSeconds, 28), seed + 1);
    return 1 - amount * sag * stutter;
  },

  /** A neon sign that sometimes nearly goes out. */
  neon(t01: number, loopSeconds: number, seed = 21): number {
    return 1 - 0.85 * smoothstep(0.72, 0.78, pnoise(t01, cycles(loopSeconds, 0.9), seed));
  },

  /** A failing fluorescent tube: it dips, and buzzes while it's dipped. */
  tube(t01: number, loopSeconds: number, amount: number, seed = 31): number {
    const dip = smoothstep(0.6, 0.7, pnoise(t01, cycles(loopSeconds, 2), seed));
    const buzz = 0.5 + 0.5 * pnoise(t01, cycles(loopSeconds, 40), seed + 1);
    return 1 - amount * dip * buzz;
  },

  /** On for the first half of each blink, off for the second: a traffic signal or beacon. */
  blink(t01: number, loopSeconds: number): number {
    return (t01 * cycles(loopSeconds, 0.9)) % 1 < 0.5 ? 1 : 0;
  },

  /**
   * A TV left on: its glow drifts as the picture changes, about one change a second, with a
   * faster shimmer under it. Never dark, never strobing (DESIGN §5).
   */
  tv(t01: number, loopSeconds: number, amount: number, seed = 51): number {
    const scene = smoothstep(0.3, 0.7, pnoise(t01, cycles(loopSeconds, 1.1), seed));
    const shimmer = 0.5 + 0.5 * pnoise(t01, cycles(loopSeconds, 9), seed + 1);
    return 1 - amount * (0.45 * scene + 0.15 * shimmer);
  },

  /**
   * A tired bulb on a holiday string, sinking to a third and coming back over a few seconds
   * (DESIGN §13: slow fades, whole cycles, no blinking). A loop too short for that, under about
   * 5 s, holds it steady rather than hurrying it.
   */
  holidayFade(t01: number, loopSeconds: number, seed = 71): number {
    const low = smoothstep(0.35, 0.65, pnoise(t01, cycles(loopSeconds, 0.3), seed));
    return 1 - 0.67 * low;
  },

  /** A bare bulb that dims now and then. */
  bulb(t01: number, loopSeconds: number, amount: number, seed = 41): number {
    return 1 - 0.7 * amount * smoothstep(0.62, 0.7, pnoise(t01, cycles(loopSeconds, 2.3), seed));
  },
};
