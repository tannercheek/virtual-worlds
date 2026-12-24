import {
  Color,
  DataTexture,
  FrontSide,
  ShaderMaterial,
  Vector2,
  Vector3,
  type ColorRepresentation,
  type Side,
  type Texture,
} from 'three';
import { LOOP_SECONDS, cycles } from './clock';
import common from './shaders/common.glsl?raw';
import horizon from './shaders/horizon.glsl?raw';
import psxFragment from './shaders/psx.frag.glsl?raw';
import psxVertex from './shaders/psx.vert.glsl?raw';

/** How many lights each shader can use. Changing either one recompiles every shader. */
export const MAX_OUT = 16;
export const MAX_IN = 4;

function lightSlots(count: number) {
  return {
    positions: { value: Array.from({ length: count }, () => new Vector3()) },
    // Unused slots are black, so they add nothing.
    colors: { value: Array.from({ length: count }, () => new Color(0, 0, 0)) },
    ranges: { value: new Array<number>(count).fill(1) },
  };
}

const outdoor = lightSlots(MAX_OUT);
const indoor = lightSlots(MAX_IN);

/**
 * Values shared by every PSX material. Materials hold these same objects, so changing a
 * `value` here changes them all. Cloning them would break that link.
 */
export const psxGlobals = {
  /** The render size and place in the loop. The renderer sets both before each frame. */
  uRes: { value: new Vector2(1, 1) },
  uT: { value: 0 },

  uSnap: { value: 1 },
  uAffine: { value: 0.6 },

  uFogColor: { value: new Color() },
  uFogDensity: { value: 0.045 },
  /** How thick fog is indoors, compared with outdoors. */
  uIntFog: { value: 0.22 },
  /** Ground mist: its thickness at the ground, and the height over which it thins out. */
  uMist: { value: 0 },
  uMistHeight: { value: 3 },

  uAmbient: { value: new Color() },
  uSunDir: { value: new Vector3(0.35, 0.8, 0.45).normalize() },
  uSunCol: { value: new Color() },
  uLPos: outdoor.positions,
  uLCol: outdoor.colors,
  uLRange: outdoor.ranges,
  uIPos: indoor.positions,
  uICol: indoor.colors,
  uIRange: indoor.ranges,
  /** How much outdoor light reaches interior surfaces. */
  uLeak: { value: 0.3 },
  /** The share of windows that are lit. */
  uLitFrac: { value: 0.22 },

  uWind: { value: 0 },
  /** How many times the slow and fast parts of the wind repeat per loop. */
  uWindK: {
    value: new Vector2(cycles(LOOP_SECONDS.default, 0.45), cycles(LOOP_SECONDS.default, 1.05)),
  },
  uWet: { value: 0 },
  uSnowCover: { value: 0 },

  /** The far land (horizon.glsl): the sky draws it, and the fog fades into it. */
  uHorizon: { value: new Color('#d9a35a') },
  uGlow: { value: 0 },
  /** The way the glow is strongest, as a flat direction (x east, y south). */
  uGlowDir: { value: new Vector2(-1, 0) },
  uTower: { value: new Vector2() },
  uMast: { value: new Vector2() },
};

export interface PsxMaterialOptions {
  /** Plain white if left out, so only `color` shows. */
  map?: Texture;
  /** Tints the texture. */
  color?: ColorRepresentation;
  /** Light the surface gives off, tinted by the texture. It ignores `color`. */
  emissive?: ColorRepresentation;
  /** Metres covered by one repeat of the texture: one number, or across and up. */
  tile?: number | readonly [across: number, up: number];
  /** Adds interior lights, lets in less outdoor light and thins the fog. */
  interior?: boolean;
  /** How far wind bends it. 1 is normal for leaves. */
  sway?: number;
  /** Darkens and shines in the rain. Snow settles on any outdoor surface, with or without it. */
  wet?: boolean;
  /** Pixels with less alpha than this, from 0 to 1, aren't drawn. */
  alphaTest?: number;
  /** Lights both faces, for thin things. To draw both faces, set `side` too. */
  twoSided?: boolean;
  /** Ignores all lights, but still fades into the fog. */
  unlit?: boolean;
  /** Draws lit windows. The geometry needs an `aWin` attribute: red, green, blue, random. */
  windows?: boolean;
  /**
   * For many trees merged into one mesh: each sways from its own foot, whose height the
   * geometry's `aBase` attribute gives. Otherwise a mesh sways from its own origin.
   */
  swayBase?: boolean;
  /** Multiplies by the geometry's `color` attribute, as some imported models need. */
  vertexColors?: boolean;
  side?: Side;
}

const blank = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
blank.needsUpdate = true;

/** Every visible surface uses this, or one of the special PSX shaders. */
export function psxMaterial(options: PsxMaterialOptions = {}): ShaderMaterial {
  const { tile = 1 } = options;
  const [across, up] = typeof tile === 'number' ? [tile, tile] : tile;
  return new ShaderMaterial({
    uniforms: {
      ...psxGlobals,
      uMap: { value: options.map ?? blank },
      uColor: { value: new Color(options.color ?? '#ffffff') },
      uEmissive: { value: new Color(options.emissive ?? '#000000') },
      uTile: { value: new Vector2(across, up) },
      uInterior: { value: options.interior ? 1 : 0 },
      uSway: { value: options.sway ?? 0 },
      uWetable: { value: options.wet ? 1 : 0 },
      uAlphaTest: { value: options.alphaTest ?? 0 },
      uTwoSided: { value: options.twoSided ? 1 : 0 },
      uUnlit: { value: options.unlit ? 1 : 0 },
    },
    defines: {
      MAX_OUT,
      MAX_IN,
      ...(options.windows ? { WINDOWS: '' } : {}),
      ...(options.swayBase ? { SWAY_BASE: '' } : {}),
    },
    vertexShader: common + psxVertex,
    fragmentShader: horizon + psxFragment,
    // three.js adds `USE_COLOR` and the `color` attribute to both shaders.
    vertexColors: options.vertexColors ?? false,
    side: options.side ?? FrontSide,
  });
}
