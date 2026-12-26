import { Group, Scene, type Camera, type Object3D, type Vector3 } from 'three';
import { batchStatic } from '../engine/batch';
import { cycles } from '../engine/clock';
import { updateLightning } from '../engine/lightning';
import { LightRegistry } from '../engine/lights';
import { psxGlobals } from '../engine/psx-material';
import { leaveOutBeyondReach } from '../engine/reach';
import { createSky } from '../engine/sky';
import type { Surroundings } from '../engine/surfaces';
import { Water } from '../engine/water';
import { Weather } from '../engine/weather';
import type { Params } from '../state/params';
import type { ModelTemplates } from './assets/loader';
import type { PeopleModels } from './assets/people';
import { createModels, type Models } from './assets/models';
import { createClutterLayer } from './clutter';
import { createDecalMaterials, updateDecals } from './decals';
import { Doors } from './doors';
import { buildForest } from './forest';
import { createHolidayLayer } from './holiday/layer';
import { createMaterials } from './materials';
import { createPerson } from './person';
import { createPropMaterials, createProps } from './props';
import { LANDMARKS } from './layout';
import { buildRoads } from './roads';
import { glowDirectionAt } from './sky-areas';
import { buildTerrain } from './terrain';
import type { TextureSet } from './textures';
import { buildApartmentRoom, canSeeHome } from './zones/apartment-room';
import { apartmentsInReach, buildApartments } from './zones/apartments';
import { buildApartmentsClutter } from './zones/apartments-clutter';
import { buildDiner } from './zones/diner';
import { buildDowntown } from './zones/downtown';
import { buildDowntownClutter } from './zones/downtown-clutter';
import { buildCutPiece, buildForestTrail } from './zones/forest-area';
import { forestClutter } from './zones/forest-clutter';
import { CUT_PIECES, TRAIL_PIECE, pieceInReach } from './zones/forest-layout';
import { createFernMaterial } from './zones/forest-materials';
import { buildGasStation } from './zones/gas-station';
import { buildGasStationClutter } from './zones/gas-station-clutter';
import { buildLake } from './zones/lake';
import { buildLakeside } from './zones/lakeside';
import { buildLakesideClutter } from './zones/lakeside-clutter';
import { lakesideInReach } from './zones/lakeside-layout';
import { buildModelCheck } from './zones/model-check';
import { buildMotel } from './zones/motel';
import { buildMotelClutter } from './zones/motel-clutter';
import { buildPark, parkInReach } from './zones/park';
import { buildParkClutter } from './zones/park-clutter';
import { buildPropGallery } from './zones/prop-gallery';
import { buildSchool } from './zones/school';
import { buildSchoolHall } from './zones/school-hall';
import { canSeeHall } from './zones/school-hall-layout';
import { buildSchoolClutter } from './zones/school-clutter';
import { buildSuburbs, suburbsInReach } from './zones/suburbs';
import { buildSuburbsClutter } from './zones/suburbs-clutter';
import { buildWaterCheck } from './zones/water-check';
import type { WalkableTown } from './walking';
import type { ZoneContext } from './zones/zone';

/**
 * Downtown merges as one piece, not in §6.13's 64 m squares: it straddles x = 0 and z = 0, so
 * any squares cut it up and every material is drawn once per piece from a view over the whole
 * town. D44's 128 m squares still cut it in four; with the motel that broke 400 calls (D48).
 */
export const DOWNTOWN_CELL = Infinity;

/**
 * Roads merge in 128 m squares, as the land and forest do (D25), not §6.13's 64 m: from high
 * over the forest the roads' paint, kerbs and paving were drawn once per square (D48).
 */
export const ROAD_CELL = 128;

export interface Town {
  scene: Scene;
  lights: LightRegistry;
  /** Which models were imported, and the stand-ins for the rest. */
  models: Models;
  /**
   * Sets everything for this point in the loop. Call just before drawing each frame. `eye` is
   * where the shot's still view is, and decides which lights, areas and dry volumes are in use,
   * so nothing switches on or off while a camera move carries the camera about (step 7.2).
   */
  update: (t01: number, camera: Camera, eye?: Vector3) => void;
  /** What a camera move keeps clear of: the town itself, but not its clutter or decorations. */
  surroundings: Surroundings;
  /** What someone walking about stands on and bumps into (step 7.10). */
  walkable: WalkableTown;
  /** The doors that swing open for them. */
  doors: Doors;
  /**
   * Shows every area, however far off, until the next `update`. For the town map, which looks
   * at all of it at once (step 7.4).
   */
  showEverything: () => void;
}

