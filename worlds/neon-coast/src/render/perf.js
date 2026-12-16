// GPU and JS timing for the `?perf` overlay (PLAN step 1.10). Off by default: gpu() then just runs the pass.
// Only frames of the live loop are timed; exports and the test hooks draw outside frameStart() / frameEnd().
//
// Pass times are wall-clock: about once a second, one frame has the CPU wait for the GPU after each pass (a 1-pixel
// read-back). Those waits drain the GPU queue, so the SETTLE frames after it don't count towards JS time or interval.
// That is not EXT_disjoint_timer_query_webgl2 on purpose: on Apple GPUs (ANGLE Metal) each query reported far more
// than its own pass, about a whole frame, so the passes summed to many times the real frame time.

const SETTLE=10, FRAMES=120, TIMED=15;
let on=false, inFrame=false, timing=false, every=60, since=0, lastStart=0, start=0, interval=0, wait=0, mark=0;
/** @type {import('three').WebGLRenderer} */ let renderer;
/** @type {WebGL2RenderingContext} */ let gl;
const px=new Uint8Array(4), pxF=new Float32Array(4);
/** @type {{ js: number, interval: number, calls: number, tris: number }[]} ordinary frames */ let frames=[];
/** @type {Record<string, number>[]} pass times of the timed frames */ let timed=[];
/** @type {Record<string, number>} */ let passes={};

/** Turn timing on. @param {import('three').WebGLRenderer} r */
export function enablePerf(r){on=true; renderer=r; gl=/** @type {WebGL2RenderingContext} */(r.getContext())}

/**
 * Block until the GPU has finished the current render target (null = the canvas). Reading that target matters:
 * a read-back only waits for the work its own pixels depend on.
 */
function finish(){
  const prev=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING), fb=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,fb);
  if(!fb||gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE)===gl.UNSIGNED_BYTE)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  else gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,pxF);   // the half-float targets
  gl.bindFramebuffer(gl.READ_FRAMEBUFFER,prev);
}

/** Run one render pass, timing it if this is a timed frame. @param {string} name @param {() => void} fn */
export function gpu(name,fn){
  fn();
  if(!timing)return;
  finish(); const now=performance.now();
  passes[name]=(passes[name]??0)+Math.max(0,now-mark-wait); mark=now;
}

/** Call before the live loop renders a frame. @param {number} now the requestAnimationFrame time */
export function frameStart(now){
  if(!on)return;
  interval=lastStart?now-lastStart:0; lastStart=now; inFrame=true; timing=every>0&&since>=every-1;
  if(timing){
    finish(); const t=performance.now(); finish(); mark=performance.now(); wait=mark-t;   // wait = the cost of a read-back with nothing to do
    passes={};
  }
  start=performance.now();
}
/** Call after it. */
export function frameEnd(){
  if(!inFrame)return;
  inFrame=false;
  if(timing){timed.push(passes); if(timed.length>TIMED)timed.shift(); timing=false; since=0; return}
  if(++since<=SETTLE&&timed.length)return;
  const r=renderer.info.render;
  frames.push({js:performance.now()-start,interval,calls:r.calls,tris:r.triangles});
  if(frames.length>FRAMES)frames.shift();
}

/** Forget what has been measured (after a cut or a settings change). */
export function resetPerf(){frames=[]; timed=[]; since=0}
/** Time the passes of one frame in every n (0 = never). @param {number} n */
export function timeEvery(n){every=n; resetPerf()}
/** @param {number[]} v @param {number} p 0–1 */
const pct=(v,p)=>{if(!v.length)return 0;const s=[...v].sort((a,b)=>a-b);return s[Math.min(s.length-1,Math.floor(p*s.length))]};
/** @param {number[]} v */
const mean=v=>v.length?v.reduce((a,b)=>a+b,0)/v.length:0;
/** Medians over the last frames, but the mean interval (vsync makes intervals jump in steps). Times in ms; null before the first frame. */
export function perfSummary(){
  if(!timed.length&&!frames.length)return null;
  /** @type {Record<string, number>} */
  const med={};
  for(const name of Object.keys(timed[timed.length-1]??{}))med[name]=pct(timed.map(t=>t[name]??0),0.5);
  const totals=timed.map(t=>Object.values(t).reduce((a,b)=>a+b,0)), js=frames.map(f=>f.js);
  return {frames:frames.length,timed:timed.length,passes:med,total:pct(totals,0.5),total95:pct(totals,0.95),
    js:pct(js,0.5),js95:pct(js,0.95),interval:mean(frames.map(f=>f.interval).filter(v=>v>0&&v<250)),
    calls:pct(frames.map(f=>f.calls),0.5),tris:pct(frames.map(f=>f.tris),0.5)};
}
