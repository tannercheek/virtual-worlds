// "Export to folder" (File System Access API): picking the folder and writing files into it.
// Moved from the prototype script (PLAN step 1.8).

import { byId } from '../ui/dom.js';
import { toast } from '../ui/toast.js';

/** @param {FileSystemDirectoryHandle} dir @param {string} name @param {Blob|Uint8Array<ArrayBuffer>} data */
export async function writeFile(dir,name,data){const fh=await dir.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(data);await w.close()}

/**
 * Show the folder button where the browser allows it, and hand the picked folder to onPick.
 * @param {(dir:FileSystemDirectoryHandle)=>void} onPick
 */
export function initFolder(onPick){
  const folderBtn=byId('folderx');
  if('showDirectoryPicker' in window&&window.self===window.top)folderBtn.hidden=false;
  folderBtn.onclick=async()=>{let dir;try{dir=await window.showDirectoryPicker({mode:'readwrite'})}catch(e){if(!(e&&/** @type {Error} */(e).name==='AbortError'))toast('Folder export isn’t available here. Use Export loop.');return}onPick(dir)};
}
