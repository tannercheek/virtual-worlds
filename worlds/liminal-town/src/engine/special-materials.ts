import { Color, DoubleSide, ShaderMaterial, type ColorRepresentation, type Texture } from 'three';
import { MAX_IN, MAX_OUT, psxGlobals } from './psx-material';
import common from './shaders/common.glsl?raw';
import horizon from './shaders/horizon.glsl?raw';
import glassFragment from './shaders/glass.frag.glsl?raw';
import glassVertex from './shaders/glass.vert.glsl?raw';
import wireFragment from './shaders/wire.frag.glsl?raw';
import wireVertex from './shaders/wire.vert.glsl?raw';

/** The PSX special shaders: surfaces the PSX material can't draw. */

/** Overhead wires: thin lines that swing in the wind and fade into the fog. */
export function wireMaterial(color: ColorRepresentation): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...psxGlobals, uColor: { value: new Color(color) } },
    defines: { MAX_OUT, MAX_IN },
    vertexShader: common + wireVertex,
    fragmentShader: horizon + wireFragment,
  });
}

export interface GlassMaterial extends ShaderMaterial {
  uniforms: ShaderMaterial['uniforms'] & {
    uAmt: { value: number };
    uGlassLight: { value: Color };
  };
}

/**
 * Window glass you can see through, which carries raindrops lit by the room behind. Drawn
 * after everything solid, without hiding what's behind it.
 */
export function glassMaterial(drops: Texture): GlassMaterial {
  return new ShaderMaterial({
    uniforms: {
      ...psxGlobals,
      uDrops: { value: drops },
      uAmt: { value: 0 },
      uGlassLight: { value: new Color() },
      uK: { value: 1 },
    },
    defines: { MAX_OUT, MAX_IN },
    vertexShader: common + glassVertex,
    fragmentShader: glassFragment,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  }) as GlassMaterial;
}
