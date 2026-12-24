import type { Texture } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { toTexture } from '../textures';
import { labelTexture } from '../textures/labels';
import { background, drawn } from '../textures/signs';
import { MOTEL_TEXTURES, drawMotelTexture, type MotelTextureName } from './motel-textures';

/**
 * What step 4.3's motel is made of, beyond the town's own materials. Lit faces get a black
 * base, so only their glow shows, and each is made fresh: a glow can't be shared.
 */

/** The neon's word, and the one letter whose tube has died (DESIGN §9: at most one per area). */
export const VACANCY = 'VACANCY';
export const DEAD_LETTER = 3;

/**
 * The VACANCY neon: red-pink tubes (#ff4a64) on a dark backing, with the second A dead, so it
 * reads VAC_NCY. The dead tube is drawn dark, so the glow passes it by. 128 × 32 px.
 */
function vacancyNeon() {
  return drawn(128, 32, (context) => {
    background(context, '#19141a');
    context.strokeStyle = '#ff4a64';
    context.lineWidth = 1;
    context.strokeRect(1.5, 1.5, 125, 29);
    context.font = 'bold 19px sans-serif';
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    const widths = [...VACANCY].map((letter) => context.measureText(letter).width);
    const gap = 2;
    let x = (128 - widths.reduce((sum, w) => sum + w, 0) - gap * (VACANCY.length - 1)) / 2;
    [...VACANCY].forEach((letter, i) => {
      context.fillStyle = i === DEAD_LETTER ? '#3a262c' : '#ff5a70';
      context.fillText(letter, x, 17);
      x += (widths[i] ?? 0) + gap;
    });
  });
}

/** The box sign over it: MOTEL in faded red on a pale panel lit from inside. 128 × 32 px. */
function motelSign() {
  return drawn(128, 32, (context) => {
    background(context, '#cfc8b4');
    context.strokeStyle = '#8a2a24';
    context.lineWidth = 2;
    context.strokeRect(3, 3, 122, 26);
    context.fillStyle = '#8a2a24';
    context.font = 'bold 22px sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('MOTEL', 64, 17);
  });
}

export function createMotelMaterials() {
  const tex = Object.fromEntries(MOTEL_TEXTURES.map((name) => [name, toTexture(drawMotelTexture(name))])) as Record<
    MotelTextureName,
    Texture
  >;
  return {
    door: psxMaterial({ map: tex.motelDoor }),
    plates: psxMaterial({ map: tex.numberPlates }),
    /** Closed curtains in a dark room, lit only by what's outside. */
    curtains: psxMaterial({ map: tex.curtainWindow }),
    /** The same curtains with a lamp on behind them: two rooms have someone in (DESIGN §14). */
    curtainsLit: psxMaterial({ map: tex.curtainWindow, color: '#000000' }),
    officeWindow: psxMaterial({ map: tex.officeWindow, color: '#000000' }),
    // Each face shows its picture once: box faces measure textures in metres.
    vacancy: psxMaterial({ map: toTexture(vacancyNeon()), color: '#000000', tile: [3.2, 0.85] }),
    motelSign: psxMaterial({ map: toTexture(motelSign()), color: '#000000', tile: [3.4, 1.1] }),
    /** Every lit porch lamp's lens: they're all steady, so they can share one glow. */
    porchLens: psxMaterial({ color: '#202020' }),
    alcoveTube: psxMaterial({ color: '#202020' }),
    officeBoard: psxMaterial({
      map: labelTexture('OFFICE', { width: 64, height: 16, paint: '#b8b6ae', ink: '#8a2a24', size: 11 }),
    }),
    // Inside the room.
    carpet: psxMaterial({ map: tex.carpet, tile: 1, interior: true }),
    wallpaper: psxMaterial({ map: tex.wallpaper, tile: 1.2, interior: true }),
  };
}

export type MotelMaterials = ReturnType<typeof createMotelMaterials>;
