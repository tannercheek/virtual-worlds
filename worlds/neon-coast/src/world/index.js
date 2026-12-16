// Builds the whole static world, in the prototype's order. The order matters: material ids
// follow creation order (three.js sorts opaque draws by them) and the seeded generators are shared.

import { buildArcade } from './arcade.js';
import { buildBar } from './bar.js';
import { flushStatic } from './batch.js';
import { buildBeach } from './beach.js';
import { flushBlobs } from './blobs.js';
import { parkCars } from './cars.js';
import { buildCauseway } from './causeway.js';
import { buildDowntown } from './downtown.js';
import { buildFan } from './fan.js';
import { garage } from './garage.js';
import { buildGlass } from './glass.js';
import { buildHill } from './hill.js';
import { buildHotels } from './hotels.js';
import { motel } from './motel.js';
import { flushPalms, plantPalms } from './palms.js';
import { buildPier } from './pier.js';
import { buildProps } from './props.js';
import { hotelRoom } from './room.js';
import { buildScreens } from './screens.js';
import { buildSearchlights } from './searchlights.js';
import { buildSky } from './sky.js';
import { buildStreets } from './streets.js';
import { buildTerrain } from './terrain.js';
import { makeTubes } from './tubes.js';
import { buildTraffic } from './traffic.js';
import { buildWater } from './water.js';
import { buildWeather } from './weather.js';
import { flushWindows } from './windows.js';

/** Call once, after bindWorld(). */
export function buildWorld(){
  makeTubes();
  buildHotels();
  hotelRoom();
  motel();
  buildArcade();
  buildBar();
  garage();
  buildDowntown();
  buildStreets();
  plantPalms();
  buildBeach();
  buildPier();
  buildHill();
  buildCauseway();
  parkCars();
  buildProps();
  buildTerrain(); flushStatic(); flushWindows(); flushPalms(); flushBlobs();
}

/**
 * The animated parts, each with its own per-frame update (called from render/frame.js). Call once, after
 * buildWorld() and buildHalos(), in this order: material ids follow creation order.
 */
export function buildAnimated(){
  buildTraffic();
  buildScreens();
  buildFan();
  buildGlass();
  buildSearchlights();
  buildSky();
  buildWater();
  buildWeather();
}
