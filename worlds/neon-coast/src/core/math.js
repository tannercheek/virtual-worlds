/** @param {number} a @param {number} b @param {number} x */
export const smooth = (a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
/** @param {number} a @param {number} b @param {number} t */
export const lerp=(a,b,t)=>a+(b-a)*t, D2R=Math.PI/180;
