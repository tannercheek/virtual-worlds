import { cycles } from '../engine/clock';

/**
 * How the placed person moves at rest (step 7.5b). Both movements repeat a whole number of
 * times per loop and start from his plain pose, so the loop joins and its first frame is him
 * standing as he was placed.
 */

/** Breaths a second: about 14 a minute, as someone at rest. */
const BREATHS = 0.23;
/** Times a second he goes over to one foot, then the other, and back. */
const SHIFTS = 0.1;
/** A short loop hurries him. Quicker than this many seconds each, he moves less, not faster. */
const UNHURRIED = { breath: 3.5, shift: 7 } as const;

/** Of one breath: in, then out, and the rest is the pause before the next. */
const IN = 0.4;
const OUT = 0.45;

const smooth = (x: number): number => x * x * (3 - 2 * x);

function pace(loopSeconds: number, times: number, unhurried: number): number {
  return Math.min(1, loopSeconds / times / unhurried);
}

/** How full his chest is, from 0 to 1. */
export function breathAt(t01: number, loopSeconds: number): number {
  const breaths = cycles(loopSeconds, BREATHS);
  const at = (t01 * breaths) % 1;
  const full = at < IN ? smooth(at / IN) : at < IN + OUT ? 1 - smooth((at - IN) / OUT) : 0;
  return full * pace(loopSeconds, breaths, UNHURRIED.breath);
}

/** Which foot his weight is on: 1 is all on the left, -1 all on the right, 0 both. */
export function weightAt(t01: number, loopSeconds: number): number {
  const shifts = cycles(loopSeconds, SHIFTS);
  const side = Math.sin(((t01 * shifts) % 1) * Math.PI * 2);
  // Lingers on each foot, and crosses over between them.
  return side * (1.5 - 0.5 * side * side) * pace(loopSeconds, shifts, UNHURRIED.shift);
}
