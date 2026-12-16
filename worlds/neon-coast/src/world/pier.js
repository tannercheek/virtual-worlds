// Pier with string lights.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { hash1 } from '../core/rng.js';
import { K, LIGHTS, bulb, light } from '../lights/registry.js';
import { MAT } from './refs.js';
import { B, R, box, cyl, put, rq, xf } from './batch.js';
import { bench } from './streets.js';

export function buildPier(){
  { const z0=50,z1=55,X0=44,X1=142,Y=2.4,r=R(MAT.planks),rw=R(MAT.wood);
    rq(r,[35,0.75,z0],[X0,Y,z0],[X0,Y,z1],[35,0.75,z1],[0,1,0.0001],[z0,35],[z0,X0],[z1,X0],[z1,35]);
    for(const [z,s] of [[z0,-1],[z1,1]])rq(rw,[35,0.3,z],[X0,Y-0.3,z],[X0,Y,z],[35,0.75,z],[0,0,s]);
    B(X0,X1,Y-0.3,Y,z0,z1,[MAT.wood,MAT.wood,MAT.planks,MAT.wood,MAT.wood,MAT.wood],{seg:6,max:40});
    for(let x=46;x<X1;x+=6)for(const z of [z0+0.25,z1-0.25])cyl(x,-3,z,0.2,Y-0.3+3,MAT.wood,6);
    for(const z of [z0+0.05,z1-0.05]){B(X0,X1,Y+1.0,Y+1.08,z-0.05,z+0.05,MAT.white,{seg:9,max:30});for(let x=X0;x<=X1;x+=3)B(x-0.04,x+0.04,Y,Y+1.08,z-0.04,z+0.04,MAT.white)}
    const masts=[];for(let x=X0+2;x<X1-6;x+=12)masts.push(x);
    for(const z of [z0+0.1,z1-0.1]){for(const x of masts)box(x,Y,z,0.1,3.6,0.1,MAT.darkMetal);
      for(let i=0;i<masts.length-1;i++){const a=masts[i],b=masts[i+1];for(let k=0;k<=12;k++){const u=k/12,col=k%4===2?(z<52?'#ff6ec7':'#00e5ff'):'#ffd59a';bulb(a+(b-a)*u,Y+3.5-1.1*4*u*(1-u),z,col,1,hash1(5,i*20+k+(z|0)),1,3,0.22)}}}
    for(let x=60;x<X1;x+=24)light(LIGHTS,x,Y+3,52.5,13,K('#ffcf96'),()=>0.95*P.lamp);
    const gx=137,gr=3;put(new THREE.CylinderGeometry(0.3,gr+0.8,1.6,8,1),MAT.roofPink,xf(gx,Y+4.0,52.5));
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2;box(gx+Math.cos(a)*gr,Y,52.5+Math.sin(a)*gr,0.14,3.2,0.14,MAT.white)}
    B(X1-1,X1,Y-0.3,Y,z0-1.5,z1+1.5,MAT.planks); bench(gx-1,Y,52.5,Math.PI); light(LIGHTS,gx,Y+3,52.5,9,K('#ffcf96'),()=>0.8*P.lamp);
  }
}
