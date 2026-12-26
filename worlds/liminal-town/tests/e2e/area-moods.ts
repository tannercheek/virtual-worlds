import type { Params } from '../../src/state/params';
import amberDuskRain from '../../presets/moods/amber-dusk-rain.json' with { type: 'json' };
import coldSnow from '../../presets/moods/cold-snow.json' with { type: 'json' };
import rainLate from '../../presets/moods/rain-late.json' with { type: 'json' };
import sodiumNight from '../../presets/moods/sodium-night.json' with { type: 'json' };
import whiteFog from '../../presets/moods/white-fog.json' with { type: 'json' };

/** The four moods every area's shots are checked and shown in (PLAN Phase 4). */
export const AREA_MOODS: Record<string, Partial<Params>> = {
  'Sodium night': sodiumNight.values as Partial<Params>,
  'White fog': whiteFog.values as Partial<Params>,
  'Rain, late': rainLate.values as Partial<Params>,
  'Cold snow': coldSnow.values as Partial<Params>,
};

/** The shots step 4.1 adds to downtown. */
export const NEW_DOWNTOWN_SHOTS = ['laundromat-window', 'closed-bank', 'hall-on-elm', 'car-park', 'back-alley'];

/** The laundromat's three shots from inside: step 4.1's, and the two step 7.7 adds. */
export const LAUNDROMAT_SHOTS = ['laundromat-window', 'laundromat-washers', 'laundromat-dryers'];

/** The three must-have shots step 4.2 adds for the gas station (DESIGN §14). */
export const GAS_STATION_SHOTS = ['gas-canopy-across-route-9', 'gas-payphone', 'gas-route-9-leaving-town'];

/** The store's three shots from inside (step 7.8). */
export const GAS_STORE_SHOTS = ['gas-store-window', 'gas-store-coolers', 'gas-store-counter'];

/** The three must-have shots step 4.3 adds for the motel (DESIGN §14). */
export const MOTEL_SHOTS = ['motel-vacancy-over-lot', 'motel-walkway-of-doors', 'motel-from-the-bed'];

/** The three must-have shots step 4.4 adds for the apartment blocks (DESIGN §14). */
export const APARTMENT_SHOTS = ['apartments-high-window', 'apartments-crt-desk', 'apartments-playground'];

/** The three must-have shots step 4.5 adds for the park (DESIGN §14). */
export const PARK_SHOTS = ['park-bench-by-the-pond', 'park-gazebo-in-fog', 'park-path-into-the-trees'];

/** The three must-have shots step 4.6 adds for the suburbs (DESIGN §14). */
export const SUBURBS_SHOTS = ['suburbs-end-of-the-cul-de-sac', 'suburbs-front-yard-with-hoop', 'suburbs-main-st-houses-in-fog'];

/** The three must-have shots step 4.7 adds for the school (DESIGN §14). */
export const SCHOOL_SHOTS = ['school-empty-lot-and-flagpole', 'school-bleachers-and-field-in-fog', 'school-bus-shelter-on-elm'];

/** The school's four shots from inside (step 7.9). */
export const SCHOOL_HALL_SHOTS = ['school-hallway', 'school-front-doors', 'school-locker-left-open', 'school-empty-classroom'];

/** The three must-have shots step 4.8 adds for the forest (DESIGN §14). */
export const FOREST_SHOTS = ['forest-trail-into-fog', 'forest-lone-bench', 'forest-power-line-cut'];

/** The three must-have shots step 4.9 adds for the lakeside overlook (DESIGN §14). */
export const LAKESIDE_SHOTS = ['lakeside-overlook-with-car', 'lakeside-lake-and-mountains', 'lakeside-lake-rd-through-pines'];

/** DESIGN §14's leanings for the overlook: amber dusk rain (ref 2) or white fog. */
export const LAKESIDE_LOOKS: Record<string, Partial<Params>> = {
  'Amber dusk rain': amberDuskRain.values as Partial<Params>,
  'White fog': whiteFog.values as Partial<Params>,
};
