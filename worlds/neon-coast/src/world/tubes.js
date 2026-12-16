// Neon tube materials shared by the hotels, arcade, bar and downtown. Made by makeTubes() at the point in the build where the prototype made them (material ids set the opaque draw order).
// Moved verbatim from the prototype script (PLAN step 1.6).

import { hum, tubeMat } from '../materials/signs.js';
import { K } from '../lights/registry.js';

export const WARM=K('#ffc890');
/** @type {import('three').ShaderMaterial} */ export let TCYAN;
/** @type {import('three').ShaderMaterial} */ export let TPINK;
/** @type {import('three').ShaderMaterial} */ export let TVIO;
/** @type {import('three').ShaderMaterial} */ export let TTEAL;
/** @type {import('three').ShaderMaterial} */ export let TORANGE;
/** @type {import('three').ShaderMaterial} */ export let TMAG;
export function makeTubes(){
  TCYAN=tubeMat('#00e5ff',hum(101));
  TPINK=tubeMat('#ff2e97',hum(102));
  TVIO=tubeMat('#c86bff',hum(103));
  TTEAL=tubeMat('#1fd1c1',hum(104));
  TORANGE=tubeMat('#ff8a3d',hum(105));
  TMAG=tubeMat('#ff6ec7',hum(106));
}
