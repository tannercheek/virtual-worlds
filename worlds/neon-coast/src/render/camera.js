// The camera, its saved view (yaw and pitch) and the loop-safe camera moves.
// Moved verbatim from the prototype script (PLAN step 1.7); yaw and pitch now live in VIEW.

import * as THREE from 'three';
import { P } from '../core/params.js';

export const cam=new THREE.PerspectiveCamera(55,16/9,0.3,4000);
/** The saved view direction, in radians. Controls change it; camera moves are offsets from it. */
export const VIEW={yaw:0,pitch:0};

/** Put the camera at p, looking at t. @param {number} px @param {number} py @param {number} pz @param {number} tx @param {number} ty @param {number} tz */
export function aim(px,py,pz,tx,ty,tz){cam.position.set(px,py,pz);const dx=tx-px,dy=ty-py,dz=tz-pz;VIEW.yaw=Math.atan2(-dx,-dz);VIEW.pitch=Math.atan2(dy,Math.hypot(dx,dz))}

/**
 * Loop-safe camera moves: an offset from the saved view, a pure function of the loop clock.
 * The caller restores the position afterwards.
 * @param {number} tw loop time, 0–1
 */
export function applyCamMove(tw){
  const {yaw,pitch}=VIEW;
  const mode=P.camMove|0; cam.rotation.set(pitch,yaw,0,'YXZ'); if(!mode)return;
  const k=Math.max(1,Math.round(P.camCycles)), a=Math.PI*2*tw*k, A=P.camAmt, cp=Math.cos(pitch);
  const f=new THREE.Vector3(-Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp), r=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)), ease=0.5-0.5*Math.cos(a);
  let dy=0,dp=0;
  if(mode===1){cam.position.addScaledVector(r,0.07*A*Math.sin(a+0.3)).addScaledVector(f,0.06*A*Math.sin(a+2.0));cam.position.y+=0.045*A*Math.sin(2*a+1.1);dy=0.007*A*Math.sin(a+0.7);dp=0.005*A*Math.sin(2*a+0.2)}
  else if(mode===2)cam.position.addScaledVector(f,1.6*A*ease);
  else if(mode===3)cam.position.addScaledVector(r,1.6*A*Math.sin(a));
  else if(mode===4){const D=12,ang=0.13*A*Math.sin(a),tx=cam.position.x+f.x*D,tz=cam.position.z+f.z*D,ox=cam.position.x-tx,oz=cam.position.z-tz,c=Math.cos(ang),s=Math.sin(ang);
    cam.position.x=tx+ox*c+oz*s;cam.position.z=tz-ox*s+oz*c;dy=ang}
  else if(mode===5){cam.position.y+=1.3*A*ease;dp=-0.05*A*ease}
  cam.rotation.set(pitch+dp,yaw+dy,0,'YXZ');
}
