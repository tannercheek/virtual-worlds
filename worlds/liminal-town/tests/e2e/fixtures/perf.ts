/**
 * Runs in the page, served by Vite. Measures what a view costs to draw (step 5.2): the
 * preview's frame rate, the graphics card's time per frame, draw calls and triangles.
 */
import type { Shot } from '../../../src/engine/io';
import { BEYOND_REACH_LAYER } from '../../../src/engine/reach';
import { defaultParams, type Params } from '../../../src/state/params';
import { terrain } from '../../../src/world/terrain';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  const gl = canvas?.getContext('webgl2');
  if (!town || !canvas || !gl) throw new Error('The app has no test hooks.');
  return { town, canvas, gl };
}

export interface Machine {
  /** The graphics card as WebGL names it. */
  gpu: string;
  /** True when WebGL is drawn in software (SwiftShader), so frame rates mean nothing. */
  software: boolean;
  /** Whether the card can time its own work. */
  timer: boolean;
}

export function machine(): Machine {
  const { gl } = app();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const gpu = String(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  return { gpu, software: /swiftshader|llvmpipe|software/i.test(gpu), timer: gl.getExtension('EXT_disjoint_timer_query_webgl2') !== null };
}

/**
 * Puts the camera at `view`, and every setting to its default with `look` (a mood, say) over
 * it, so nothing carries over from the view before.
 */
export function setView(view: View, look: Partial<Params>): void {
  const { town } = app();
  Object.assign(town.params, defaultParams(), look, { fov: view.fov });
  town.fly.setView(view);
  town.sync();
}

/**
 * Frames the browser shows per second while the preview plays, over `ms`. It lets the preview
 * settle first: a change of settings can take a frame or two to apply (Clutter rebuilds its
 * layer), which is the slider's cost, not the view's.
 */
export function previewFps(ms = 2000, settle = 500): Promise<number> {
  return new Promise((resolve) => {
    let frames = 0;
    let start: number | undefined;
    let first: number | undefined;
    const tick = (now: number) => {
      first ??= now;
      if (now - first >= settle) {
        start ??= now;
        if (now - start >= ms) {
          resolve((frames * 1000) / (now - start));
          return;
        }
        frames++;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export interface FrameCost {
  /** The graphics card's own time for one frame, town and post pass. */
  gpuMs: number | null;
  /** From starting a frame to its last pixel being ready: everything one frame costs. */
  frameMs: number;
}

/** Draws `frames` frames across the loop, as an export would, timing each. */
export async function frameCost(frames = 30): Promise<FrameCost> {
  const { town, gl } = app();
  const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const pixel = new Uint8Array(4);
  // The first frames after a move upload and compile; they aren't what flying costs.
  for (let i = 0; i < 4; i++) town.drawAt(i / 4);
  gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
  const queries: WebGLQuery[] = [];
  let total = 0;
  for (let i = 0; i < frames; i++) {
    const start = performance.now();
    const query = timer ? gl.createQuery() : null;
    if (timer && query) gl.beginQuery(timer.TIME_ELAPSED_EXT, query);
    town.drawAt(i / frames);
    if (timer && query) {
      gl.endQuery(timer.TIME_ELAPSED_EXT);
      queries.push(query);
    }
    // Reading one pixel waits for the card to finish the frame.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    total += performance.now() - start;
  }
  // The card's timings arrive a little later.
  await new Promise((resolve) => setTimeout(resolve, 100));
  // If the card was interrupted (another app, a power change), its timings can't be trusted.
  const disjoint = timer ? Boolean(gl.getParameter(timer.GPU_DISJOINT_EXT)) : true;
  let gpu = 0;
  let timed = 0;
  for (const query of queries) {
    if (!disjoint && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
      gpu += Number(gl.getQueryParameter(query, gl.QUERY_RESULT)) / 1e6;
      timed++;
    }
    gl.deleteQuery(query);
  }
  return { gpuMs: timed > 0 ? gpu / timed : null, frameMs: total / frames };
}

export interface Counts {
  calls: number;
  triangles: number;
}

/** Draw calls and triangles for one frame. With `everything`, nothing is left out for being too far off. */
export function counts(everything = false): Counts {
  const { town } = app();
  const { layers } = town.fly.camera;
  if (everything) layers.enable(BEYOND_REACH_LAYER);
  try {
    town.drawAt(0.37);
    return { ...town.renderer.stats };
  } finally {
    layers.disable(BEYOND_REACH_LAYER);
  }
}

export interface SweepView extends Counts {
  p: [number, number, number];
  heading: number;
}

export interface Sweep {
  views: number;
  /** Views at or over SPEC §8's 400 draw calls or 400k triangles. */
  over: number;
  mostCalls: SweepView[];
  mostTriangles: SweepView[];
}

/**
 * Flies everywhere: a camera every `step` metres over the whole map, at each height above the
 * ground, facing 8 ways (and a little down from up high), counting what each view draws.
 */
export function sweep(step: number, heights: readonly number[], everything = false): Sweep {
  const { town } = app();
  const land = terrain();
  const { layers } = town.fly.camera;
  if (everything) layers.enable(BEYOND_REACH_LAYER);
  const found: SweepView[] = [];
  try {
    for (const height of heights) {
      for (let x = -450; x <= 450; x += step) {
        for (let z = -450; z <= 450; z += step) {
          const p: [number, number, number] = [x, land.heightAt(x, z) + height, z];
          for (let heading = 0; heading < 8; heading++) {
            town.fly.setView({ p, yaw: (heading / 8) * Math.PI * 2, pitch: height > 10 ? -0.25 : 0, fov: 55 });
            town.renderer.render(0, 0);
            found.push({ p, heading, ...town.renderer.stats });
          }
        }
      }
    }
  } finally {
    layers.disable(BEYOND_REACH_LAYER);
  }
  const top = (by: (view: SweepView) => number) => [...found].sort((a, b) => by(b) - by(a)).slice(0, 5);
  return {
    views: found.length,
    over: found.filter((view) => view.calls >= 400 || view.triangles >= 400_000).length,
    mostCalls: top((view) => view.calls),
    mostTriangles: top((view) => view.triangles),
  };
}
