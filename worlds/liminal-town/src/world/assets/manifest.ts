/**
 * Which CC0 models the town uses, and how each is made to fit (SPEC §6.14, §10). Plain data
 * with no imports: the build reads it too, to find the files and to bundle only those.
 */

/** Colour changes that make a pack's bright toy colours belong in the town (DESIGN §7). */
export interface Grade {
  /** Multiplies the saturation. */
  saturation: number;
  /** Multiplies the brightness. */
  value: number;
  /** Multiplies every colour, as a `#rrggbb` display value. Leave out for none. */
  tint?: string;
}

export interface Pack {
  /** The pack's name as its maker gives it. */
  name: string;
  /** Where the owner downloads it. */
  url: string;
  licence: 'CC0';
  /**
   * `<maker>/<pack>`: the folder under `assets/models/` it's unzipped into. A folder with the
   * maker's prefix, such as `kenney/kenney_car-kit`, is found too.
   */
  folder: string;
  grade: Grade;
}

export type PackId = 'kenney-car-kit' | 'kenney-furniture-kit' | 'kenney-nature-kit' | 'kenney-holiday-kit' | 'quaternius-modular-men';

export const PACKS: Readonly<Record<PackId, Pack>> = {
  'kenney-car-kit': {
    name: 'Kenney — Car Kit',
    url: 'https://kenney.nl/assets/car-kit',
    licence: 'CC0',
    folder: 'kenney/car-kit',
    grade: { saturation: 0.6, value: 0.85 },
  },
  'kenney-furniture-kit': {
    name: 'Kenney — Furniture Kit',
    url: 'https://kenney.nl/assets/furniture-kit',
    licence: 'CC0',
    folder: 'kenney/furniture-kit',
    // DESIGN §7's 0.85 left the wood and bedding brighter than anything else in a room.
    grade: { saturation: 0.5, value: 0.7 },
  },
  'kenney-nature-kit': {
    name: 'Kenney — Nature Kit',
    url: 'https://kenney.nl/assets/nature-kit',
    licence: 'CC0',
    folder: 'kenney/nature-kit',
    // DESIGN §7's default left near-white rocks and orange bark. These bring the rocks to the
    // concrete's grey and the bark to a grey-brown (DESIGN §4.3).
    grade: { saturation: 0.4, value: 0.5 },
  },
  'kenney-holiday-kit': {
    name: 'Kenney — Holiday Kit',
    url: 'https://kenney.nl/assets/holiday-kit',
    licence: 'CC0',
    folder: 'kenney/holiday-kit',
    // As the owner saw and chose them (SPEC §13, D62).
    grade: { saturation: 0.5, value: 0.6 },
  },
  // The person (step 7.5). Its models are in people-files.ts.
  'quaternius-modular-men': {
    name: 'Quaternius — Ultimate Modular Men',
    url: 'https://quaternius.com/packs/ultimatemodularcharacters.html',
    licence: 'CC0',
    folder: 'quaternius/ultimate-modular-men-feb-2022',
    // As the owner saw and chose him (SPEC §13, D70).
    grade: { saturation: 0.45, value: 0.6 },
  },
};

/** The procedural stand-ins, in `src/world/props/`. Every model names one. */
export type FallbackName =
  | 'sedan'
  | 'suv'
  | 'van'
  | 'pickup'
  | 'bed'
  | 'desk'
  | 'chair'
  | 'crtTv'
  | 'tableLamp'
  | 'nightstand'
  | 'rock'
  | 'bush'
  | 'pine'
  | 'smallTree'
  | 'lightStrand';

/**
 * The model's real size, in metres: east–west (`width`), up (`height`) and north–south
 * (`length`), once it's turned. Give one and the model keeps its proportions. Give more and
 * each is stretched to fit.
 */
export interface Size {
  width?: number;
  height?: number;
  length?: number;
}

export type Placement = 'outdoor' | 'interior';

