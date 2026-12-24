import { CANOPY_TUBES_X, gasCanopy, gasPump, iceMachine, vendingMachine } from './gas';
import { bed, chair, desk, nightstand } from './furniture';
import { bush, log, pine, rock, stump } from './nature';
import { bleachers, climbingFrame, gazebo, goalposts, picnicTable, slide, swings } from './park';
import type { PropLight, PropSpec } from './prop';
import { books, crtMonitor, curtains, dresser, keyboard, litLamp, litTv, mug, pcTower, pictureFrame, radiator } from './room';
import { cobraLamp, flagpole, globeLamp, noParkingSign, porchLight, stopSign, streetSign, waterTower } from './signs';
import {
  barrier,
  bench,
  busShelter,
  cone,
  dumpster,
  hydrant,
  litterBin,
  mailbox,
  manhole,
  newspaperBox,
  parkingMeter,
  payphone,
  phoneBooth,
  shoppingCart,
  stormDrain,
  utilityBox,
  wheelieBin,
} from './street';
import { pickup, sedan, suv, van } from './vehicles';
import { acUnit, downpipe, fireEscape, satelliteDish, vent } from './walls';
import { basketballHoop, chainLinkFence, hedge, mailboxPost, picketFence, woodFence } from './yard';

/**
 * Every prop in the town (step 2.4, DESIGN §8 and §14), by id. A prop with a `model` uses the
 * imported model when its pack is downloaded, and its procedural build otherwise.
 */

const size = (width: number, height: number, length: number) => ({ width, height, length });

/** A room light that glows on its own part, such as a lamp's shade or a TV's screen. */
const roomLight = (at: PropLight['at'], colour: PropLight['colour'], strength: number, range: number): PropLight => ({
  at,
  kind: 'bulb',
  range,
  colour,
  strength,
  by: 'interior',
  interior: true,
});

