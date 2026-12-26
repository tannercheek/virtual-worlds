/**
 * Saving stills and exporting loops (SPEC §3, §6.12). Every frame is drawn from its place in
 * the loop, `t01 = i / N`, so the frame after the last is exactly the first. This is the one
 * engine file that reads the clock, and only for file names and `render.json`.
 */
import type { CameraView } from './camera';
import {
  frameCount,
  nextLoopThatFits,
  stepFits,
  t01 as placeOf,
  type AnimStep,
  type FrameRate,
} from './clock';
import { addFrame, beginLoop, endLoop, saveStill, type SavedFile, type Shot, type Snapshot } from './io';
import { isSafeName } from './names';
import { encodePng, type Picture } from './png';

export const OUTPUT_HEIGHTS = [1080, 2160] as const;

/** Where the frames come from: the app's own renderer, drawing exactly as the preview does. */
export interface FrameSource {
  draw(t01: number): void;
  /** Reads back what `draw` just drew. Call it straight after, before anything else draws. */
  read(): Picture;
}

/** What goes into a file's name. */
export interface Naming {
  /** The shot the camera is at, or `view` if it has moved away from every shot. */
  shot: string;
  mood: string;
}

export interface LoopRequest extends Naming {
  seconds: number;
  fps: FrameRate;
  /** How many frames each picture is held for. `source` does the holding. */
  animStep: AnimStep;
  outHeight: number;
  snapshot: Snapshot;
}

export interface LoopProgress {
  signal?: AbortSignal;
  /** Called after each frame is added. */
  onFrame?: (done: number, total: number) => void;
}

const pad = (n: number, digits = 2): string => String(n).padStart(digits, '0');

/** `2026-12-16_143005`, in local time, so it matches the clock on the owner's screen. */
export function fileStamp(date: Date): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return `${day}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

/** `6s`, or `2-5s` for a half second: names only allow a-z, 0-9, "-" and "_" (§13, D13). */
export function secondsLabel(seconds: number): string {
  return `${String(seconds).replace('.', '-')}s`;
}

/** A name part that's always safe, even if a mood or shot id somehow isn't. */
const part = (value: string, fallback: string): string => (isSafeName(value) ? value : fallback);

export function stillName(date: Date, { shot, mood }: Naming): string {
  return `${fileStamp(date)}_${part(shot, 'view')}_${part(mood, 'custom')}`;
}

export function loopName(date: Date, request: LoopRequest, width: number): string {
  const { shot, mood, seconds, fps, outHeight } = request;
  const length = secondsLabel(seconds);
  return `${stillName(date, { shot, mood })}_${length}_${fps}fps_${width}x${outHeight}`;
}

// Small enough to ignore, far bigger than the rounding left after moving the camera to a shot.
const SAME_PLACE = 1e-4;

/** The id of the shot the camera is at, or `view`. */
export function shotAt(view: CameraView, shots: readonly Shot[]): string {
  const near = (a: number, b: number): boolean => Math.abs(a - b) < SAME_PLACE;
  const match = shots.find(
    (shot) =>
      shot.p.every((value, i) => near(value, view.p[i] ?? Number.NaN)) &&
      near(shot.yaw, view.yaw) &&
      near(shot.pitch, view.pitch),
  );
  return match?.id ?? 'view';
}

/** How many times the picture is enlarged to reach `outHeight`. Always a whole number. */
export function scaleFor(picture: Picture, outHeight: number): number {
  const scale = outHeight / picture.height;
  if (!Number.isInteger(scale) || picture.width * 9 !== picture.height * 16) {
    throw new Error(`A ${picture.width}×${picture.height} picture can't be enlarged to ${outHeight}p.`);
  }
  return scale;
}

async function renderFrame(source: FrameSource, t01: number, outHeight: number): Promise<Blob> {
  source.draw(t01);
  const picture = source.read();
  const png = await encodePng(picture, scaleFor(picture, outHeight));
  return new Blob([png], { type: 'image/png' });
}

/** Downloads the frame at `t01` as a still, with its settings stored inside. */
export async function exportStill(
  source: FrameSource,
  t01: number,
  outHeight: number,
  snapshot: Snapshot,
  naming: Naming,
): Promise<SavedFile> {
  const png = await renderFrame(source, t01, outHeight);
  return saveStill(stillName(new Date(), naming), png, snapshot);
}

/** Why this loop can't be exported, in words, or undefined when it can. */
export function loopProblem({
  seconds,
  fps,
  animStep,
}: Pick<LoopRequest, 'seconds' | 'fps' | 'animStep'>): string | undefined {
  if (stepFits(seconds, fps, animStep)) return undefined;
  const longer = nextLoopThatFits(seconds, fps, animStep);
  return `Animation step ${animStep} doesn't fit a ${seconds} s loop at ${fps} fps. Set Loop length to ${longer} s, or Animation step to Off.`;
}

const nextTask = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/**
 * Draws frames 0…N−1 into one zip and downloads it. Returns undefined, having downloaded
 * nothing, if `signal` aborts first.
 */
export async function exportLoop(
  source: FrameSource,
  request: LoopRequest,
  { signal, onFrame }: LoopProgress = {},
): Promise<SavedFile | undefined> {
  const problem = loopProblem(request);
  if (problem) throw new Error(problem);
  const started = new Date();
  const frames = frameCount(request.seconds, request.fps);
  const width = (request.outHeight * 16) / 9;
  const id = await beginLoop(loopName(started, request, width), {
    snapshot: request.snapshot,
    frames,
    fps: request.fps,
    seconds: request.seconds,
    width,
    height: request.outHeight,
    started,
  });
  try {
    for (let i = 0; i < frames; i++) {
      if (signal?.aborted) return await endLoop(id, { cancelled: true });
      await addFrame(id, i, await renderFrame(source, placeOf(i, frames), request.outHeight));
      onFrame?.(i + 1, frames);
      // Lets the page show progress and hear the Cancel button between frames.
      await nextTask();
    }
    if (signal?.aborted) return await endLoop(id, { cancelled: true });
    return await endLoop(id, { cancelled: false, finished: new Date() });
  } catch (error) {
    await endLoop(id, { cancelled: true }).catch(() => undefined);
    throw error;
  }
}
