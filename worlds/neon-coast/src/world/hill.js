// The hill: winding road, guardrail, overlook pull-out, radio mast.
// Moved verbatim from the prototype script (PLAN step 1.6).

import * as THREE from 'three';
import { P } from '../core/params.js';
import { mulberry } from '../core/rng.js';
import { K, LIGHTS, halo, light } from '../lights/registry.js';
import { DYN, MAT } from './refs.js';
import { B, R, box, cyl, put, quad, rq, xf } from './batch.js';
import { air } from './downtown.js';
import { bench } from './streets.js';
import { HW, PAD, RS, roadNear, terrH, terrN } from './terrain.js';

export function buildHill(){
  { const ra=R(MAT.asphalt),rp=R(MAT.paintY),side=/** @type {number[][]} */ ([]);
    for(let i=0;i<RS.length;i++){const a=RS[Math.max(0,i-1)],b=RS[Math.min(RS.length-1,i+1)],dx=b.x-a.x,dz=b.z-a.z,l=Math.hypot(dx,dz)||1;side.push([-dz/l,dx/l])}
    for(let i=0;i<RS.length-1;i++){const a=RS[i],b=RS[i+1],sa=side[i],sb=side[i+1],ya=a.y+0.06,yb=b.y+0.06;
      rq(ra,[a.x+sa[0]*HW,ya,a.z+sa[1]*HW],[b.x+sb[0]*HW,yb,b.z+sb[1]*HW],[b.x-sb[0]*HW,yb,b.z-sb[1]*HW],[a.x-sa[0]*HW,ya,a.z-sa[1]*HW],[0,1,0],[0,i],[0,i+1],[7.2,i+1],[7.2,i]);
      if(i%4<2&&i>2)rq(rp,[a.x+sa[0]*0.08,ya+0.02,a.z+sa[1]*0.08],[b.x+sb[0]*0.08,yb+0.02,b.z+sb[1]*0.08],[b.x-sb[0]*0.08,yb+0.02,b.z-sb[1]*0.08],[a.x-sa[0]*0.08,ya+0.02,a.z-sa[1]*0.08],[0,1,0]);
    }
    const pg=new THREE.CircleGeometry(PAD.r+0.6,20);pg.rotateX(-Math.PI/2);put(pg,MAT.walk,xf(PAD.x,PAD.y+0.05,PAD.z));
    // guardrail on the downhill side
    const rr=R(MAT.rail);
    for(const s of [1,-1]){let prev=null;
      for(let i=4;i<RS.length-4;i++){const p=RS[i],sd=side[i],qx=p.x+sd[0]*s*(HW+9),qz=p.z+sd[1]*s*(HW+9),drop=p.y-terrN(qx,qz);
        if(drop>1.4&&Math.hypot(p.x-PAD.x,p.z-PAD.z)>PAD.r+1){const x=p.x+sd[0]*s*(HW+0.5),z=p.z+sd[1]*s*(HW+0.5),y=p.y+0.06;
          if(i%3===0)B(x-0.06,x+0.06,y,y+0.75,z-0.06,z+0.06,MAT.darkMetal);
          if(prev)rq(rr,[prev[0],prev[1]+0.45,prev[2]],[x,y+0.45,z],[x,y+0.75,z],[prev[0],prev[1]+0.75,prev[2]],[sd[0]*s,0,sd[1]*s]);
          if(prev)rq(rr,[prev[0],prev[1]+0.45,prev[2]],[x,y+0.45,z],[x,y+0.75,z],[prev[0],prev[1]+0.75,prev[2]],[-sd[0]*s,0,-sd[1]*s]);
          prev=[x,y,z];}else prev=null;}}
    {let pv=null;for(let a=-0.1;a<=3.25;a+=0.12){const x=PAD.x+Math.cos(a)*(PAD.r+0.4),z=PAD.z+Math.sin(a)*(PAD.r+0.4),y=PAD.y+0.05,N=[Math.cos(a),0,Math.sin(a)];B(x-0.05,x+0.05,y,y+0.8,z-0.05,z+0.05,MAT.darkMetal);if(pv){rq(rr,[pv[0],y+0.48,pv[1]],[x,y+0.48,z],[x,y+0.78,z],[pv[0],y+0.78,pv[1]],N);rq(rr,[pv[0],y+0.48,pv[1]],[x,y+0.48,z],[x,y+0.78,z],[pv[0],y+0.78,pv[1]],[-N[0],0,-N[2]])}pv=[x,z]}}
    cyl(PAD.x+3,PAD.y,PAD.z+4.5,0.07,1.1,MAT.darkMetal,6); box(PAD.x+3,PAD.y+1.1,PAD.z+4.5,0.3,0.3,0.45,MAT.sTeal); B(PAD.x+2.97,PAD.x+3.03,PAD.y+1.2,PAD.y+1.3,PAD.z+4.7,PAD.z+4.85,MAT.chrome);
    bench(PAD.x-5.2,PAD.y,PAD.z+1.5,-Math.PI/2+0.5);
    box(PAD.x-6.5,PAD.y,PAD.z-1,0.1,1.6,0.1,MAT.darkMetal);box(PAD.x-5.3,PAD.y,PAD.z-1,0.1,1.6,0.1,MAT.darkMetal); quad(PAD.x-5.9,PAD.y+1.65,PAD.z-0.94,1.5,0.5,'pz',MAT.scenic);
    [[40,1],[95,-1],[150,1],[200,-1]].forEach(([i,s])=>{const p=RS[i],sd=side[i],x=p.x+sd[0]*s*(HW+1),z=p.z+sd[1]*s*(HW+1);box(x,p.y,z,0.18,7,0.18,MAT.darkMetal);
      const hx=x-sd[0]*s*1.6,hz=z-sd[1]*s*1.6;B(hx-0.35,hx+0.35,p.y+6.7,p.y+6.9,hz-0.35,hz+0.35,[MAT.darkMetal,MAT.darkMetal,MAT.darkMetal,DYN.headWarm,MAT.darkMetal,MAT.darkMetal]);
      halo(light(LIGHTS,hx,p.y+6.2,hz,17,K('#ff9a4a'),()=>1.7*P.lamp,{dir:[0,-1,0],cos:0.38}),hx,p.y+6.6,hz,2.6,1)});
    const tx=-8,tz=-238,ty=terrN(tx,tz);
    box(tx,ty,tz,0.5,30,0.5,MAT.white); for(let y=2;y<30;y+=3){B(tx-1.1,tx+1.1,ty+y,ty+y+0.12,tz-0.05,tz+0.05,MAT.white);B(tx-0.05,tx+0.05,ty+y,ty+y+0.12,tz-1.1,tz+1.1,MAT.white)}
    box(tx,ty+30,tz,0.12,6,0.12,MAT.darkMetal); air(tx,ty+36.2,tz,0.0); air(tx,ty+18,tz,0.5);
    const sr=mulberry(31);
    for(let k=0;k<180;k++){const x=-70+sr()*130,z=-300+sr()*175,h=terrN(x,z);if(h<1.5||roadNear(x,z).d<HW+2||Math.hypot(x-PAD.x,z-PAD.z)<PAD.r+2)continue;
      const s=0.9+sr()*1.8,y=terrH(x,z);for(const a of [0,Math.PI/2]){const g=new THREE.PlaneGeometry(s*1.6,s);g.rotateY(a+sr());put(g,MAT.scrub,xf(x,y+s*0.45,z))}}
  }
}
