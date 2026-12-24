import { DoubleSide, type ShaderMaterial, type Texture } from 'three';
import { psxMaterial } from '../../engine/psx-material';
import { BED_COVER, BED_SHEETS } from '../assets/manifest';
import { BLADE_SIZE } from '../kit';
import type { TownMaterials } from '../materials';
import { toTexture, type TextureSet } from '../textures';
import { BLADE, labelTexture, type LabelStyle } from '../textures/labels';
import { PROP_TEXTURES, drawPropTexture, type PropTextureName } from './textures';

/** Faded car paints (DESIGN §4.3). */
export const CAR_PAINTS = ['#7a3438', '#3e4a56', '#6a6650', '#4a4a4c', '#5a6a5c'] as const;

/** Book covers: the car paints and the warm stucco, all already in DESIGN §4.3. */
const BOOK_COLOURS = ['#7a3438', '#3e4a56', '#6a6650', '#5a6a5c', '#928a78'] as const;

/** Words on the props' signs (DESIGN §9), in the town's own label style. */
const SIGN_WORDS = {
  stop: ['STOP', { width: 32, height: 32, paint: '#8a2a24', ink: '#c8c4b8', size: 11 }],
  noParking: ['NO PARKING', { width: 64, height: 32, paint: '#b8b6ae', ink: '#8a2a24', size: 12 }],
  busStop: ['BUS STOP', { width: 64, height: 16, paint: '#2c4a78', ink: '#d2cec0', size: 10 }],
  ice: ['ICE', { width: 64, height: 32, paint: '#b0ada4', ink: '#2c4a78', size: 20 }],
  // Lit from inside: pale, so the glow shows through, with dark letters.
  phone: ['PHONE', { width: 64, height: 16, paint: '#d8e4dc', ink: '#2a3a44', size: 11 }],
} satisfies Record<string, [string, LabelStyle]>;

/**
 * What the procedural props are made of, beyond the town's own materials. Made after the
 * town's, so those keep the order they were drawn in. Anything new goes at the end, so the
 * ones before keep theirs.
 */