export interface ModelEntry {
  id: string;
  pack: PackId;
  /** The file's name without its extension. The loader tries .glb, .gltf, .obj, then .fbx. */
  file: string;
  fallback: FallbackName;
  scale: Size;
  /** Outdoor models get wet and snowy. Interior ones take room lights and thinner fog. */
  placement: Placement;
  /** Turn about the vertical, in radians, so the model's front faces south (+z). */
  turn?: number;
  /** Changes to this model's pack grade. */
  grade?: Partial<Grade>;
  /** The texture is a palette of flat colour swatches, so it keeps its full size. */
  palette?: boolean;
  /**
   * Repaints the body in this colour (a `#rrggbb` display value, not graded): the most-used
   * strong colour on the model, which on Kenney's cars is the bodywork.
   */
  paint?: string;
  /** New colours for some of the model's own materials, by name. Not graded. */
  colors?: Readonly<Record<string, string>>;
}

/**
 * Kenney's leaves are bright teal. This takes them to about the pine needles' `#1e2a20`
 * (DESIGN §4.3): darker, and a tint that turns the teal green.
 */
const LEAVES: Partial<Grade> = { saturation: 0.5, value: 0.28, tint: '#c8e6b4' };

/** The bed's cover and sheets, shared with its procedural stand-in. */
export const BED_COVER = '#3e4a56';
export const BED_SHEETS = '#928a78';

/** The first models (step 2.3): a few cars, furniture for the interiors, and nature. */
export const MODELS: readonly ModelEntry[] = [
  // Cars: older, boxy shapes, about 4.3 × 1.8 × 1.45 m for a saloon (DESIGN §6, §11), in the
  // faded car paints (DESIGN §4.3). The saloon is the colour of the prototype's car.
  car('sedan', 'sedan', 'sedan', { width: 1.8, height: 1.45, length: 4.3 }, '#7a3438'),
  car('suv', 'suv', 'suv', { width: 1.85, height: 1.75, length: 4.5 }, '#5a6a5c'),
  car('van', 'van', 'van', { width: 1.9, height: 2.0, length: 4.8 }, '#3e4a56'),
  car('pickup', 'truck', 'pickup', { width: 1.9, height: 1.75, length: 5.0 }, '#6a6650'),

  // Furniture for the motel and apartment rooms (DESIGN §14).
  {
    ...furniture('bed', 'bedSingle', 'bed', { length: 2.0 }),
    // Kenney's bedding is pink. These are DESIGN §4.3's faded blue car paint and warm stucco.
    colors: { carpet: BED_COVER, carpetWhite: BED_SHEETS },
  },
  furniture('desk', 'desk', 'desk', { height: 0.75 }),
  furniture('chair', 'chair', 'chair', { height: 0.9 }),
  furniture('crt-tv', 'televisionVintage', 'crtTv', { width: 0.6 }),
  furniture('table-lamp', 'lampRoundTable', 'tableLamp', { height: 0.5 }),
  furniture('nightstand', 'cabinetBedDrawerTable', 'nightstand', { height: 0.55 }),

  // Nature for the forest, the trail and the overlook.
  // The procedural log and stump were preferred to Kenney's (SPEC §13, D31). Pines and bushes
  // can join the procedural ones for variety.
  nature('rock', 'stone_largeA', 'rock', { length: 1.6 }),
  { ...nature('bush', 'plant_bushDetailed', 'bush', { height: 0.9 }), grade: LEAVES },
  // The trunk is graded the same, which keeps it dark under the branches.
  { ...nature('pine', 'tree_pineTallA', 'pine', { height: 11 }), grade: LEAVES },

  // Christmas (step 6.1): the tree left at the kerb, and the string its bulbs are taken from.
  holiday('holiday-tree', 'tree', 'smallTree', { height: 1.6 }),
  holiday('holiday-lights', 'lights-colored', 'lightStrand', { width: 1.2 }),
];

function car(id: string, file: string, fallback: FallbackName, scale: Size, paint: string): ModelEntry {
  return { id: `car-${id}`, pack: 'kenney-car-kit', file, fallback, scale, placement: 'outdoor', palette: true, paint };
}

function furniture(id: string, file: string, fallback: FallbackName, scale: Size): ModelEntry {
  return { id, pack: 'kenney-furniture-kit', file, fallback, scale, placement: 'interior' };
}

function nature(id: string, file: string, fallback: FallbackName, scale: Size): ModelEntry {
  return { id, pack: 'kenney-nature-kit', file, fallback, scale, placement: 'outdoor' };
}

function holiday(id: string, file: string, fallback: FallbackName, scale: Size): ModelEntry {
  return { id, pack: 'kenney-holiday-kit', file, fallback, scale, placement: 'outdoor', palette: true };
}
