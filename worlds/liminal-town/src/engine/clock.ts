/** The allowed loop lengths. At any of the frame rates, each one is a whole number of frames. */
export const LOOP_SECONDS = { min: 2, max: 20, step: 0.5, default: 6 } as const;

export const FRAME_RATES = [24, 30] as const;
export type FrameRate = (typeof FRAME_RATES)[number];

export const DEFAULT_FRAME_RATE: FrameRate = 24;

// Tiny next to a frame, but huge next to the rounding errors it has to cover.
const FRAME_TOLERANCE = 1e-6;

export function frameCount(loopSeconds: number, fps: FrameRate): number {
  const count = loopSeconds * fps;
  // Rounding instead would change the loop's length without anyone noticing.
  if (!Number.isInteger(count) || count < 1) {
    throw new RangeError(`${loopSeconds} s at ${fps} fps isn't a whole number of frames.`);
  }
  return count;
}

/**
 * A frame's place in the loop, from 0 up to 1. It doesn't wrap, so frame `count` gives exactly 1.
 * Seam tests need that: wrapping to 0 would compare the first frame with itself.
 */
export function t01(frame: number, count: number): number {
  return frame / count;
}

/**
 * The frame showing at `t01`. The tolerance is there because `frame / count * count` can land
 * just below `frame`. Rounding that down would give a paused frame the wrong grain.
 */
export function frameAt(t01: number, count: number): number {
  return Math.floor(t01 * count + FRAME_TOLERANCE) % count;
}

/** How many frames each picture can be held for (SPEC §6.2). 1 is off: every frame is new. */
export const ANIM_STEPS = [1, 2, 3, 4] as const;
export type AnimStep = (typeof ANIM_STEPS)[number];

/**
 * The place in the loop to draw when motion moves only every `step` frames, like a PS1 game
 * running slowly: the start of the group of frames that `t01` falls in. Off gives back `t01`
 * untouched, so the preview stays as smooth as the screen allows.
 */
export function heldT01(t01: number, count: number, step: AnimStep): number {
  if (step === 1) return t01;
  const frame = Math.floor(t01 * count + FRAME_TOLERANCE);
  return (frame - (frame % step)) / count;
}

/** Whether the loop is made of whole groups. If not, its last picture would be cut short. */
export function stepFits(loopSeconds: number, fps: FrameRate, step: AnimStep): boolean {
  return frameCount(loopSeconds, fps) % step === 0;
}

/** The next longer loop that `step` fits. There always is one: 20 s fits every step. */
export function nextLoopThatFits(loopSeconds: number, fps: FrameRate, step: AnimStep): number {
  let seconds = loopSeconds;
  while (seconds < LOOP_SECONDS.max && !stepFits(seconds, fps, step)) seconds += LOOP_SECONDS.step;
  return seconds;
}

/** The whole number of repeats per loop that comes closest to `rate` repeats per second. */
export function cycles(loopSeconds: number, rate: number): number {
  return Math.max(1, Math.round(loopSeconds * rate));
}

/** Turns a seed and a whole number into a fixed, random-looking value from 0 up to 1. */
export function hash1(seed: number, i: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 0x632be5ab, 0xc2b2ae35);
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d);
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b);
  h ^= h >>> 16;
  return (h >>> 0) / 2 ** 32;
}

/**
 * Smooth noise from 0 up to 1 that ends the loop exactly where it began. It blends between
 * `cycles` random values, so a single cycle has nothing to blend and stays constant.
 */
export function pnoise(t01: number, cycles: number, seed: number): number {
  // Anything else would make a visible jump where the loop joins.
  if (!Number.isInteger(cycles) || cycles < 1) {
    throw new RangeError(`Noise needs a whole number of cycles, not ${cycles}.`);
  }
  const x = t01 * cycles;
  const i = Math.floor(x);
  const f = x - i;
  const blend = f * f * (3 - 2 * f);
  const from = hash1(seed, wrap(i, cycles));
  const to = hash1(seed, wrap(i + 1, cycles));
  return from + (to - from) * blend;
}

/** Unlike `%`, this also wraps negative numbers into 0 up to `size`. */
export function wrap(i: number, size: number): number {
  return ((i % size) + size) % size;
}

/** Returns the next value in its sequence, from 0 up to 1, each time it's called. */
export type Rng = () => number;

/** The same seed always gives the same sequence, so the town is identical every launch. */
export function mulberry32(seed: number): Rng {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