export function createPropMaterials(t: TextureSet, town: TownMaterials) {
  const tex = Object.fromEntries(PROP_TEXTURES.map((name) => [name, toTexture(drawPropTexture(name))])) as Record<
    PropTextureName,
    Texture
  >;
  const words = (key: keyof typeof SIGN_WORDS) => {
    const [text, style] = SIGN_WORDS[key];
    return labelTexture(text, style);
  };
  const room = (color: string) => psxMaterial({ color, interior: true });
  return {
    town,
    carPaints: CAR_PAINTS.map((color) => psxMaterial({ map: t.metal, color, wet: true })),
    rock: psxMaterial({ map: t.concrete, tile: 1.2, color: '#8c8c86', wet: true }),
    /** Wood and fabric in a room, which room lights reach. */
    roomWood: psxMaterial({ map: t.wood, tile: 1, interior: true }),
    // Plain cloth: the town's vinyl texture is the diner's red booths.
    bedding: room(BED_SHEETS),
    blanket: room(BED_COVER),
    upholstery: room('#6a5e50'),
    darkPlastic: room('#2e2e30'),
    beigePlastic: room('#8c8676'),
    screen: room('#1c2228'),
    lampShade: room('#b0a284'),
    roomMetal: psxMaterial({ map: t.metal, color: '#8a8c8e', interior: true }),

    // The props library (step 2.4).
    /** For the glowing parts each prop makes for itself: a glow can't be shared. */
    tex,
    signWords: { phone: words('phone') },
    hedge: psxMaterial({ map: tex.hedge, tile: 0.8 }),
    grate: psxMaterial({ map: tex.grate, tile: [0.9, 0.4], wet: true }),
    manhole: psxMaterial({ map: tex.manhole, wet: true }),
    timetable: psxMaterial({ map: tex.timetable, tile: [0.9, 1.2] }),
    stripes: psxMaterial({ map: tex.stripes, tile: [0.6, 0.3] }),
    grille: psxMaterial({ map: tex.grille, tile: 0.3 }),
    backboard: psxMaterial({ map: tex.backboard, tile: [1.8, 1.05] }),
    fascia: psxMaterial({ map: tex.fascia, tile: [2, 0.8] }),
    /** Fine wire, as on a shopping cart or a basketball net. */
    wireMesh: psxMaterial({ map: t.chainLink, alphaTest: 0.5, tile: 0.3, side: DoubleSide, twoSided: true }),
    /** A goal's net: coarser than chain-link. */
    net: psxMaterial({ map: t.chainLink, alphaTest: 0.5, tile: 0.6, side: DoubleSide, twoSided: true }),
    /** Painted wood gone grey: picket fences, a goal's posts. */
    whiteWood: psxMaterial({ map: t.whitePaint, tile: 1, color: '#a8a49a' }),
    /** Enamelled white, such as an ice chest or a pump. */
    appliance: psxMaterial({ map: t.whitePaint, tile: 1, color: '#b0ada4', wet: true }),
    /**
     * Traffic-cone plastic, faded by the sun: halfway between the hydrant's red (#8a2a24) and
     * the sodium lamps' orange (#ff9a3c), as DESIGN §4 has no orange paint of its own (D35).
     */
    coneOrange: psxMaterial({ map: t.metal, color: '#c46230' }),
    /** An air-conditioner's beige case. */
    beigeMetal: psxMaterial({ map: t.whitePaint, tile: 1, color: '#9c9686' }),
    /** The water tower's weathered paint. */
    tankPaint: psxMaterial({ map: t.metal, tile: 2, color: '#c0c4c4', wet: true }),
    rope: psxMaterial({ color: '#8a8478' }),
    /** A satellite dish's open bowl, seen from either side. */
    dishMetal: psxMaterial({ map: t.metal, tile: 1, color: '#c0c2c0', side: DoubleSide, twoSided: true }),
    stopFace: psxMaterial({ map: words('stop') }),
    noParking: psxMaterial({ map: words('noParking'), tile: [0.5, 0.25] }),
    busStop: psxMaterial({ map: words('busStop'), tile: [0.6, 0.15] }),
    iceDoor: psxMaterial({ map: words('ice'), tile: [1.1, 0.5] }),
    bladeMain: psxMaterial({ map: labelTexture('MAIN ST', BLADE), tile: BLADE_SIZE }),
    bladeElm: psxMaterial({ map: labelTexture('ELM ST', BLADE), tile: BLADE_SIZE }),
    roomPaint: psxMaterial({ map: t.whitePaint, tile: 1, color: '#a09c90', interior: true }),
    curtain: psxMaterial({ map: tex.folds, tile: [0.3, 2], color: BED_SHEETS, interior: true }),
    keyboard: psxMaterial({ map: tex.keys, tile: [0.45, 0.16], interior: true }),
    landscape: psxMaterial({ map: tex.landscape, tile: [0.52, 0.37], interior: true }),
    mugs: ['#b0ada4', '#7a3438', '#3e4a56'].map(room),
    books: BOOK_COLOURS.map(room),
  };
}

export type PropMaterials = ReturnType<typeof createPropMaterials>;

/**
 * Glowing parts. Each call makes a new material: a glowing material can't be shared, or every
 * surface using it would glow together. The dark base means mostly the glow shows.
 */
export const propGlow = {
  /** A bulb, a globe or a lamp head lit by its own light. */
  lamp: (): ShaderMaterial => psxMaterial({ color: '#202020' }),
  /** A fluorescent tube's diffuser. */
  tube: (): ShaderMaterial => psxMaterial({ color: '#202020' }),
  /** Lit from behind: only the texture's glow shows. */
  backlit: (map: Texture, interior = false): ShaderMaterial => psxMaterial({ map, color: '#000000', interior }),
  /** A lamp's shade: its own colour, and the glow of the bulb inside. */
  shade: (): ShaderMaterial => psxMaterial({ color: '#b0a284', interior: true }),
};
