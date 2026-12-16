// Settings: the base values every mood starts from, the seven moods, the render-style presets, and P,
// the live settings object that everything reads (and the UI, the hooks and copy/paste write).

/** The base every mood starts from. */
const MB = {rain:0,wet:0,heat:0,dust:0,wind:0.35,drops:0.6,moon:0,moonElev:24,stars:0.2,vhsScan:0,vhsChroma:0,vhsWobble:0,vhsNoise:0,
  search:0.5,reflect:0.8,bloom:0.85,bloomThr:0.62,sat:1,contrast:1.05,bright:0,sunStripes:7,sunSize:9,sunElev:4,sunGlow:0.6,
  sunTop:'#ffd166',sunBottom:'#ff2e97',skyline:0.5,mountains:0.6,lampA:'#00e5ff',lampB:'#ff6ec7',shafts:0.6};
/** @type {Record<string, Record<string, number | string>>} */
export const MOODS = {
  sunset:{...MB,label:'Sunset Grid',fog:0.0032,haze:0.22,hazeHeight:14,fogColor:'#ff7a59',skyMid:'#c2306e',skyTop:'#2b1055',
    ambientColor:'#7a5590',ambient:0.8,keyColor:'#ff9a5c',key:0.9,sunElev:6,sunGlow:0.6,stars:0.15,neon:0.9,lamp:0.8,windows:0.3,interior:0.9,search:0.25,sat:1.05},
  night:{...MB,label:'Magenta Night',shafts:0.6,fog:0.0038,haze:0.25,hazeHeight:10,fogColor:'#7a1d6e',skyMid:'#2b0f57',skyTop:'#14082e',
    ambientColor:'#46337f',ambient:0.7,keyColor:'#8f9cff',key:0.3,sunElev:-20,sunGlow:0,moon:0.9,stars:0.8,neon:1.2,lamp:1.15,windows:0.45,interior:1,search:0.8,bloom:1,bloomThr:0.55},
  rain:{...MB,label:'Neon Rain',shafts:1.0,fog:0.0052,haze:0.35,hazeHeight:16,fogColor:'#5a2f63',skyMid:'#1c3a48',skyTop:'#08161e',
    ambientColor:'#2f5a68',ambient:0.7,keyColor:'#6fd6d0',key:0.15,sunElev:-20,sunGlow:0,stars:0,mountains:0.3,skyline:0.35,neon:1.25,lamp:1.15,windows:0.35,interior:1,
    search:0.65,rain:0.75,wet:0.9,wind:0.45,drops:0.7,reflect:1,bloom:1,bloomThr:0.55,sat:0.95,lampA:'#1fd1c1',lampB:'#ff6ec7'},
  noir:{...MB,label:'Cyber Noir',shafts:1.1,fog:0.0085,haze:0.6,hazeHeight:22,fogColor:'#3c4a5e',skyMid:'#1d2838',skyTop:'#070a12',
    ambientColor:'#4c5a70',ambient:0.62,keyColor:'#8fb0d0',key:0.25,sunElev:-20,sunGlow:0,moon:0.35,moonElev:30,stars:0,mountains:0.3,skyline:0.5,
    neon:1.2,lamp:0.9,windows:0.18,interior:0.85,search:0.8,rain:0.2,wet:0.65,sat:0.55,contrast:1.12,bright:0,bloom:0.9,bloomThr:0.5,lampA:'#00e5ff',lampB:'#ff2e97'},
  dawn:{...MB,label:'Pastel Dawn',shafts:0.8,fog:0.0028,haze:0.75,hazeHeight:4,fogColor:'#f2b49e',skyMid:'#b99ad8',skyTop:'#7d74c0',
    ambientColor:'#b8a4d4',ambient:0.85,keyColor:'#ffd2b0',key:0.7,sunElev:3,sunTop:'#ffe08a',sunBottom:'#ff6ec7',sunSize:8,sunStripes:5,sunGlow:0.45,
    stars:0.05,neon:0.25,lamp:0.15,windows:0.08,interior:0.5,search:0,sat:0.9,contrast:0.98,bright:0,bloom:0.45,bloomThr:0.85},
  heat:{...MB,label:'Heat Haze',shafts:0.55,fog:0.004,haze:0.5,hazeHeight:20,fogColor:'#f0a058',skyMid:'#b85a3a',skyTop:'#4e2438',
    ambientColor:'#a06a4a',ambient:0.78,keyColor:'#ffb070',key:0.95,sunElev:9,sunTop:'#fff0a0',sunBottom:'#ff6a3d',sunSize:8,sunStripes:6,sunGlow:0.65,
    stars:0,neon:0.6,lamp:0.4,windows:0.2,interior:0.7,search:0,heat:0.6,dust:0.5,wind:0.25,sat:1.0,contrast:1.06,bloom:0.6,bloomThr:0.78},
};
MOODS.vhs={...MOODS.night,label:'VHS Midnight',vhsScan:0.5,vhsChroma:0.5,vhsWobble:0.4,vhsNoise:0.35};
// render styles: PS4 (default), PS4 lite for laptops, the PS3-era renderer and the original PS2 look.
// `lite` only changes the live view (quarter-res volumetrics with 12 steps, quarter-res SSR, 2 cascades with the far one
// redrawn every other frame): exports always render the full effects, so PS4 lite exports match PS4 at the same size.
// `contact`: contact shadows and AO proxies (render/contact.js), strength 0–1.5; with it on, most blob shadows fade out.
export const STYLE_PS4={res:1080,pixel:1,smoothTex:1,snap:0,affine:0,bits:8,dither:0,grain:0.015,vignette:0.3,shadowStr:0.8,ao:0.7,fxaa:0,tonemap:1,halos:0.75,exportMode:0,
  pbr:1,cascades:3,ssr:1,volQ:1,taa:1,sharpen:0.25,exportAA:8,motionBlur:0.5,lite:0,contact:1};
