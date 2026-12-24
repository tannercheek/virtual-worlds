// Must come first: it turns off three.js colour management before any colour is made.
import { TownRenderer, RENDER_HEIGHTS, type RenderHeight } from './engine/renderer';
import { FlyCamera } from './engine/camera';
import { FRAME_RATES, frameAt, frameCount, type FrameRate } from './engine/clock';
import { psxGlobals } from './engine/psx-material';
import '@fontsource/archivo/latin-400.css';
import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import './ui/style.css';
import { mountPresetsRow } from './ui/presets-row';
import { mountShots } from './ui/shots';
import { Mesh, PerspectiveCamera, type Scene } from 'three';
import { BUILTIN_SHOTS, type Mood, type Shot } from './engine/io';
import type { Picture } from './engine/png';
import type { LightRegistry } from './engine/lights';
import type { PostSettings } from './engine/post';
import { applyMood, snapshot, type Pasted } from './state/moods';
import { defaultParams, type ParamKey, type Params } from './state/params';
import { mountExportButtons } from './ui/export-buttons';
import { mountHud } from './ui/hud';
import { listenForKeys } from './ui/keys';
import { mountMoods } from './ui/moods';
import { mountPanel } from './ui/panel';
import { mountSettingsCopy } from './ui/settings-copy';
import { createThumbnails } from './ui/thumbnails';
import { Transport } from './ui/transport';
import { version as appVersion } from '../package.json';
import { loadModels } from './world/assets/loader';
import type { Models } from './world/assets/models';
import { loadTextures } from './world/textures';
import { createTown } from './world/town';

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
      /** Draws the preview's frame at `t01`, exactly as the preview would. */
      drawAt: (t01: number) => void;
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
const [textures, models] = await Promise.all([loadTextures(), loadModels()]);
const town = createTown(textures, params, { models });
const camera = new PerspectiveCamera(params.fov, 16 / 9, 0.1, 700);
const renderer = new TownRenderer({
  canvas: element('screen', HTMLCanvasElement),
  view,
  scene: town.scene,
  camera,
  update: (t01) => town.update(t01, camera),
});
const fly = new FlyCamera(camera, view);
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

/** Real time stops here. The renderer is only told the place in the loop. */
function drawAt(t01: number): void {
  renderer.post.apply(post(params));
  renderer.render(t01, frameAt(t01, frameCount(params.loop, frameRate())));
}

// After a long gap, such as a hidden tab, the preview picks up near where it stopped.
const LONGEST_STEP_SECONDS = 0.1;
let lastTick: number | undefined;

function tick(now: number): void {
  requestAnimationFrame(tick);
  // Exporting draws its own frames. The preview picks up where it was afterwards.
  if (exporting.busy) {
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
  drawAt(transport.t01);
  hud.frame(now);
}

// Draws once straight away, so the picture never starts blank.
drawAt(transport.t01);
// How long the town took to appear (SPEC §8): the performance report reads it.
performance.mark('liminal-first-frame');

const rail = element('rail', HTMLElement);
const exporting = mountExportButtons({
  transport,
  view,
  rail,
  params,
  source: { draw: drawAt, read: () => renderer.read() },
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
  Object.assign(params, defaultParams(), { fov: shot.fov, figure: shot.figure ? 1 : 0 });
  if (mood) applyMood(params, mood);
  fly.setView(shot);
  renderer.setRenderHeight(THUMBNAIL_HEIGHT);
  drawAt(0);
  const picture = renderer.read();
  Object.assign(params, kept);
  fly.setView(keptView);
  if (isRenderHeight(params.res)) renderer.setRenderHeight(params.res);
  drawAt(transport.t01);
  return picture;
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
    // The lone figure is per shot (DESIGN §11): hidden unless the shot turns him on.
    params.figure = shot.figure ? 1 : 0;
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
    ...(params.figure === 1 ? { figure: true } : {}),
    ...(params.mood !== '' ? { mood: params.mood } : {}),
  }),
});
const panel = mountPanel(rail, params, changed);
const moods = mountMoods(panel, params, () => panel.sync());
mountPresetsRow(panel.section('Loop & export'));
mountSettingsCopy(rail, shots.buttons, () => snapshot(params, fly.getView()), paste);
listenForKeys(transport, hud);

/** Settings that need more than a new value: the picture's size, the lens, the loop. */
function changed(key: ParamKey): void {
  if (key === 'res' && isRenderHeight(params.res)) renderer.setRenderHeight(params.res);
  if (key === 'fov') fly.setView({ ...fly.getView(), fov: params.fov });
  if (key === 'loop' || key === 'fps') transport.loopChanged();
  if (key === 'mood') moods.applyChosen();
}

function paste({ values, camera: pastedCamera }: Pasted): void {
  Object.assign(params, values);
  if (pastedCamera) {
    fly.setView(pastedCamera);
    params.fov = pastedCamera.fov;
  }
  for (const key of ['res', 'fov', 'loop'] as const) changed(key);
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
    drawAt,
    sync: () => {
      changed('res');
      changed('fov');
      moods.refresh();
      panel.sync();
    },
  };
}