export interface TownOptions {
  /** Merge what never moves (SPEC §6.13). Off only so a test can compare the two pictures. */
  batch?: boolean;
  /** The imported models (SPEC §6.14). Without them, every model uses its procedural stand-in. */
  models?: ModelTemplates;
  /** The person's models (step 7.5). Without them, the procedural figure stands in. */
  people?: PeopleModels;
}

/**
 * Builds the land, the roads, the forest and every area. `params` is read each frame, so
 * changing it changes the picture.
 */
export function createTown(
  textures: TextureSet,
  params: Params,
  { batch = true, models = new Map(), people }: TownOptions = {},
): Town {
  const scene = new Scene();
  const root = new Group();
  scene.add(root);
  const lights = new LightRegistry();
  const weather = new Weather();
  // Made first, so the water can mirror the sky's own colour.
  const sky = createSky();
  const water = new Water(textures.waterRipples, sky.color);
  const followers: ((t01: number, eye: Vector3) => void)[] = [];
  const materials = createMaterials(textures);
  // After the town's own materials, so those keep the order they're drawn in.
  const propMaterials = createPropMaterials(textures, materials);
  const placed = createModels(models, propMaterials);
  // Last of all, so every material before them keeps the order it's drawn in.
  const decals = createDecalMaterials();
  const base = {
    materials,
    models: placed,
    props: createProps(propMaterials, placed, lights, params),
    decals,
    textures,
    lights,
    weather,
    water,
    params,
    onFrame: (update: (t01: number, eye: Vector3) => void) => followers.push(update),
  };
  /** Builds one zone, then merges what never moves (SPEC §6.13), in squares of `cell` metres. */
  const build = (zone: (ctx: ZoneContext) => void, cell?: number): Group => {
    const group = new Group();
    // Named after its builder, such as `buildDowntown`, so a test can find it.
    group.name = zone.name;
    zone({ ...base, add: (...objects: Object3D[]) => group.add(...objects) });
    if (batch) batchStatic(group, cell);
    root.add(group);
    return group;
  };
  // The whole map first (SPEC §9), then the areas. Only the areas add lights.
  const land = build(buildTerrain);
  build(buildRoads, ROAD_CELL);
  build(buildForest);
  // The lake's water isn't merged: it's already in 256 m squares (D47).
  build(buildLake, Infinity);
  build(buildDowntownAndSchool, DOWNTOWN_CELL);
  build(buildDiner);
  build(buildGasStation);
  // The motel is small and full of materials: as one piece, each is drawn once (D48).
  build(buildMotel, Infinity);
  // The same for the apartment blocks: one piece, each material drawn once, and only drawn
  // where fog can't have taken all of it (D49).
  const apartments = build(buildApartments, Infinity);
  // The 4th-floor room is shut inside its block, so it's drawn only from in there (D49).
  const apartmentRoom = build(buildApartmentRoom, Infinity);
  // The school's hallway: one piece, drawn only from inside or from in front of its glass
  // doors, as the rest of the town sees nothing but brick (step 7.9, D77).
  const schoolHall = build(buildSchoolHall, Infinity);
  // The park the same: one piece, drawn only within reach of the fog (step 4.5).
  const park = build(buildPark, Infinity);
  // The suburbs the same (step 4.6).
  const suburbs = build(buildSuburbs, Infinity);
  // The forest's trail and cut (step 4.8): each piece merged as one and drawn only within reach
  // of the fog, as the park is. The cut is in four lengths, so from town the far ones aren't drawn.
  const trail = build(buildForestTrail, Infinity);
  const cutPieces = CUT_PIECES.map((piece) => {
    const group = build(buildCutPiece(piece), Infinity);
    group.name = `buildCutPiece-${piece.id}`;
    return { piece, group };
  });
  // The overlook (step 4.9): one piece, drawn only within reach of the fog, as the park is.
  const lakeside = build(buildLakeside, Infinity);
  build(buildModelCheck);
  build(buildPropGallery);
  build(buildWaterCheck);

  // Clutter last: it's rebuilt whenever its slider moves (DESIGN §8).
  const clutter = createClutterLayer(base, [buildDowntownClutter, buildGasStationClutter, buildMotelClutter, buildApartmentsClutter, buildParkClutter, buildSuburbsClutter, buildSchoolClutter, buildLakesideClutter], batch);
  clutter.update(params.clutter);
  root.add(clutter.group);
  // The forest's clutter is a layer of its own, so it's drawn only near the trail: merged with
  // the town's, it was drawn from everywhere, the view high over the forest included.
  const forestLayer = createClutterLayer(base, [forestClutter(createFernMaterial())], batch);
  forestLayer.group.name = 'forestClutter';
  forestLayer.update(params.clutter);
  root.add(forestLayer.group);
  // The holiday's decorations (step 6.1): empty while Holiday is Off.
  const holiday = createHolidayLayer(base);
  root.add(holiday.group);

  psxGlobals.uTower.value.set(...LANDMARKS.waterTower);
  psxGlobals.uMast.value.set(...LANDMARKS.radioMast);
  // The person (step 7.5), beside the town rather than in it: he isn't a wall to anything.
  const person = createPerson(people);
  scene.add(sky.mesh, weather.rain, weather.snow, person.mesh);
  // The pieces that come and go with a slider.
  const loose = [clutter.group, forestLayer.group, holiday.group];

  return {
    scene,
    lights,
    models: placed,
    surroundings: {
      root,
      // So that moving Clutter never changes a shot's camera move.
      ignore: new Set<Object3D>(loose),
    },
    walkable: { root, land, loose, fenceWire: textures.chainLink, water: water.material },
    doors: new Doors({ root, loose }, materials),
    showEverything: () => {
      for (const area of root.children) area.visible = true;
    },
    update: (t01, camera, eye = camera.position) => {
      applyParams(params);
      updateLightning(t01, params.loop, params.lightning);
      apartments.visible = apartmentsInReach(eye);
      apartmentRoom.visible = canSeeHome(eye);
      schoolHall.visible = canSeeHall(eye);
      park.visible = parkInReach(eye);
      suburbs.visible = suburbsInReach(eye);
      lakeside.visible = lakesideInReach(eye);
      trail.visible = pieceInReach(TRAIL_PIECE, eye);
      forestLayer.group.visible = trail.visible;
      for (const { piece, group } of cutPieces) group.visible = pieceInReach(piece, eye);
      // Before the lights update, so the clutter's own lights are in the choice.
      clutter.update(params.clutter);
      forestLayer.update(params.clutter);
      holiday.update(params.holiday, params.clutter);
      holiday.lookFrom(eye);
      person.update(t01, params, eye);
      updateDecals(decals, params);
      sky.color.set(params.skyColor);
      setGlowDirection(...glowDirectionAt(eye.x, eye.z));
      sky.setLoop(params.loop);
      sky.follow(camera);
      lights.update(t01, eye);
      for (const follow of followers) follow(t01, eye);
      weather.update(eye, params);
      water.update(params);
      // Last, once everything above has decided what's shown: what the fog takes anyway is
      // left out, wherever it is (D56).
      leaveOutBeyondReach(root, eye);
    },
  };
}

