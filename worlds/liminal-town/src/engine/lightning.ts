import { Color, type Vector3 } from 'three';
import { hash1 } from './clock';
import { psxGlobals } from './psx-material';

/**
 * Lightning (PLAN 7.3, SPEC §6.5): now and then the sky lights up twice in quick succession,
 * far off and with no bolt to be seen. Where each flash falls comes from the loop's length and
 * a seed alone, and each one starts and ends inside the loop, so the loop always joins in the
 * dark.
 */

/** Cold snow's moonlight (DESIGN §4.4), so lightning brings no hue the town hasn't got. */
export const LIGHTNING_COLOR = '#9aa8c0';

/** With the setting at 1, about one flash every this many seconds. */
const SECONDS_PER_FLASH = 4;

/** The second flicker's start, and how long each holds and fades, in seconds. */
const SECOND_FLICKER = 0.21;
const HOLD = 0.06; // A little over a frame at 24 fps, so no export can miss a flicker's peak.
const FIRST_FADE = 0.16;
const SECOND_FADE = 0.65;
export const FLASH_SECONDS = SECOND_FLICKER + HOLD + SECOND_FADE;

/** Dark time kept at each end of a flash's share of the loop, so flashes never crowd. */
const LEAD = 0.3;
const TAIL = 0.1;

const SEED = 83;

export interface Flash {
  /** Seconds into the loop. */
  start: number;
  /** How bright its brighter flicker is, from 0 to 1. */
  peak: number;
  /** The way it lies: an angle round the compass, in radians. */
  heading: number;
}

/** How many flashes a loop has. Any amount above 0 gives at least one. */
export function flashCount(loopSeconds: number, amount: number): number {
  if (amount <= 0) return 0;
  return Math.max(1, Math.round((loopSeconds * amount) / SECONDS_PER_FLASH));
}

/** Every flash in the loop, in order: each at a seeded moment in its own equal share of it. */
export function flashes(loopSeconds: number, amount: number): Flash[] {
  const count = flashCount(loopSeconds, amount);
  const share = loopSeconds / count;
  const room = share - FLASH_SECONDS - LEAD - TAIL;
  return Array.from({ length: count }, (_, i) => ({
    start: share * i + LEAD + room * hash1(SEED, i),
    peak: 0.75 + 0.25 * hash1(SEED + 1, i),
    heading: Math.PI * 2 * hash1(SEED + 2, i),
  }));
}

/** One flicker: on at once, held a moment, then fading out softly. */
function flicker(seconds: number, fade: number): number {
  if (seconds < 0) return 0;
  const left = 1 - Math.max(0, seconds - HOLD) / fade;
  return left <= 0 ? 0 : left * left;
}

/** A flash's brightness this many seconds after it starts, from 0 to 1. */
export function doubleFlicker(seconds: number): number {
  return Math.max(0.7 * flicker(seconds, FIRST_FADE), flicker(seconds - SECOND_FLICKER, SECOND_FADE));
}

export interface LightningNow {
  strength: number;
  heading: number;
}

/** The lightning at this point in the loop. Strength is 0 between flashes. */
export function lightningAt(t01: number, loopSeconds: number, amount: number): LightningNow {
  const seconds = t01 * loopSeconds;
  for (const { start, peak, heading } of flashes(loopSeconds, amount)) {
    const strength = peak * doubleFlicker(seconds - start);
    if (strength > 0) return { strength, heading };
  }
  return { strength: 0, heading: 0 };
}

/** How far a full flash takes the fog towards the lightning's colour. */
const FOG_SHARE = 0.42;
/** How much light a full flash throws on the town in the darkest mood. */
const TOWN_LIGHT = 0.95;

const lightning = new Color(LIGHTNING_COLOR);
psxGlobals.uFlashColor.value.copy(lightning);

const brightness = ({ r, g, b }: Color): number => 0.299 * r + 0.587 * g + 0.114 * b;

/**
 * Lights the fog, the town and the sky for this point in the loop. Call it after the mood's own
 * colours are set: it brightens the fog they gave.
 */
export function updateLightning(t01: number, loopSeconds: number, amount: number): void {
  const { uFogColor, uAmbient, uSunCol, uFlash, uFlashLight, uFlashDir } = psxGlobals;
  const { strength, heading } = lightningAt(t01, loopSeconds, amount);
  uFlash.value = strength;
  uFlashLight.value.setRGB(0, 0, 0);
  // Set between flashes too, so nothing of the last flash lingers.
  setHeading(uFlashDir.value, heading);
  if (strength === 0) return;

  // By day there's little a flash can add, and adding it anyway would wash the picture out.
  const day = Math.min(1, brightness(uAmbient.value) + brightness(uSunCol.value));
  uFlashLight.value.copy(lightning).multiplyScalar(strength * TOWN_LIGHT * (1 - day));
  // Blended rather than added, so fog is never brighter than the lightning's own colour.
  uFogColor.value.lerp(lightning, strength * FOG_SHARE);
}

/** High enough to light the ground, low enough that walls facing it stand out. */
function setHeading(direction: Vector3, heading: number): void {
  direction.set(Math.sin(heading) * 0.6, 0.8, -Math.cos(heading) * 0.6);
}
