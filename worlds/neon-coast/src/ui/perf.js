// The `?perf` overlay (PLAN step 1.10): time per render pass, draw calls, triangles and JS frame time of the live view.
// Without `?perf` in the URL this does nothing. window.__perf is there for tests/perf.py.

import { enablePerf, perfSummary, resetPerf, timeEvery } from '../render/perf.js';
import { renderer, W, H } from '../render/renderer.js';
import { view } from './view.js';

export function initPerf(){
  if(!new URLSearchParams(location.search).has('perf'))return;
  enablePerf(renderer);
  const box=document.createElement('pre'); box.className='perf'; view.appendChild(box);
  /** @param {string} k @param {string} v */
  const row=(k,v)=>k.padEnd(12)+v.padStart(9);
  setInterval(()=>{
    const s=perfSummary(); if(!s){box.textContent='perf: waiting for frames';return}
    box.textContent=[
      `${W}×${H}`,
      ...(s.timed?[...Object.entries(s.passes).map(([k,v])=>row(k,v.toFixed(2)+' ms')),row('passes',s.total.toFixed(2)+' ms'),row('passes 95th',s.total95.toFixed(2)+' ms')]:['timing passes…']),
      row('JS + waits',s.js.toFixed(2)+' ms'), row('interval',s.interval.toFixed(2)+' ms'), row('frames/s',s.interval?(1000/s.interval).toFixed(0):'–'),
      row('draw calls',String(s.calls)), row('triangles',(s.tris/1000).toFixed(0)+' k'),
    ].join('\n');
  },500);
  window.__perf={summary:perfSummary,reset:resetPerf,every:timeEvery};
}
