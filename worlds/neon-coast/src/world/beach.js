// Beach: Coco Shack kiosk, lifeguard tower, loungers and umbrellas.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { mulberry } from '../core/rng.js';
import { hum, signMat } from '../materials/signs.js';
import { K, LIGHTS, light } from '../lights/registry.js';
import { DYN, MAT, TX } from './refs.js';
import { B, box, cyl, put, quad, xf } from './batch.js';
import { blob } from './blobs.js';
import { proxy } from './proxies.js';
import { awning } from './footprint.js';
import { railing } from './hotels.js';
import { terrH } from './terrain.js';
import { WARM } from './tubes.js';

export function buildBeach(){
  { B(35,42.5,0,0.75,1.5,10.5,[MAT.wood,MAT.wood,MAT.planks,null,MAT.wood,MAT.wood]);
    B(38.4,41.6,0.75,3.6,3.5,8.5,[MAT.wTeal,MAT.wTeal,null,null,MAT.wTeal,MAT.wTeal]);
    quad(38.38,2.3,6,3.4,1.2,'nx',DYN.kioskIn,{meters:true}); B(37.9,38.4,1.6,1.7,4.2,7.8,MAT.wood);
    B(38.1,41.9,3.6,3.8,3.2,8.8,[MAT.roofPink,MAT.roofPink,MAT.roof,MAT.trim,MAT.roofPink,MAT.roofPink]); awning(38.4,3.5,3.5,8.5,1.6,MAT.awnPink,-1,0.55);
    B(38.75,38.95,3.8,4.95,3.7,8.3,MAT.finDark); const cs=signMat(TX.nCoco,hum(51),2.5); quad(38.73,4.38,6,4.4,1.65,'nx',cs);
    for(const z of [4.6,6,7.4]){cyl(36.9,0.75,z,0.04,0.7,MAT.chrome,6);cyl(36.9,1.45,z,0.2,0.08,MAT.seat,8);proxy(36.9,1.14,z,0.18,0.38,0.18,0.8)}
    cyl(41,0.75,9.6,0.3,0.9,MAT.sTeal,8); proxy(41,1.2,9.6,0.3,0.45,0.3); blob(40,6,2.6,3.2,0.75,true);
    light(LIGHTS,36.8,2.8,6,9,WARM,()=>0.95*P.interior); light(LIGHTS,37.5,4.6,6,11,K('#ff6ec7'),hum(51));
  }
  { const x=50,z=-30,y0=terrH(x,z);
    for(const [dx,dz] of [[-1.1,-1.1],[1.1,-1.1],[-1.1,1.1],[1.1,1.1]])B(x+dx-0.1,x+dx+0.1,y0-0.5,y0+2.4,z+dz-0.1,z+dz+0.1,MAT.white);
    B(x-1.5,x+1.5,y0+2.4,y0+2.6,z-1.5,z+1.5,[MAT.wood,MAT.wood,MAT.planks,MAT.wood,MAT.wood,MAT.wood]);
    B(x-1.0,x+1.1,y0+2.6,y0+4.6,z-1.0,z+1.0,[MAT.lgStripes,MAT.lgStripes,null,null,MAT.lgStripes,MAT.lgStripes]);
    quad(x+1.12,y0+3.7,z,1.4,0.7,'px',MAT.glassDark); box(x,y0+4.6,z,2.9,0.15,2.7,MAT.roofPink,{rz:-0.1});
    railing(x-1.5,x+1.5,y0+2.6,z-1.5,z+1.5,MAT.white); box(x-3.5,y0+1.05,z,4.6,0.12,1.0,MAT.planks,{rz:0.5});
    cyl(x+1.4,y0+2.6,z+1.3,0.03,3.2,MAT.white,4); B(x+1.42,x+1.44,y0+5.2,y0+5.75,z+1.3,z+2.1,MAT.sMag);
    B(x+1.3,x+1.45,y0+2.9,y0+3.5,z-0.6,z+0.2,MAT.sMag); blob(x,z,2.2,2.2,y0); proxy(x,y0+1.2,z,1.3,1.2,1.3,0.7);
    light(LIGHTS,x+1.6,y0+4.2,z,7,K('#ffc0d8'),()=>0.6*P.lamp);
  }

  { const lr=mulberry(404);
    for(const [x,z] of [[45,14],[45,17.5],[47.5,31],[47.5,34.5],[44,-12],[44,-8.5],[46,80],[46,83.5]]){const y=terrH(x,z),ry=(lr()-.5)*0.3,m=xf(x,y,z,ry),mt=lr()<.5?MAT.white:MAT.sTeal;
      B(-0.9,0.7,0.28,0.36,-0.32,0.32,mt,{parent:m}); box(-1.15,0.3,0,0.08,0.8,0.62,mt,{parent:m,rz:0.75});
      for(const [a,b] of [[-0.8,-0.27],[-0.8,0.27],[0.6,-0.27],[0.6,0.27]])B(a-0.03,a+0.03,0,0.3,b-0.03,b+0.03,MAT.chrome,{parent:m});
      blob(x,z,1.1,0.5,y); proxy(x,y+0.25,z,0.95,0.25,0.38,0.9);}
    for(const [x,z,c] of /** @type {[number,number,import('three').Material][]} */ ([[46.6,16,MAT.awnPink],[49,33,MAT.awnTeal],[45.6,-10,MAT.awnMint],[47.6,82,MAT.awnPink]])){const y=terrH(x,z);cyl(x,y-0.3,z,0.04,2.9,MAT.white,5);put(new THREE.CylinderGeometry(0.06,0.24,1.7,8,1),c,xf(x,y+1.7,z))}
  }
}
