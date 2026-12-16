// Neon Coast: builds everything in order, wires up the UI, and runs the live loop.
import './core/linear.js';
import * as THREE from 'three';
import { P } from './core/params.js';
import { makeTextures } from './textures/generate.js';
import { bindTextures } from './materials/factory.js';
import { makeMaterials } from './materials/library.js';
import { buildHalos } from './lights/halos.js';
import { bindWorld } from './world/refs.js';
import { buildWorld, buildAnimated } from './world/index.js';
import { initRenderer, setTexFilter } from './render/renderer.js';
import { initShadows } from './render/shadows.js';
import { makePost } from './render/post.js';
import { renderAt } from './render/frame.js';
import { frameStart, frameEnd } from './render/perf.js';
import { initPerf } from './ui/perf.js';
import { watchFrame } from './ui/suggest.js';
import { canvas, initView, setRes } from './ui/view.js';
import { initControls, syncAll } from './ui/controls.js';
import { SHOTS, setShot, initShots } from './ui/shots.js';
import { initShare } from './ui/share.js';
import { initFocus } from './ui/focus.js';
import { initCameraInput, move } from './ui/camera-input.js';
import { transport, updateTime, initTransport } from './ui/transport.js';
import { initSave } from './export/save.js';
import { initStill } from './export/still.js';
import { job, initLoopExport } from './export/loop.js';
import { installHooks } from './hooks.js';

// The order here matters: three.js sorts opaque draws by material id, which follows creation order.
const texStart=performance.now(); const TX=makeTextures(); window.__texMs=Math.round(performance.now()-texStart); bindTextures(TX);   // textures, made in code
initRenderer(canvas); initShadows();
const materials=makeMaterials(TX);
const scene=new THREE.Scene(), root=new THREE.Group(); scene.add(root);
bindWorld(TX,materials,scene,root); buildWorld(); buildHalos(); buildAnimated();
makePost();

initView(); initControls(); initShots(); initShare(); initCameraInput(); initTransport(); initSave(); initStill(); initLoopExport(); initPerf(); initFocus();

/* ---------------- main loop ---------------- */
let last=performance.now();
/** @param {number} now */
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(0.1,(now-last)/1000); last=now;
  if(job.running)return;
  watchFrame(now);
  move(dt);
  if(transport.playing){transport.t=(transport.t+dt)%P.loop;updateTime()}
  const t01=transport.t/P.loop, N=Math.round(P.loop*P.fps); frameStart(now); renderAt(t01,Math.floor(t01*N)); frameEnd();
}
setTexFilter(!!P.smoothTex); setShot(SHOTS[0]); setRes(P.res); syncAll(); requestAnimationFrame(frame);
installHooks();
