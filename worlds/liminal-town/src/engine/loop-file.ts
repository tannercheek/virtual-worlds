/**
 * A loop's download (SPEC §3, §6.12): one `.zip` holding a folder of the same name, with the
 * frames, `render.json` and `README.txt`. Nothing is downloaded until the last frame is in,
 * so a cancelled or failed export leaves nothing behind. Used through `io.ts`.
 */
import { version as appVersion } from '../../package.json';
import { download } from './download';
import type { SavedFile, Snapshot } from './io';
import { safeName } from './names';
import { StoredZip } from './zip';

export interface LoopInfo {
  snapshot: Snapshot;
  frames: number;
  fps: number;
  seconds: number;
  width: number;
  height: number;
  /** When the export began. The engine never reads the clock, so export.ts passes it. */
  started: Date;
}

export type LoopEnd = { cancelled: true } | { cancelled: false; finished: Date };

interface OpenLoop {
  name: string;
  info: LoopInfo;
  zip: StoredZip;
  nextFrame: number;
}

const openLoops = new Map<string, OpenLoop>();

/** `frame_00000.png`: five digits, from 0, no gaps (SPEC §3). */
export function frameName(i: number): string {
  return `frame_${String(i).padStart(5, '0')}.png`;
}

/** Starts the loop's zip. Returns its id for `addFrame` and `endLoop`. */
export async function beginLoop(name: string, info: LoopInfo): Promise<string> {
  safeName(name);
  if (openLoops.has(name)) throw new Error('That loop is already being exported.');
  if (!Number.isInteger(info.frames) || info.frames < 1) {
    throw new Error('A loop needs a whole number of frames.');
  }
  const zip = new StoredZip(info.started);
  zip.addFolder(`${name}/`);
  openLoops.set(name, { name, info, zip, nextFrame: 0 });
  return name;
}

function openLoop(id: string): OpenLoop {
  const loop = openLoops.get(id);
  if (!loop) throw new Error("That loop isn't being exported any more.");
  return loop;
}

/** Adds frame `i`. Frames come in order, so the folder never has a gap. */
export async function addFrame(id: string, i: number, png: Blob): Promise<void> {
  const loop = openLoop(id);
  if (i !== loop.nextFrame || i >= loop.info.frames) {
    throw new Error(`Frame ${i} came out of order.`);
  }
  loop.nextFrame++;
  await loop.zip.addFile(`${loop.name}/${frameName(i)}`, png);
}

function renderJson(loop: OpenLoop, finished: Date): string {
  const { snapshot, frames, fps, seconds, width, height, started } = loop.info;
  const record = {
    app: 'liminal-town',
    kind: 'loop',
    version: 1,
    appVersion,
    name: loop.name,
    frames,
    fps,
    seconds,
    width,
    height,
    started: started.toISOString(),
    finished: finished.toISOString(),
    snapshot,
  };
  return `${JSON.stringify(record, null, 2)}\n`;
}

/** The Resolve steps from SPEC §3.1, with this loop's size and frame rate filled in. */
export function readme(
  name: string,
  info: Pick<LoopInfo, 'frames' | 'fps' | 'seconds' | 'width' | 'height'>,
): string {
  const { frames, fps, seconds, width, height } = info;
  const size = `${width}x${height}`;
  return [
    'Liminal Town loop',
    name,
    '',
    `${frames} frames: ${seconds} s at ${fps} fps, ${size}.`,
    'The frames loop seamlessly: frame_00000 follows straight on from the last frame.',
    '',
    'Bringing it into DaVinci Resolve',
    '',
    `1. Create the project with the timeline at ${size} and ${fps} fps, the same as this loop.`,
    '2. On the Media page, open this folder in Media Storage. If the frames show up as',
    '   separate stills, use the three-dot menu in Media Storage and switch to showing',
    '   image sequences (not individual frames). Then drag the sequence into the Media Pool',
    '   as one clip.',
    '3. Put the clip on the timeline and duplicate it end to end as many times as needed.',
    '   The joins are invisible.',
    '4. Add overlays on tracks above it.',
    `5. Deliver as H.264 or H.265 MP4 at ${size}, BT.709, at ${fps} fps.`,
    '',
    'render.json holds every setting and the camera, so the same loop can be made again.',
    '',
  ].join('\n');
}

/**
 * Finishes the loop: adds `render.json` and `README.txt` and downloads the zip. Or, if it was
 * cancelled, drops it and downloads nothing.
 */
export async function endLoop(id: string, end: LoopEnd): Promise<SavedFile | undefined> {
  const loop = openLoop(id);
  openLoops.delete(id);
  if (end.cancelled) return undefined;
  if (loop.nextFrame !== loop.info.frames) {
    throw new Error(`The loop has ${loop.nextFrame} of its ${loop.info.frames} frames.`);
  }
  const text = (content: string): Blob => new Blob([content], { type: 'text/plain' });
  await loop.zip.addFile(`${loop.name}/render.json`, text(renderJson(loop, end.finished)));
  await loop.zip.addFile(`${loop.name}/README.txt`, text(readme(loop.name, loop.info)));
  return { fileName: download(loop.zip.toBlob(), loop.name, '.zip') };
}
