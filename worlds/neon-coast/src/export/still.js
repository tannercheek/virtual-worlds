// "Save still": one PNG of the current view at the output size.
// Moved verbatim from the prototype script (PLAN step 1.8).

import { P } from '../core/params.js';
import { renderAt, resetTAA } from '../render/frame.js';
import { byId } from '../ui/dom.js';
import { transport } from '../ui/transport.js';
import { oc, atExportRes, drawOut, toBlob } from './output.js';
import { save } from './save.js';

const stamp=()=>new Date().toISOString().slice(0,19).replace(/[:T]/g,'-');
export function initStill(){
  byId('still').onclick=async()=>{
    await atExportRes(async()=>{const N=Math.round(P.loop*P.fps),t=transport.t;renderAt(t/P.loop,Math.floor(t/P.loop*N),P.exportAA);drawOut()});resetTAA();
    const b=await toBlob(); save(`coast_${stamp()}_${oc.width}x${oc.height}.png`,b,true);
  };
}
