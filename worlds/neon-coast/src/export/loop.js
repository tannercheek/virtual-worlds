// The loop export: numbered PNG frames, as stored zips or written straight into a folder.
// Moved from the prototype script (PLAN step 1.8).

import { P } from '../core/params.js';
import { renderAt, resetTAA } from '../render/frame.js';
import { byId } from '../ui/dom.js';
import { toast } from '../ui/toast.js';
import { updateTime } from '../ui/transport.js';
import { outSize, atExportRes, drawOut, toBlob } from './output.js';
import { makeZip, crc32 } from './zip.js';
import { save } from './save.js';
import { writeFile, initFolder } from './folder.js';

/** The running export. The main loop stops rendering while `running` is set. */
export const job={running:false,cancel:false};

const button=(/** @type {string} */ id)=>/** @type {HTMLButtonElement} */(byId(id));

/** @param {FileSystemDirectoryHandle|null} dir write into this folder, or build zips if null */
async function exportLoop(dir){
  const prog=byId('prog'), cancelBtn=byId('cancel'), loopBtn=button('loopx'), stillBtn=button('still'), folderBtn=button('folderx');
  const N=Math.round(P.loop*P.fps),[ow,oh]=outSize(),parts=/** @type {import('./zip.js').ZipEntry[][]} */([[]]),LIMIT=3.5e9;let bytes=0;
  job.running=true;job.cancel=false;loopBtn.disabled=stillBtn.disabled=folderBtn.disabled=true;cancelBtn.hidden=false;
  try{
    await atExportRes(async()=>{
      for(let i=0;i<N;i++){
        if(job.cancel)break;
        renderAt(i/N,i,P.exportAA); drawOut();
        const blob=await toBlob(), name=`frame_${String(i).padStart(5,'0')}.png`;
        if(dir)await writeFile(dir,name,blob);
        else{const buf=new Uint8Array(await blob.arrayBuffer());if(bytes+buf.length>LIMIT&&parts[parts.length-1].length){parts.push([]);bytes=0}
          parts[parts.length-1].push({name,blob,crc:crc32(buf),size:buf.length});bytes+=buf.length+120}
        prog.style.transform=`scaleX(${(i+1)/N})`; byId('time').textContent=`Frame ${i+1} / ${N}`;
        await new Promise(r=>setTimeout(r,0));
      }
    });
  }catch(e){toast('Export stopped: '+((e&&/** @type {Error} */(e).message)||e));job.cancel=true}
  finally{job.running=false;resetTAA();loopBtn.disabled=stillBtn.disabled=folderBtn.disabled=false;cancelBtn.hidden=true;prog.style.transform='scaleX(0)';updateTime()}
  if(job.cancel){toast('Export cancelled');return}
  const info=new TextEncoder().encode(`Neon Coast loop\nFrames: ${N}\nFrame rate: ${P.fps} fps\nLength: ${P.loop} s\nSize: ${ow} x ${oh}\n${parts.length>1?`Parts: ${parts.length} zips; unzip them into one folder.\n`:''}\nImport the PNGs as an image sequence at ${P.fps} fps.\nThe sequence loops seamlessly: frame_00000 follows the last frame.\n\nSettings:\n${JSON.stringify(P)}\n`);
  if(dir){await writeFile(dir,'loop_info.txt',info);toast(`Saved ${N} frames to the folder`);return}
  parts[parts.length-1].push({name:'loop_info.txt',blob:new Blob([info]),crc:crc32(info),size:info.length});
  const base=`coast_loop_${P.loop}s_${P.fps}fps_${ow}x${oh}`;
  for(let k=0;k<parts.length;k++)await save(parts.length>1?`${base}_part${k+1}of${parts.length}.zip`:`${base}.zip`,makeZip(parts[k]),false);
}

export function initLoopExport(){
  byId('cancel').onclick=()=>job.cancel=true;
  byId('loopx').onclick=()=>exportLoop(null);
  initFolder(exportLoop);
}