/**
 * The school is built into downtown's piece (D52): it shares most of downtown's materials, so
 * merged together each is drawn once for both. As a piece of its own, gated by distance like
 * the suburbs, it pushed the views from the gas station and the motel past 400 calls.
 */
function buildDowntownAndSchool(ctx: ZoneContext): void {
  buildDowntown(ctx);
  buildSchool(ctx);
}

/** Hands the settings to every PSX material through the shared values. */
function applyParams(params: Params): void {
  const g = psxGlobals;
  g.uSnap.value = params.snap;
  g.uAffine.value = params.affine;
  g.uFogColor.value.set(params.fogColor);
  g.uFogDensity.value = params.fog;
  g.uMist.value = params.mist;
  g.uMistHeight.value = params.mistHeight;
  g.uAmbient.value.set(params.ambientColor).multiplyScalar(params.ambient);
  g.uSunCol.value.set(params.moonColor).multiplyScalar(params.moon);
  // Two different whole numbers of gusts per loop, so the sway never looks like one sine.
  const slow = cycles(params.loop, 0.45);
  let fast = cycles(params.loop, 1.05);
  if (fast === slow) fast++;
  g.uWindK.value.set(slow, fast);
  g.uWind.value = params.wind * 1.6;
  g.uWet.value = params.wet;
  g.uLitFrac.value = params.windows;
  g.uSnowCover.value = params.snowCover;
  g.uHorizon.value.set(params.horizonColor);
  g.uGlow.value = params.horizonGlow;
}

/** The way the glow is strongest here (SPEC §6.6), as a flat direction (x east, z south). */
function setGlowDirection(x: number, z: number): void {
  const length = Math.hypot(x, z) || 1;
  psxGlobals.uGlowDir.value.set(x / length, z / length);
}
