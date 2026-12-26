// Must come first: it turns off three.js colour management before any colour is made.
import { TownRenderer, RENDER_HEIGHTS, type RenderHeight, type Size } from './engine/renderer';
import { FlyCamera } from './engine/camera';
import { CAMERA_MOVES, movedView, type CameraMove, type ShotMove } from './engine/camera-move';
import { CameraRoom, nearCorner } from './engine/camera-room';
import {
  ANIM_STEPS,
  FRAME_RATES,
  frameAt,
  frameCount,
  heldT01,
  type AnimStep,
  type FrameRate,
} from './engine/clock';
import { psxGlobals } from './engine/psx-material';
import '@fontsource/archivo/latin-400.css';
import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import './ui/style.css';
import { mountPresetsRow } from './ui/presets-row';
import { mountShots } from './ui/shots';
import { Mesh, PerspectiveCamera, Vector3, type Scene } from 'three';
import { BUILTIN_SHOTS, type Mood, type Shot } from './engine/io';
import type { MapArea } from './engine/map-camera';
import type { Picture } from './engine/png';
import type { LightRegistry } from './engine/lights';
import type { PostSettings } from './engine/post';
import { applyMood, snapshot, type Pasted } from './state/moods';
import { defaultParams, type ParamKey, type Params } from './state/params';
import { mountExportButtons } from './ui/export-buttons';
import { mountHud } from './ui/hud';
import { listenForKeys } from './ui/keys';
import { mountMoods } from './ui/moods';
import { mountMoveNote } from './ui/move-note';
import { mountFoldAll } from './ui/fold-all';
import { mountFrameGuides } from './ui/frame-guides';
import { mountPanel } from './ui/panel';
import { mountPerson } from './ui/person';
import { mountSettingsCopy } from './ui/settings-copy';
import { createThumbnails } from './ui/thumbnails';
import { mountTownMap } from './ui/town-map';
import { mountWalkMode } from './ui/walk-mode';
import { Transport } from './ui/transport';
import { version as appVersion } from '../package.json';
import { personFrom, personOf, personParams } from './state/person';
import { loadModels } from './world/assets/loader';
import { loadPeople } from './world/assets/people';
import type { Models } from './world/assets/models';
import { landingAt } from './world/landing';
import { loadTextures } from './world/textures';
import type { Swing } from './world/door-swing';
import { createTown } from './world/town';
import { Walker, type WalkableTown } from './world/walking';

declare global {
  interface Window {
    /** Lets the browser tests drive the app. Only exists in `vite dev`. */
    __town?: {
      renderer: TownRenderer;
      psxGlobals: typeof psxGlobals;
      fly: FlyCamera;
      lights: LightRegistry;
      models: Models;
      params: Params;
      scene: Scene;
      transport: Transport;
      walkable: WalkableTown;
      walker: Walker;
      /** Draws the preview's frame at `t01`, exactly as the preview would. */
      drawAt: (t01: number, doors?: readonly Swing[]) => void;
      /** Shows `params` in the panel, after a test changed them directly. */
      sync: () => void;
    };
  }
}

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`The page is missing its "${id}" element.`);
  return found;
}

const view = element('view', HTMLDivElement);
const params = defaultParams();
const [textures, models, people] = await Promise.all([loadTextures(), loadModels(), loadPeople()]);
const town = createTown(textures, params, { models, people });
const camera = new PerspectiveCamera(params.fov, 16 / 9, 0.1, 700);
// Where the still view is: the camera itself, except while a camera move carries it about.
let eye = camera.position;
const renderer = new TownRenderer({
  canvas: element('screen', HTMLCanvasElement),
  view,
  scene: town.scene,
  camera,
  update: (t01) => town.update(t01, camera, eye),
});
const fly = new FlyCamera(camera, view);
const walker = new Walker(town.walkable);
// The prototype opened on its first shot.
const [firstShot] = BUILTIN_SHOTS;
if (firstShot) {
  fly.setView(firstShot);
  params.fov = firstShot.fov;
}
const transport = new Transport(element('stage', HTMLElement), params);
const hud = mountHud(view, { stats: renderer.stats, lights: town.lights.inUse });

function post(settings: Params): PostSettings {
  const { bits, dither, grain, vignette, sat, contrast, bright, lift } = settings;
  return { bits, dither, grain, vignette, sat, contrast, bright, lift };
}

const frameRate = (): FrameRate =>
  FRAME_RATES.find((rate) => rate === params.fps) ?? FRAME_RATES[0];

const animStep = (): AnimStep =>
  ANIM_STEPS.find((step) => step === params.animStep) ?? ANIM_STEPS[0];

const cameraMove = (): CameraMove => ({
  kind: CAMERA_MOVES.find(({ kind }) => kind === params.camMove)?.kind ?? 'off',
  amount: params.camAmt,
  cycles: params.camCycles,
});

