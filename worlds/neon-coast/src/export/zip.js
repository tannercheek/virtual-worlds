// A minimal stored (uncompressed) zip writer.
// Moved verbatim from the prototype script (PLAN step 1.8).

/** @typedef {{name:string, blob:Blob, crc:number, size:number}} ZipEntry */

const CRC=(()=>{const tb=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;tb[n]=c>>>0}return tb})();
/** @param {Uint8Array} u */
export function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
/** Stored zip built from Blobs (the browser keeps frame data, not the JS heap). @param {ZipEntry[]} files */
export function makeZip(files){
  const enc=new TextEncoder(),parts=/** @type {BlobPart[]} */([]),cd=/** @type {(ArrayBuffer|Uint8Array<ArrayBuffer>)[]} */([]);let off=0;
  for(const f of files){
    const nm=enc.encode(f.name),n=f.size,h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(12,0x21,true);h.setUint32(14,f.crc,true);h.setUint32(18,n,true);h.setUint32(22,n,true);h.setUint16(26,nm.length,true);
    parts.push(h.buffer,nm,f.blob);
    const c=new DataView(new ArrayBuffer(46));
    c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(14,0x21,true);c.setUint32(16,f.crc,true);c.setUint32(20,n,true);c.setUint32(24,n,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cd.push(c.buffer,nm);off+=30+nm.length+n;
  }
  const cdSize=cd.reduce((s,p)=>s+p.byteLength,0),e=new DataView(new ArrayBuffer(22));
  e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,e.buffer],{type:'application/zip'});
}
