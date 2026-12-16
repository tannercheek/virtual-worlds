import { P } from './params.js';

/**
 * Whole cycles per loop for something that runs at about `rate` per second, so it repeats
 * exactly once per loop (ground rule 1).
 * @param {number} rate
 */
export const cyc = rate => Math.max(1, Math.round(P.loop*rate));
