// Ambient-occlusion proxies (PLAN step 2.3): an axis-aligned ellipsoid around each small object that sits on the
// ground (cars, palms, benches, bins, stools, furniture). The contact-shadow pass (render/contact.js) picks the
// nearest ones each frame and darkens the ambient and lamp light around them analytically.

/** @typedef {{x:number,y:number,z:number,rx:number,ry:number,rz:number,k:number}} Proxy centre, radii (metres) and strength */
/** @type {Proxy[]} */
export const PROXIES=[];
/**
 * Register one proxy. Keep the ellipsoid inside the object's bounds and above the floor it stands on.
 * @param {number} x @param {number} y @param {number} z centre
 * @param {number} rx @param {number} ry @param {number} rz radii
 * @param {number} [k] strength, 0–1
 */
export function proxy(x,y,z,rx,ry,rz,k=1){PROXIES.push({x,y,z,rx,ry,rz,k})}