export const PROPS = {
  // The street (DESIGN §8's mid props).
  hydrant: { name: 'Hydrant', family: 'street', placement: 'outdoor', size: size(0.5, 0.86, 0.5), build: hydrant },
  cone: { name: 'Cone', family: 'street', placement: 'outdoor', size: size(0.4, 0.73, 0.4), build: cone },
  'parking-meter': { name: 'Parking meter', family: 'street', placement: 'outdoor', size: size(0.26, 1.46, 0.22), build: parkingMeter },
  'litter-bin': { name: 'Litter bin', family: 'street', placement: 'outdoor', size: size(0.62, 0.99, 0.62), build: litterBin },
  'wheelie-bin': { name: 'Wheelie bin', family: 'street', placement: 'outdoor', size: size(0.62, 1.05, 0.8), build: wheelieBin },
  'newspaper-box': { name: 'Newspaper box', family: 'street', placement: 'outdoor', size: size(0.46, 1.0, 0.44), build: newspaperBox },
  mailbox: { name: 'Mailbox', family: 'street', placement: 'outdoor', size: size(0.52, 1.24, 0.58), build: mailbox },
  manhole: { name: 'Manhole', family: 'street', placement: 'outdoor', size: size(0.74, 0.03, 0.74), build: manhole },
  'storm-drain': { name: 'Storm drain', family: 'street', placement: 'outdoor', size: size(0.92, 0.03, 0.42), build: stormDrain },
  bench: { name: 'Bench', family: 'street', placement: 'outdoor', size: size(1.82, 0.9, 0.56), build: bench },
  barrier: { name: 'Barrier', family: 'street', placement: 'outdoor', size: size(1.26, 1.04, 0.62), build: barrier },
  'utility-box': { name: 'Utility box', family: 'street', placement: 'outdoor', size: size(0.96, 1.35, 0.62), build: utilityBox },
  'shopping-cart': { name: 'Shopping cart', family: 'street', placement: 'outdoor', size: size(0.62, 1.04, 0.92), build: shoppingCart },
  payphone: { name: 'Payphone', family: 'street', placement: 'outdoor', size: size(0.52, 1.9, 0.4), build: payphone },
  'phone-booth': {
    name: 'Phone booth',
    family: 'street',
    placement: 'outdoor',
    size: size(1.02, 2.42, 1.02),
    build: phoneBooth,
    lights: [{ at: [0, 2.1, 0], kind: 'sign', range: 3.5, colour: 'fluorescent', strength: 0.5, by: 'signs', glowScale: 1.2 }],
  },
  dumpster: { name: 'Dumpster', family: 'street', placement: 'outdoor', size: size(2.0, 1.7, 1.2), build: dumpster },
  'bus-shelter': { name: 'Bus shelter', family: 'street', placement: 'outdoor', size: size(3.62, 2.7, 1.62), build: busShelter },

  // Signs, lamps and things on poles.
  'street-sign': { name: 'Street sign', family: 'signs', placement: 'outdoor', size: size(0.92, 2.96, 0.92), build: streetSign },
  'stop-sign': { name: 'Stop sign', family: 'signs', placement: 'outdoor', size: size(0.6, 2.42, 0.14), build: stopSign },
  'no-parking-sign': { name: 'No parking sign', family: 'signs', placement: 'outdoor', size: size(0.52, 2.32, 0.1), build: noParkingSign },
  'cobra-lamp': {
    name: 'Cobra lamp',
    family: 'signs',
    placement: 'outdoor',
    size: size(0.62, 6.22, 2.08),
    build: cobraLamp,
    lights: [{ at: [0, 5.4, 0.95], kind: 'streetlight', range: 17, colour: 'lamp', strength: 2.1, by: 'lamp', glowScale: 0.75 }],
  },
  'globe-lamp': {
    name: 'Globe lamp',
    family: 'signs',
    placement: 'outdoor',
    size: size(0.46, 4.04, 0.46),
    build: globeLamp,
    // A pool about 6 m across round its foot, darkness between it and the next (DESIGN §5; step 4.5).
    lights: [{ at: [0, 3.8, 0], kind: 'bulb', range: 10, colour: 'incandescent', strength: 2, by: 'lamp' }],
  },
  flagpole: { name: 'Flagpole', family: 'signs', placement: 'outdoor', size: size(0.62, 9.2, 0.62), build: flagpole },

  // On walls and roofs.
  'fire-escape': { name: 'Fire escape', family: 'walls', placement: 'outdoor', size: size(3.04, 5.22, 1.26), build: fireEscape, rest: 'wall', mount: 2.2 },
  'ac-unit': { name: 'AC unit', family: 'walls', placement: 'outdoor', size: size(0.68, 0.48, 0.64), build: acUnit, rest: 'wall', mount: 1.5 },
  downpipe: { name: 'Downpipe', family: 'walls', placement: 'outdoor', size: size(0.3, 6.34, 0.3), build: downpipe, rest: 'wall', mount: 0 },
  vent: { name: 'Vent', family: 'walls', placement: 'outdoor', size: size(0.62, 0.5, 0.42), build: vent, rest: 'wall', mount: 2.4 },
  'satellite-dish': { name: 'Satellite dish', family: 'walls', placement: 'outdoor', size: size(0.8, 0.85, 0.8), build: satelliteDish, rest: 'wall', mount: 2.6 },
  'porch-light': {
    name: 'Porch light',
    family: 'walls',
    placement: 'outdoor',
    size: size(0.22, 0.32, 0.2),
    build: porchLight,
    rest: 'wall',
    mount: 2.2,
    lights: [{ at: [0, 0.15, 0.25], kind: 'porch', range: 6, colour: 'incandescent', strength: 0.7, by: 'lamp' }],
  },

  // Yards.
  'chain-link-fence': { name: 'Chain-link fence', family: 'yard', placement: 'outdoor', size: size(4.08, 1.86, 0.1), build: chainLinkFence },
  'picket-fence': { name: 'Picket fence', family: 'yard', placement: 'outdoor', size: size(4.02, 1.06, 0.14), build: picketFence },
  'wood-fence': { name: 'Wood fence', family: 'yard', placement: 'outdoor', size: size(4.02, 1.86, 0.18), build: woodFence },
  hedge: { name: 'Hedge', family: 'yard', placement: 'outdoor', size: size(3.16, 1.22, 0.98), build: hedge },
  'mailbox-post': { name: 'Mailbox post', family: 'yard', placement: 'outdoor', size: size(0.26, 1.32, 0.52), build: mailboxPost },
  'basketball-hoop': { name: 'Basketball hoop', family: 'yard', placement: 'outdoor', size: size(1.82, 3.97, 1.32), build: basketballHoop },

  // The playground, the park and the field.
  swings: { name: 'Swings', family: 'park', placement: 'outdoor', size: size(3.72, 2.44, 1.9), build: swings },
  slide: { name: 'Slide', family: 'park', placement: 'outdoor', size: size(0.72, 2.16, 3.46), build: slide },
  'climbing-frame': { name: 'Climbing frame', family: 'park', placement: 'outdoor', size: size(2.06, 2.02, 2.06), build: climbingFrame },
  'picnic-table': { name: 'Picnic table', family: 'park', placement: 'outdoor', size: size(1.82, 0.78, 1.5), build: picnicTable },
  gazebo: { name: 'Gazebo', family: 'park', placement: 'outdoor', size: size(4.7, 4.05, 5.08), build: gazebo },
  bleachers: { name: 'Bleachers', family: 'park', placement: 'outdoor', size: size(6.02, 2.06, 3.26), build: bleachers },
  goalposts: { name: 'Goalposts', family: 'park', placement: 'outdoor', size: size(7.46, 2.45, 1.62), build: goalposts },

  // The gas station.
  'gas-pump': { name: 'Gas pump', family: 'gas', placement: 'outdoor', size: size(2.42, 1.96, 1.02), build: gasPump },
  'gas-canopy': {
    name: 'Gas canopy',
    family: 'gas',
    placement: 'outdoor',
    size: size(12.02, 5.62, 8.02),
    build: gasCanopy,
    lights: CANOPY_TUBES_X.map((x) => ({
      at: [x, 4.5, 0] as const,
      kind: 'tube' as const,
      range: 12,
      colour: 'fluorescent' as const,
      strength: 1,
      by: 'lamp' as const,
    })),
  },
  'ice-machine': { name: 'Ice machine', family: 'gas', placement: 'outdoor', size: size(1.56, 1.26, 0.86), build: iceMachine },
  'vending-machine': {
    name: 'Vending machine',
    family: 'gas',
    placement: 'outdoor',
    size: size(0.92, 1.82, 0.84),
    build: vendingMachine,
    lights: [{ at: [0, 1.1, 0.7], kind: 'sign', range: 3.5, colour: 'fluorescent', strength: 0.6, by: 'signs', glowScale: 1.1 }],
  },

  // A room in the motel or the apartments.
  bed: { name: 'Bed', family: 'room', placement: 'interior', size: size(0.96, 0.82, 2.02), build: bed, model: 'bed' },
  nightstand: { name: 'Nightstand', family: 'room', placement: 'interior', size: size(0.46, 0.56, 0.46), build: nightstand, model: 'nightstand' },
  dresser: { name: 'Dresser', family: 'room', placement: 'interior', size: size(1.02, 0.82, 0.54), build: dresser },
  desk: { name: 'Desk', family: 'room', placement: 'interior', size: size(1.22, 0.76, 0.62), build: desk, model: 'desk' },
  chair: { name: 'Chair', family: 'room', placement: 'interior', size: size(0.46, 0.92, 0.46), build: chair, model: 'chair' },
  radiator: { name: 'Radiator', family: 'room', placement: 'interior', size: size(0.86, 0.65, 0.16), build: radiator },
  curtains: { name: 'Curtains', family: 'room', placement: 'interior', size: size(1.72, 1.98, 0.08), build: curtains, rest: 'wall', mount: 0.45 },
  'picture-frame': { name: 'Picture frame', family: 'room', placement: 'interior', size: size(0.62, 0.46, 0.04), build: pictureFrame, rest: 'wall', mount: 1.25 },
  'crt-tv': {
    name: 'CRT TV',
    family: 'room',
    placement: 'interior',
    size: size(0.62, 0.52, 0.54),
    build: litTv,
    model: 'crt-tv',
    rest: 'table',
    lights: [roomLight([0, 0.25, 0.45], 'crt', 0.5, 3)],
  },
  'crt-monitor': {
    name: 'CRT monitor',
    family: 'room',
    placement: 'interior',
    size: size(0.42, 0.4, 0.78),
    build: crtMonitor,
    rest: 'table',
    lights: [roomLight([0, 0.2, 0.4], 'crt', 0.4, 2.5)],
  },
  'pc-tower': { name: 'PC', family: 'room', placement: 'interior', size: size(0.2, 0.43, 0.46), build: pcTower, rest: 'table' },
  keyboard: { name: 'Keyboard', family: 'room', placement: 'interior', size: size(0.46, 0.035, 0.17), build: keyboard, rest: 'table' },
  mug: { name: 'Mug', family: 'room', placement: 'interior', size: size(0.13, 0.1, 0.09), build: mug, rest: 'table' },
  books: { name: 'Books', family: 'room', placement: 'interior', size: size(0.31, 0.26, 0.19), build: books, rest: 'table' },
  'table-lamp': {
    name: 'Table lamp',
    family: 'room',
    placement: 'interior',
    size: size(0.32, 0.52, 0.32),
    build: litLamp,
    model: 'table-lamp',
    rest: 'table',
    lights: [{ ...roomLight([0, 0.38, 0], 'incandescent', 0.9, 4), glowScale: 0.8 }],
  },

  // Nature, for the forest, the trail and the overlook.
  rock: { name: 'Rock', family: 'nature', placement: 'outdoor', size: size(1.6, 0.75, 1.9), build: rock, model: 'rock' },
  log: { name: 'Log', family: 'nature', placement: 'outdoor', size: size(3.02, 0.42, 0.42), build: log },
  stump: { name: 'Stump', family: 'nature', placement: 'outdoor', size: size(0.58, 0.52, 0.58), build: stump },
  bush: { name: 'Bush', family: 'nature', placement: 'outdoor', size: size(1.22, 0.92, 1.22), build: bush, model: 'bush' },
  pine: { name: 'Pine', family: 'nature', placement: 'outdoor', size: size(5.52, 11.02, 4.8), build: pine, model: 'pine' },

  // Parked cars (DESIGN §11).
  sedan: { name: 'Saloon', family: 'cars', placement: 'outdoor', size: size(1.96, 1.48, 4.32), build: (m) => sedan(m), model: 'car-sedan' },
  suv: { name: 'SUV', family: 'cars', placement: 'outdoor', size: size(2.02, 1.76, 4.52), build: (m) => suv(m), model: 'car-suv' },
  van: { name: 'Van', family: 'cars', placement: 'outdoor', size: size(2.06, 2.02, 4.82), build: (m) => van(m), model: 'car-van' },
  pickup: { name: 'Pickup', family: 'cars', placement: 'outdoor', size: size(2.06, 1.76, 5.02), build: (m) => pickup(m), model: 'car-pickup' },

  // The one landmark seen from all over town.
  'water-tower': { name: 'Water tower', family: 'landmark', placement: 'outdoor', size: size(9.0, 27, 9.0), build: waterTower },
} satisfies Record<string, PropSpec>;

export type PropId = keyof typeof PROPS;
export const PROP_IDS = Object.keys(PROPS) as PropId[];

export function propSpec(id: PropId): PropSpec {
  return PROPS[id];
}