/** The panel's move as a shot keeps it: nothing at all for a still camera. */
function shotMove(): ShotMove | undefined {
  const { kind, ...rest } = cameraMove();
  return kind === 'off' ? undefined : { kind, ...rest };
}

const cameraRoom = new CameraRoom(town.surroundings);
const stillEye = new Vector3();
/** How much of the camera move there's room for here, from 0 to 1. */
let moveShare = 1;

/**
 * Draws with the camera carried along its move, then puts it back where the owner left it, so
 * flying, saving a view and naming a file never see the move (step 7.2).
 */
function drawMoved(t01: number, draw: () => void): void {
  const move = cameraMove();
  moveShare = 1;
  if (move.kind === 'off' || move.amount === 0) {
    draw();
    return;
  }
  const still = fly.getView();
  const amount = cameraRoom.fit(still, move, nearCorner(camera));
  moveShare = amount / move.amount;
  eye = stillEye.set(...still.p);
  fly.setView(movedView(still, { ...move, amount }, t01));
  try {
    draw();
  } finally {
    fly.setView(still);
    eye = camera.position;
  }
}

/**
 * Real time stops here. The renderer is only told the place in the loop. The preview, stills
 * and exports all draw through this, so holding time here holds everything that moves.
 *
 * Doors standing open for someone walking stay as they are for a still or a whole loop, so it
 * shows what the preview did. Flying, they're shut, as every shot was framed.
 */
function drawAt(t01: number, doors: readonly Swing[] = fly.legs ? walker.doors.ajar : []): void {
  const frames = frameCount(params.loop, frameRate());
  const held = heldT01(t01, frames, animStep());
  renderer.post.apply(post(params));
  drawMoved(held, () => town.doors.during(doors, () => renderer.render(held, frameAt(held, frames))));
}

// After a long gap, such as a hidden tab, the preview picks up near where it stopped.
const LONGEST_STEP_SECONDS = 0.1;
let lastTick: number | undefined;

function tick(now: number): void {
  requestAnimationFrame(tick);
  // Exporting draws its own frames, and the map covers the picture. The preview picks up
  // where it was afterwards.
  if (exporting.busy || townMap.isOpen) {
    lastTick = now;
    return;
  }
  // Only the browser's frame times are compared. The first one can be earlier than a clock
  // reading taken at startup, which would make time run backwards.
  const step = (now - (lastTick ?? now)) / 1000;
  lastTick = now;
  const seconds = Math.min(step, LONGEST_STEP_SECONDS);
  transport.advance(seconds);
  fly.step(seconds);
  walkMode.preview(seconds, () => drawAt(transport.t01, walker.doors.ajar));
  hud.frame(now);
  moveNote.show(moveShare);
}

// Draws once straight away, so the picture never starts blank.
drawAt(transport.t01);
// How long the town took to appear (SPEC §8): the performance report reads it.
performance.mark('liminal-first-frame');

const rail = element('rail', HTMLElement);
// Before the save buttons, which join the end of the bar.
mountFrameGuides(transport.bar, view, element('screen', HTMLCanvasElement));
const exporting = mountExportButtons({
  transport,
  view,
  rail,
  params,
  source: { draw: (t01) => drawAt(t01), read: () => renderer.read() },
  t01: () => transport.t01,
  snapshot: () => snapshot(params, fly.getView()),
  cameraView: () => fly.getView(),
});
requestAnimationFrame(tick);

const isRenderHeight = (value: number): value is RenderHeight =>
  RENDER_HEIGHTS.some((height) => height === value);

// Thumbnails are drawn at the smallest size, then halved (ui/thumbnails.ts).
const THUMBNAIL_HEIGHT: RenderHeight = 216;

/**
 * Draws a shot's thumbnail with the preview's own renderer, then puts everything back and
 * draws the preview again, all before the browser shows anything, so the preview never
 * flickers. Every setting starts from its default, so the picture is the same whatever the
 * panel is set to.
 */
function drawThumbnail(shot: Shot, mood: Mood | undefined): Picture {
  const kept = { ...params };
  const keptView = fly.getView();
  Object.assign(params, defaultParams(), { fov: shot.fov, ...personParams(personOf(shot)) });
  if (mood) applyMood(params, mood);
  fly.setView(shot);
  renderer.setRenderHeight(THUMBNAIL_HEIGHT);
  drawAt(0, []);
  const picture = renderer.read();
  Object.assign(params, kept);
  fly.setView(keptView);
  if (isRenderHeight(params.res)) renderer.setRenderHeight(params.res);
  drawAt(transport.t01);
  return picture;
}

/** The map is drawn in flat, even light with every lamp off, so it reads the same in any mood. */
const MAP_LIGHT: Partial<Params> = {
  ambientColor: '#a4a9ab',
  ambient: 1.25,
  moonColor: '#c8cbc9',
  moon: 0.45,
  mist: 0,
  lamp: 0,
  windows: 0,
  interior: 0,
  signs: 0,
};

/**
 * Draws the town from above for the map (step 7.4), then puts every setting back. Clutter and
 * the holiday stay as they're set, since building them again for each picture is slow.
 */
