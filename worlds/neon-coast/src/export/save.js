// Saving a file: the downloads capability if there is one, else a plain download link.
// Moved verbatim from the prototype script (PLAN step 1.8).

import { byId } from '../ui/dom.js';
import { toast } from '../ui/toast.js';

/** @type {{save:(o:{filename:string, data:Blob})=>Promise<unknown>}|null} */
let DL=null;
export function initSave(){
  (async()=>{try{if(window.claude&&window.claude.use)DL=await window.claude.use('downloads')}catch(e){DL=null}})();
  byId('modalClose').onclick=()=>byId('modal').classList.remove('on');
}
/** @param {string} name @param {Blob} blob */
function anchorSave(name,blob){try{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return true}catch(e){return false}}
/**
 * @param {string} name @param {Blob} blob
 * @param {boolean} isImage show it in a dialog too, if only the plain link is available
 */
export async function save(name,blob,isImage){
  if(DL){for(let tries=0;tries<40;tries++){try{await DL.save({filename:name,data:blob});toast('Saved '+name);return true}catch(e){const c=e&&/** @type {{code?:string}} */(e).code;
    if(c==='rate_limited'){await new Promise(r=>setTimeout(r,1500));continue}if(c==='declined'){toast('Save cancelled');return false}break}}}
  anchorSave(name,blob);
  if(isImage){/** @type {HTMLImageElement} */(byId('modalImg')).src=URL.createObjectURL(blob);byId('modal').classList.add('on')}
  else toast('Download started: '+name);
  return true;
}
