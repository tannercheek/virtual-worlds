// Street props.
// Moved verbatim from the prototype script (PLAN step 1.6).

import { P } from '../core/params.js';
import { K, LIGHTS, light } from '../lights/registry.js';
import { DYN, MAT } from './refs.js';
import { B, box, cyl, quad } from './batch.js';
import { blob } from './blobs.js';
import { proxy } from './proxies.js';

export function buildProps(){
  { const x=10.8,z=26;
    for(const dz of [-1.6,1.6])B(x-0.05,x+0.05,0.15,2.6,z+dz-0.05,z+dz+0.05,MAT.chrome);
    B(x-1.0,x+0.9,2.6,2.7,z-1.8,z+1.8,MAT.trim); quad(x-0.9,1.4,z,3.2,1.9,'px',MAT.clearGlass);
    B(x-0.8,x-0.4,0.15,0.6,z-1.4,z+1.4,MAT.wood);
    B(x-0.1,x+0.1,0.35,2.3,z+1.7,z+2.6,[MAT.trim,MAT.trim,MAT.trim,null,DYN.ad,DYN.ad]);
    light(LIGHTS,x+0.6,2.3,z,8,K('#d8e8ff'),()=>0.8*P.interior);
  }
  { const x=11.4,z=66; box(x,0.15,z,0.12,1.2,0.12,MAT.darkMetal); B(x-0.2,x+0.2,1.25,1.85,z-0.25,z+0.25,[DYN.phone,MAT.darkMetal,MAT.chrome,MAT.chrome,MAT.chrome,MAT.chrome]); }
  for(const [x,z] of [[11.2,-60],[11.2,-28],[11.2,74],[27.8,-30],[27.8,40],[27.8,90],[11.2,122]]){cyl(x,0.15,z,0.32,0.95,MAT.sTeal,8);blob(x,z,0.45,0.45,0.15);proxy(x,0.6,z,0.3,0.45,0.3)}
  B(10.6,11.1,0.15,1.1,128,128.5,MAT.sYellow);B(10.6,11.1,0.15,1.1,129,129.5,MAT.sMag);B(10.6,11.1,0.15,1.1,130,130.5,MAT.sTeal);
}
