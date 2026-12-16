import { cv } from './pixels.js';

export const FONT="Arial, 'Liberation Sans', Helvetica, sans-serif";
/**
 * One neon glyph: a coloured tube with a pale core (or an unlit tube when `dead`).
 * @param {CanvasRenderingContext2D} g @param {string} c @param {number} x @param {number} y
 * @param {string} color @param {string} core @param {number} lw @param {boolean} dead
 */
function tubeText(g,c,x,y,color,core,lw,dead){g.lineJoin='round';g.lineWidth=lw;g.strokeStyle=dead?'#45323e':color;g.strokeText(c,x,y);g.lineWidth=Math.max(1,lw-2.5);g.strokeStyle=dead?'#2c2028':core;g.strokeText(c,x,y)}
/** @typedef {{w?: number, h?: number, size?: number, font?: string | null, lw?: number, dead?: number[]}} NeonOpts `dead` = indices of unlit letters */
/**
 * A vertical neon sign texture, one letter per row.
 * @param {string} text @param {string} color @param {string} core @param {NeonOpts} [o]
 */
export function neonV(text,color,core,{w=32,h=256,size=26,lw=4,dead=[]}={}){
  return cv(w,h,g=>{g.font=`bold ${size}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';const ch=[...text],st=h/ch.length;
    ch.forEach((c,i)=>{if(c!==' ')tubeText(g,c,w/2,st*(i+0.5),color,core,lw,dead.includes(i))})},true);
}
/**
 * One centred row of neon letters.
 * @param {CanvasRenderingContext2D} g @param {string} text @param {number} cx @param {number} cy
 * @param {string} color @param {string} core @param {number} lw @param {string} font @param {number[]} [dead]
 */
export function neonRow(g,text,cx,cy,color,core,lw,font,dead=[]){
  g.font=font;g.textBaseline='middle';g.textAlign='left';const ch=[...text];let x=cx-g.measureText(text).width/2;
  ch.forEach((c,i)=>{if(c!==' ')tubeText(g,c,x,cy,color,core,lw,dead.includes(i));x+=g.measureText(c).width});
}
/**
 * A horizontal neon sign texture.
 * @param {string} text @param {string} color @param {string} core @param {NeonOpts} [o]
 */
export function neonH(text,color,core,{w=256,h=48,size=34,font=null,lw=4,dead=[]}={}){
  return cv(w,h,g=>neonRow(g,text,w/2,h/2,color,core,lw,font||`bold ${size}px ${FONT}`,dead),true);
}
