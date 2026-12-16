// What the control rail shows: the groups and, in each, its sliders, selects, colours and buttons.
// Moved verbatim from the prototype script (PLAN step 1.8).

import { MOODS } from '../core/params.js';

/**
 * One control. `k` is the setting it drives; buttons have an `id` instead.
 * @typedef {{k?:string, id?:string, type?:'select'|'color'|'button', label:string,
 *   min?:number, max?:number, step?:number, opts?:(string|number)[][]}} ControlItem
 */
/** @typedef {{name:string, open?:boolean, note?:string, items:ControlItem[]}} ControlGroup */

const moodOpts=Object.entries(MOODS).map(([k,v])=>[k,v.label]);
/** @type {ControlGroup[]} */
export const GROUPS=[
  {name:'Atmosphere',open:true,items:[
    {k:'mood',type:'select',label:'Mood preset',opts:moodOpts},
    {k:'fog',label:'Fog density',min:0,max:0.02,step:0.0002},{k:'haze',label:'Low haze / sea mist',min:0,max:2,step:0.01},{k:'hazeHeight',label:'Haze height (m)',min:1,max:40,step:0.5},
    {k:'fogColor',type:'color',label:'Horizon colour'},{k:'skyMid',type:'color',label:'Sky colour (middle)'},{k:'skyTop',type:'color',label:'Sky colour (overhead)'},
    {k:'ambientColor',type:'color',label:'Ambient colour'},{k:'ambient',label:'Ambient strength',min:0,max:1.5,step:0.01},
    {k:'keyColor',type:'color',label:'Sun / moon light colour'},{k:'key',label:'Sun / moon light strength',min:0,max:1.5,step:0.01},
    {k:'shafts',label:'Light shafts & glow in the air',min:0,max:2,step:0.01}]},
  {name:'Sky & sun',items:[
    {k:'sunElev',label:'Sun height (°)',min:-20,max:40,step:0.5},{k:'sunAz',label:'Sun & moon direction (°)',min:0,max:360,step:1},
    {type:'button',id:'sunToView',label:'Put the sun in this view'},
    {k:'sunSize',label:'Sun size (°)',min:2,max:20,step:0.5},{k:'sunStripes',label:'Sun stripes',min:0,max:12,step:1},
    {k:'sunTop',type:'color',label:'Sun colour (top)'},{k:'sunBottom',type:'color',label:'Sun colour (bottom)'},{k:'sunGlow',label:'Sun glow',min:0,max:1.5,step:0.01},
    {k:'moon',label:'Moon',min:0,max:1.5,step:0.01},{k:'moonElev',label:'Moon height (°)',min:2,max:60,step:0.5},
    {k:'stars',label:'Stars',min:0,max:1.5,step:0.01},{k:'mountains',label:'Mountain silhouette',min:0,max:1.5,step:0.01},{k:'skyline',label:'Distant skyline',min:0,max:1.5,step:0.01},
    {k:'synthGrid',label:'Neon grid on the water',min:0,max:1.5,step:0.01}]},
  {name:'Weather',open:true,items:[
    {k:'rain',label:'Rain',min:0,max:1,step:0.01},{k:'wet',label:'Wet streets',min:0,max:1,step:0.01},{k:'wind',label:'Wind',min:0,max:1,step:0.01},
    {k:'waves',label:'Waves',min:0,max:1.5,step:0.01},{k:'heat',label:'Heat shimmer',min:0,max:1.5,step:0.01},{k:'dust',label:'Dust in the air',min:0,max:1,step:0.01},
    {k:'drops',label:'Drops on window glass',min:0,max:1,step:0.01}]},
  {name:'Lights',items:[
    {k:'neon',label:'Neon signs',min:0,max:2,step:0.01},{k:'neonFlicker',label:'Neon flicker',min:0,max:1,step:0.01},
    {k:'lampA',type:'color',label:'Streetlight colour A'},{k:'lampB',type:'color',label:'Streetlight colour B'},{k:'lamp',label:'Streetlights',min:0,max:2,step:0.01},
    {k:'windows',label:'Lit windows',min:0,max:1,step:0.01},{k:'interiorColor',type:'color',label:'Interior light colour'},{k:'interior',label:'Interiors & lobbies',min:0,max:2,step:0.01},
    {k:'search',label:'Searchlights',min:0,max:1.5,step:0.01}]},
  {name:'Glow & reflections',items:[
    {k:'bloom',label:'Glow',min:0,max:2,step:0.01},{k:'bloomThr',label:'Glow threshold',min:0.2,max:1.5,step:0.01},{k:'bloomRadius',label:'Glow radius',min:0.5,max:3,step:0.05},
    {k:'halos',label:'Light halos',min:0,max:2,step:0.01},
    {k:'reflect',label:'Wet reflections',min:0,max:2,step:0.01},{k:'reflectLen',label:'Reflection length',min:0.1,max:0.8,step:0.01},{k:'shadows',label:'Blob shadows',min:0,max:1,step:0.01}]},
  {name:'Render style',open:true,items:[
    {type:'button',id:'stylePS4',label:'PS4 look'},{type:'button',id:'stylePS4Lite',label:'PS4 lite (laptop)'},{type:'button',id:'stylePS3',label:'PS3 look'},{type:'button',id:'stylePS2',label:'PS2 look'},
    {k:'res',type:'select',label:'Preview resolution',opts:[[360,'640 × 360'],[540,'960 × 540'],[720,'1280 × 720'],[900,'1600 × 900'],[1080,'1920 × 1080']]},
    {k:'lite',type:'select',label:'Live preview effects',opts:[[0,'Full'],[1,'Lighter (exports stay full)']]},
    {k:'smoothTex',type:'select',label:'Texture filtering',opts:[[1,'Smooth (mipmapped)'],[0,'Pixel (nearest)']]},
    {k:'pixel',type:'select',label:'Lighting',opts:[[1,'Per-pixel'],[0,'Per-vertex (Gouraud)']]},
    {k:'pbr',type:'select',label:'Materials',opts:[[1,'Physically based (PS4)'],[0,'Classic (PS3)']]},
    {k:'shadowStr',label:'Sun / moon shadows',min:0,max:1,step:0.01},{k:'cascades',type:'select',label:'Shadow detail',opts:[[3,'3 cascades (sharp near, far reach)'],[1,'Single map']]},
    {k:'ao',label:'Ambient occlusion',min:0,max:1.5,step:0.01},{k:'contact',label:'Contact shadows',min:0,max:1.5,step:0.01},
    {k:'ssr',label:'Screen-space reflections',min:0,max:1.5,step:0.01},{k:'volQ',type:'select',label:'Volumetric light',opts:[[1,'On'],[0,'Off']]},
    {k:'taa',type:'select',label:'Temporal anti-aliasing',opts:[[1,'On (TAA)'],[0,'Off']]},{k:'fxaa',type:'select',label:'FXAA (when TAA is off)',opts:[[1,'On'],[0,'Off']]},
    {k:'sharpen',label:'Sharpen (with TAA)',min:0,max:1,step:0.01},
    {k:'tonemap',type:'select',label:'Highlights',opts:[[2,'Filmic'],[1,'Soft roll-off'],[0,'Hard clip']]},{k:'exposure',label:'Exposure',min:0.5,max:2,step:0.01},
    {k:'snap',label:'Vertex wobble',min:0,max:1,step:0.05},{k:'affine',label:'Texture warp',min:0,max:1,step:0.05},
    {k:'bits',label:'Colour depth (bits)',min:4,max:8,step:1},{k:'dither',label:'Dither',min:0,max:1.5,step:0.05},
    {k:'grain',label:'Grain',min:0,max:0.3,step:0.01},{k:'vignette',label:'Vignette',min:0,max:1.5,step:0.05},
    {k:'sat',label:'Saturation',min:0,max:1.5,step:0.01},{k:'contrast',label:'Contrast',min:0.5,max:1.6,step:0.01},{k:'bright',label:'Brightness',min:-0.3,max:0.3,step:0.01}],
    note:'PS4 look: 1080p, physically based materials, cascaded shadows, contact shadows, screen-space reflections, volumetric light, TAA. PS4 lite: the same look in a 900p preview with lighter live effects (quarter-resolution volumetric light and reflections, 2 shadow cascades); exports still render every effect in full. If it stutters, drop the preview resolution or turn off volumetric light first. PS3 look: the previous renderer. PS2 look: the original 360p pixel style.'},
  {name:'VHS layer',items:[
    {k:'vhsScan',label:'Scanlines',min:0,max:1,step:0.01},{k:'vhsChroma',label:'Colour bleed',min:0,max:1,step:0.01},
    {k:'vhsWobble',label:'Tracking wobble',min:0,max:1,step:0.01},{k:'vhsNoise',label:'Tape noise',min:0,max:1,step:0.01}],
    note:'Off by default. Everything here is loop-safe.'},
  {name:'Camera',items:[{k:'fov',label:'Field of view',min:20,max:100,step:1},
    {k:'camMove',type:'select',label:'Camera move',opts:[[0,'Off (still camera)'],[1,'Handheld drift'],[2,'Dolly in and back'],[3,'Truck side to side'],[4,'Orbit swing'],[5,'Crane up and back']]},
    {k:'camAmt',label:'Move amount',min:0,max:3,step:0.05},{k:'camCycles',label:'Moves per loop',min:1,max:4,step:1},
    {k:'dof',type:'select',label:'Depth of field',opts:[[0,'Off'],[1,'On']]},
    {k:'dofFocus',label:'Focus distance (m)',min:0.5,max:200,step:0.1},{type:'button',id:'dofPick',label:'Focus on click'},
    {k:'dofAperture',label:'Aperture (blur amount)',min:0,max:1,step:0.01},
    {k:'dofPull',type:'select',label:'Focus pull',opts:[[0,'Off'],[1,'To the second distance and back']]},
    {k:'dofFocus2',label:'Pull focus to (m)',min:0.5,max:200,step:0.1},{k:'dofCycles',label:'Pulls per loop',min:1,max:4,step:1}],
    note:'Moves are offsets from the current view and land exactly back on it at the loop point. Depth of field is off by default; built-in shots focus on what they look at, and saved views keep their focus. Focus on click, then click the picture. A focus pull also lands back on the first distance at the loop point.'},
  {name:'Loop & export',open:true,items:[
    {k:'loop',label:'Loop length (s)',min:2,max:20,step:0.5},
    {k:'fps',type:'select',label:'Frame rate',opts:[[24,'24 fps'],[30,'30 fps']]},
    {k:'out',type:'select',label:'Output size',opts:[[0,'Same as preview'],[1080,'1080p'],[2160,'4K (2160p)']]},
    {k:'exportMode',type:'select',label:'Export rendering',opts:[[0,'Render at output size (sharp)'],[1,'Upscale preview pixels (PS2)']]},
    {k:'exportAA',type:'select',label:'Export anti-aliasing',opts:[[1,'1 sample (fastest)'],[4,'4 samples'],[8,'8 samples'],[16,'16 samples']]},
    {k:'motionBlur',label:'Motion blur (exports)',min:0,max:1,step:0.05},
    {k:'ssaa',type:'select',label:'Supersampling',opts:[[0,'Off'],[1,'2× (1080p output)']]}],
    note:'Loops export as numbered PNG frames. Zips are built from stored frames and split into parts under 3.5 GB; Export to folder (shown when the page is opened on its own in Chrome or Edge) writes each frame straight to disk. The last frame flows straight into the first.'}
];