function drawFromAbove(area: MapArea, size: Size): Picture {
  const kept = { ...params };
  const { clutter, holiday } = kept;
  Object.assign(params, defaultParams(), MAP_LIGHT, { clutter, holiday });
  try {
    renderer.prepare(0, 0);
    town.showEverything();
    return renderer.readFromAbove(area, size);
  } finally {
    Object.assign(params, kept);
  }
}

/**
 * Changes when the town does: a new version of the app, an area added or rebuilt, or a model
 * pack put in or taken out. Thumbnails drawn of an older town are then drawn again.
 */
function townFingerprint(scene: Scene): string {
  let meshes = 0;
  let corners = 0;
  scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    meshes++;
    corners += object.geometry.getAttribute('position')?.count ?? 0;
  });
  return `${appVersion}/${meshes}/${corners}`;
}

// After the first frame, so nothing in the rail can delay the picture.
const shots = mountShots(rail, {
  fly,
  thumbnails: createThumbnails({
    draw: drawThumbnail,
    world: townFingerprint(town.scene),
    busy: () => exporting.busy,
  }),
  onPick: (shot, mood) => {
    params.fov = shot.fov;
    person.showOf(shot);
    // So is the camera's move: still unless the shot keeps one.
    params.camMove = shot.move?.kind ?? 'off';
    if (shot.move) Object.assign(params, { camAmt: shot.move.amount, camCycles: shot.move.cycles });
    panel.sync();
    if (mood) {
      params.mood = mood.id;
      moods.applyChosen();
    }
  },
  onMood: (mood) => {
    params.mood = mood.id;
    moods.applyChosen();
  },
  extras: () => ({
    person: personFrom(params),
    ...(params.mood !== '' ? { mood: params.mood } : {}),
    move: shotMove(),
  }),
});
mountFoldAll(rail);
const panel = mountPanel(rail, params, changed);
const moveNote = mountMoveNote(panel.section('Camera'));
const walkMode = mountWalkMode({
  section: panel.section('Camera'),
  hint: element('hint', HTMLElement),
  fly,
  walker,
  prepare: () => town.doors.prepare(),
  busy: () => exporting.busy,
});
const moods = mountMoods(panel, params, () => panel.sync());
mountPresetsRow(panel.section('Loop & export'));
mountSettingsCopy(rail, shots.buttons, () => snapshot(params, fly.getView()), paste);

/** Runs `look` with the camera where the picture on screen was drawn from, camera move and all. */
function asDrawn(look: () => void): void {
  drawMoved(heldT01(transport.t01, frameCount(params.loop, frameRate()), animStep()), () =>
    town.doors.during(fly.legs ? walker.doors.ajar : [], look),
  );
}

const person = mountPerson({
  params,
  panel,
  view,
  screen: element('screen', HTMLCanvasElement),
  root: town.surroundings.root,
  camera,
  asDrawn,
  busy: () => exporting.busy,
});

const townMap = mountTownMap({
  draw: drawFromAbove,
  shots: shots.shown,
  open: shots.open,
  land: (x, z) => {
    const view = fly.getView();
    // Clutter and decorations count here, unlike for a camera move: nobody lands in a dumpster.
    const { root } = town.surroundings;
    fly.setView({ ...view, ...landingAt(x, z, view.yaw, { root, ignore: new Set() }) });
  },
  here: () => fly.getView(),
  busy: () => exporting.busy,
});
listenForKeys(transport, hud, townMap, walkMode);

/** Settings that need more than a new value: the picture's size, the lens, the loop. */
function changed(key: ParamKey): void {
  if (key === 'res' && isRenderHeight(params.res)) renderer.setRenderHeight(params.res);
  if (key === 'fov') fly.setView({ ...fly.getView(), fov: params.fov });
  if (key === 'loop' || key === 'fps') transport.loopChanged();
  if (key === 'mood') moods.applyChosen();
  if (key === 'person' || key === 'personPose') person.changed(key);
  if (key === 'camMove' || key === 'camAmt' || key === 'camCycles') shots.moveChanged();
}

function paste({ values, camera: pastedCamera }: Pasted): void {
  Object.assign(params, values);
  if (pastedCamera) {
    fly.setView(pastedCamera);
    params.fov = pastedCamera.fov;
  }
  if (values.person !== undefined) person.pasted(values.personX !== undefined);
  for (const key of ['res', 'fov', 'loop', 'camMove'] as const) changed(key);
  moods.refresh();
  panel.sync();
}

if (import.meta.env.DEV) {
  window.__town = {
    renderer,
    psxGlobals,
    fly,
    lights: town.lights,
    models: town.models,
    params,
    scene: town.scene,
    transport,
    walkable: town.walkable,
    walker,
    drawAt,
    sync: () => {
      changed('res');
      changed('fov');
      changed('camMove');
      person.pasted(true);
      moods.refresh();
      panel.sync();
    },
  };
}
