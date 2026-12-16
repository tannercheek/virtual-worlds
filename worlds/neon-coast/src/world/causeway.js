// Causeway across the bay, west promenade.
// Moved verbatim from the prototype script (PLAN step 1.6).

import { P } from '../core/params.js';
import { steady, tubeMat } from '../materials/signs.js';
import { K, LIGHTS, bulb, colA, colB, light } from '../lights/registry.js';
import { DYN, MAT } from './refs.js';
import { B, R, box, ground, rq } from './batch.js';
import { streetlight } from './streets.js';

/** @type {(x:number)=>number} deck height along the causeway */
const deckY=x=>{const s=Math.min(1,Math.max(0,(-108-x)/722));return 0.05+13.5*Math.pow(Math.sin(Math.PI*s),0.8)};
export function buildCauseway(){
  const TBRIDGE=tubeMat('#1fd1c1',steady,1.6);
  { const z0=54.5,z1=65.5;
    for(let x=-108;x>-830;x-=12){const xa=x,xb=Math.max(x-12,-830),ya=deckY(xa),yb=deckY(xb);
      rq(R(MAT.asphalt),[xa,ya+0.04,z0+0.3],[xb,yb+0.04,z0+0.3],[xb,yb+0.04,z1-0.3],[xa,ya+0.04,z1-0.3],[0,1,0]);
      for(const [z,s] of [[z0,-1],[z1,1]])rq(R(MAT.conc),[xa,ya-1.2,z],[xb,yb-1.2,z],[xb,yb+0.65,z],[xa,ya+0.65,z],[0,0,s],[xa,ya],[xb,yb],[xb,yb+2],[xa,ya+2]);
      for(const [z,s] of [[z0+0.3,1],[z1-0.3,-1]])rq(R(MAT.conc),[xa,ya,z],[xb,yb,z],[xb,yb+0.65,z],[xa,ya+0.65,z],[0,0,s],[xa,ya],[xb,yb],[xb,yb+1],[xa,ya+1]);
      for(const [za,zb] of [[z0,z0+0.3],[z1-0.3,z1]])rq(R(MAT.conc),[xa,ya+0.65,za],[xb,yb+0.65,za],[xb,yb+0.65,zb],[xa,ya+0.65,zb],[0,1,0]);
      rq(R(MAT.concCeil),[xa,ya-1.2,z0],[xb,yb-1.2,z0],[xb,yb-1.2,z1],[xa,ya-1.2,z1],[0,-1,0]);
      for(const [z,s] of [[z0-0.03,-1],[z1+0.03,1]])rq(R(TBRIDGE),[xa,ya-0.42,z],[xb,yb-0.42,z],[xb,yb-0.27,z],[xa,ya-0.27,z],[0,0,s]);
    }
    for(let x=-126;x>-826;x-=36){const y=deckY(x)-1.2;for(const [a,b] of [[56,58],[62,64]])B(x-0.8,x+0.8,-4,y,a,b,MAT.conc);B(x-1,x+1,y-0.8,y,55,65,MAT.conc)}
    for(let x=-112;x>-826;x-=30)for(const z of [z0+0.15,z1-0.15]){const y=deckY(x);box(x,y+0.9,z,0.12,4.2,0.12,MAT.darkMetal);bulb(x,y+5.2,z+(z<60?0.5:-0.5),'#ffb46b',0,0,1,0,1.0)}
    light(LIGHTS,-114,deckY(-114)+5,60,15,K('#ffb46b'),()=>1.4*P.lamp,{dir:[0,-1,0],cos:0.3}); light(LIGHTS,-142,deckY(-142)+5,60,15,K('#ffb46b'),()=>1.4*P.lamp,{dir:[0,-1,0],cos:0.3});
    ground(-108,-60,57,63,0.04,MAT.asphalt,4);
    for(const [a,b] of [[20,54],[66,110]]){B(-112,-104,0,0.25,a,b,[MAT.curb,MAT.curb,MAT.walk,null,MAT.curb,MAT.curb],{seg:6});for(const y of [0.7,1.15])B(-111.9,-111.8,y,y+0.08,a,b,MAT.rail,{seg:9});
      for(let z=a;z<=b;z+=2.5)B(-111.92,-111.78,0.25,1.25,z-0.04,z+0.04,MAT.rail)}
    streetlight(-106,48,[1],colB,DYN.headB,6.5,0.25,15); streetlight(-106,86,[1],colA,DYN.headA,6.5,0.25,15);
  }
}