export const STYLE_PS4_LITE={...STYLE_PS4,res:900,lite:1};
export const STYLE_PS3={res:720,pixel:1,smoothTex:1,snap:0,affine:0,bits:8,dither:0,grain:0.02,vignette:0.3,shadowStr:0.75,ao:0.6,fxaa:1,tonemap:1,halos:1,exportMode:0,
  pbr:0,cascades:1,ssr:0,volQ:0,taa:0,sharpen:0,exportAA:1,motionBlur:0,lite:0,contact:0};
export const STYLE_PS2={res:360,pixel:1,smoothTex:0,snap:0.25,affine:0,bits:7,dither:0.35,grain:0.03,vignette:0.35,shadowStr:0,ao:0,fxaa:0,tonemap:0,halos:0.3,exportMode:1,
  pbr:0,cascades:1,ssr:0,volQ:0,taa:0,sharpen:0,exportAA:1,motionBlur:0,lite:0,contact:0};
// depth of field: a camera setting, not part of a render style or a mood, so presets and moods leave it alone.
// dofFocus is the in-focus distance in metres along the view axis; dofPull animates it to dofFocus2 and back dofCycles times per loop.
/** The depth-of-field settings, which saved views store with the camera. */
export const DOF_DEFAULTS={dof:0,dofFocus:20,dofAperture:0.5,dofPull:0,dofFocus2:6,dofCycles:1};
/**
 * Every setting, at its load-time value. Loose on purpose: `__city.set`, the UI and copy/paste can
 * write any key, so P is a plain bag of settings.
 * @typedef {Record<string, any>} Params
 */
/** @type {Params} */
export const DEFAULTS = {...STYLE_PS4, exposure:1, ssaa:0,
  bloomRadius:1, reflectLen:0.45, shadows:0.65, sunAz:8, waves:0.6, neonFlicker:0.6, interiorColor:'#ffc89a', synthGrid:0,
  camMove:0, camAmt:1, camCycles:1,
  ...DOF_DEFAULTS,
  fov:55, loop:6, fps:24, out:1080, mood:'sunset', ...MOODS.sunset
};
delete DEFAULTS.label;
/** The live settings: one shared object, mutated in place and never replaced. */
export const P = {...DEFAULTS};
