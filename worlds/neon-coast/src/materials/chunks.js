// Shared GLSL. The .glsl files are the prototype's shader strings, moved verbatim.
import { NO, NI } from '../core/uniforms.js';
import light from './glsl/light.glsl?raw';
import sky from './glsl/sky.glsl?raw';
import worldVert from './glsl/world.vert.glsl?raw';
import worldFrag from './glsl/world.frag.glsl?raw';

/**
 * Lighting, fog, haze, GGX and noise helpers, plus the uniforms they read. Every world shader
 * starts with this. The light counts come from JS, so the arrays match `G`.
 */
export const LIGHT_GLSL = `\n#define NO ${NO}\n#define NI ${NI}\n` + light;
/** `skyCol(dir)`: gradient, stars, moon, striped sun, mountains and skyline. Needs LIGHT_GLSL first. */
export const SKY_GLSL = '\n' + sky;
/** Vertex shader of every `M()` material. */
export const VS = LIGHT_GLSL + '\n' + worldVert;
/** Fragment shader of every `M()` material. */
export const FS = LIGHT_GLSL + '\n' + worldFrag;
