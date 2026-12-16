// Sunset Motor Inn: motel block, parking court, pylon sign with chase bulbs.
// Moved verbatim from the prototype script (PLAN step 1.6).

import { P } from '../core/params.js';
import { dropout, hum, signMat } from '../materials/signs.js';
import { K, LIGHTS, bulb, light } from '../lights/registry.js';
import { DYN, MAT, TX } from './refs.js';
import { B, ground, quad } from './batch.js';
import { win } from './windows.js';

export function motel(){
  const x0=-13,x1=-4,z0=-17,z1=13,H=6.4;
  B(x0,x1,0,H+0.8,z0,z1,[MAT.wCream,MAT.wCream,MAT.roof,null,MAT.wCream,MAT.wCream],{seg:4});
  B(x1,x1+0.06,H+0.2,H+0.6,z0,z1,MAT.sOrange); B(x1,x1+0.06,H-0.1,H+0.08,z0,z1,MAT.sYellow);
  B(x1,x1+1.6,3.0,3.2,z0,z1,MAT.trim,{seg:6}); B(x1,x1+1.8,H,H+0.15,z0,z1,MAT.trim,{seg:6});
  for(const h of [0.45,0.95])B(x1+1.52,x1+1.6,3.2+h,3.25+h,z0,z1,MAT.rail);
  for(let z=z0;z<=z1;z+=3)B(x1+1.5,x1+1.62,0,H,z-0.06,z+0.06,MAT.rail);
  for(let i=0;i<8;i++){const z=z0+2+i*3.6;for(const yb of [0,3.2]){quad(x1+0.03,yb+1.05,z,0.95,2.1,'px',MAT.door,{meters:true});win(x1,yb+1.6,z+1.4,1.3,1.1,'px')}}
  B(x1+0.1,x1+0.8,0,1.6,z1-1.6,z1-0.6,[DYN.ice,MAT.metal,MAT.metal,null,MAT.metal,MAT.metal]);
  light(LIGHTS,x1+1.2,2.8,-8,9,K('#ffd8a0'),()=>0.8*P.lamp); light(LIGHTS,x1+1.2,2.8,6,9,K('#ffd8a0'),()=>0.8*P.lamp);
  ground(-4,7,-17,13,0.04,MAT.asphalt,4);
  for(let z=-15;z<=11;z+=3.2)ground(-3.8,1.2,z-0.06,z+0.06,0.07,MAT.paint,2);
  const px=9.8,pz=10.5;
  B(px-1.2,px-1.0,0,10.4,pz-0.1,pz+0.1,MAT.darkMetal); B(px+1.0,px+1.2,0,10.4,pz-0.1,pz+0.1,MAT.darkMetal);
  B(px-2.2,px+2.2,6.2,10.2,pz-0.2,pz+0.2,[MAT.sTeal,MAT.sTeal,MAT.sTeal,MAT.sTeal,DYN.motel,DYN.motel]);
  const vac=signMat(TX.nVacancy,dropout(21),2.4);
  B(px-1.6,px+1.6,5.2,5.9,pz-0.12,pz+0.12,MAT.finDark); quad(px,5.55,pz+0.13,3.0,0.56,'pz',vac); quad(px,5.55,pz-0.13,3.0,0.56,'nz',vac);
  for(const s of [1,-1]){const z=pz+s*0.24,per=[],arrow=[];
    for(let x=px-2.1;x<=px+2.1;x+=0.3)per.push([x,10.1]); for(let y=9.8;y>=6.3;y-=0.3)per.push([px+2.1,y]);
    for(let x=px+2.1;x>=px-2.1;x-=0.3)per.push([x,6.3]); for(let y=6.6;y<=9.8;y+=0.3)per.push([px-2.1,y]);
    per.forEach(([x,y],k)=>bulb(x,y,z,'#ffe2a0',2,k,3,1,0.16));
    for(let y=4.9;y>=3.8;y-=0.3)arrow.push([px+1.6,y]); for(let x=px+1.3;x>=px-2.4;x-=0.3)arrow.push([x,3.8]);
    arrow.push([px-2.15,4.05],[px-2.15,3.55],[px-1.9,4.3],[px-1.9,3.3]);
    arrow.forEach(([x,y],k)=>bulb(x,y,z,'#ff6ec7',2,k,4,1,0.18));
  }
  light(LIGHTS,px,8,pz,15,K('#ffb060'),hum(22));
}
