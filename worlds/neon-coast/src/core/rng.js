// Deterministic randomness (ground rule 1): world code uses these, never Math.random().

/**
 * Seeded random stream in [0, 1).
 * @param {number} a seed
 * @returns {() => number}
 */
export function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
/**
 * Stateless hash of (seed, i) to [0, 1).
 * @param {number} seed
 * @param {number} i
 */
export function hash1(seed,i){let h=Math.imul(seed^0x9e3779b9,0x85ebca6b)^Math.imul(i+0x632be5ab,0xc2b2ae35);h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;return(h>>>0)/4294967296}
/**
 * Periodic value noise: repeats exactly once per loop.
 * @param {number} t01 loop phase, 0..1
 * @param {number} cycles whole cycles per loop
 * @param {number} seed
 */
export function pnoise(t01,cycles,seed){const x=t01*cycles,i=Math.floor(x),f=x-i,u=f*f*(3-2*f);const m=(/** @type {number} */ k)=>((k%cycles)+cycles)%cycles;const a=hash1(seed,m(i)),b=hash1(seed,m(i+1));return a+(b-a)*u}
