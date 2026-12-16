// Parking garage with fluorescent levels.
// Moved verbatim from the prototype script (PLAN step 1.6).

import { cyc } from '../core/clock.js';
import { smooth } from '../core/math.js';
import { P } from '../core/params.js';
import { pnoise } from '../core/rng.js';
import { hum, signMat } from '../materials/signs.js';
import { K, LIGHTS, halo, light } from '../lights/registry.js';
import { DYN, MAT, TX } from './refs.js';
import { B, B6, box, ground, quad } from './batch.js';

export function garage(){
  const x0=-46,x1=-21,z0=-18,z1=12;
  for(let k=1;k<=5;k++){const y=k*3.2;
    B(x0,x1,y-0.3,y,z0,z1,[MAT.conc,MAT.conc,MAT.conc,MAT.concCeil,MAT.conc,MAT.conc],{seg:6});
    B(x1-0.25,x1,y,y+1.05,z0,z1,MAT.conc,{seg:6}); B(x0,x0+0.25,y,y+1.05,z0,z1,MAT.conc,{seg:6});
    B(x0,x1,y,y+1.05,z0,z0+0.25,MAT.conc,{seg:6}); B(x0,x1,y,y+1.05,z1-0.25,z1,MAT.conc,{seg:6});
    B(x1,x1+0.04,y+0.55,y+0.75,z0,z1,MAT.sTeal,{seg:9}); B(x0,x1,y+0.55,y+0.75,z0-0.04,z0,MAT.sTeal,{seg:9});
    for(const x of [-42,-34,-26])for(let z=z0+3;z<z1-1;z+=5)B(x-0.6,x+0.6,y-0.36,y-0.3,z-0.06,z+0.06,(k===2&&z>-6&&z<6)?DYN.fluoroBad:DYN.fluoro);
    for(let z=z0+3;z<z1;z+=5)ground(-44,-23.5,z-0.05,z+0.05,y+0.02,MAT.paint,4);
    light(LIGHTS,-23.2,y-0.9,-3,13,K('#d8ffe8'),k===2?t=>0.9*P.lamp*(1-0.8*P.neonFlicker*smooth(0.66,0.72,pnoise(t,cyc(1.7),44))):()=>0.9*P.lamp);
  }
  light(LIGHTS,-23.2,2.3,-3,13,K('#d8ffe8'),()=>0.9*P.lamp);
  for(const x of [x0+0.5,-37.7,-29.3,x1-0.5])for(const z of [z0+0.5,-8,2,z1-0.5])B(x-0.25,x+0.25,0,15.7,z-0.25,z+0.25,MAT.conc);
  B(-46,-42,0,19.5,8,12,B6(MAT.wTeal,MAT.roof)); quad(-41.97,9.5,10,0.6,17,'px',DYN.fluoro);
  for(const [x,z] of [[-42,-14],[-25,-14],[-42,8],[-25,8]]){box(x,16,z,0.16,5,0.16,MAT.darkMetal);B(x-0.35,x+0.35,20.8,21.0,z-0.2,z+0.2,[MAT.darkMetal,MAT.darkMetal,MAT.darkMetal,DYN.fluoro,MAT.darkMetal,MAT.darkMetal])}
  {const l=light(LIGHTS,-33,20.4,-3,18,K('#d8ffe8'),()=>0.8*P.lamp,{dir:[0,-1,0],cos:0.2});for(const [x,z] of [[-42,-14],[-25,-14],[-42,8],[-25,8]])halo(l,x,20.75,z,2.2,0.5)}
  for(let z=-15;z<10;z+=3.2)ground(-44,-38,z-0.05,z+0.05,16.02,MAT.paint,4);
  const pk=signMat(TX.nPark,hum(41),2.4); B(x1,x1+1.0,5,13,z0+1.6,z0+2.0,[MAT.sTeal,MAT.sTeal,MAT.sTeal,MAT.sTeal,MAT.finDark,MAT.finDark]);
  quad(x1+0.5,9,z0+2.02,0.9,3.6,'pz',pk); quad(x1+0.5,9,z0+1.58,0.9,3.6,'nz',pk); light(LIGHTS,x1+2,9,z0+1.8,12,K('#3d8bff'),hum(41));
}
