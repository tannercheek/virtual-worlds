/** Runs in the page, served by Vite. Draws the town with the camera moving (PLAN 7.2). */
import { DoubleSide, Raycaster, Vector3, type Material, type Mesh, type Object3D } from 'three';
import type { CameraView } from '../../../src/engine/camera';
import { CAMERA_MOVES, type CameraMoveKind, type ShotMove } from '../../../src/engine/camera-move';
import { frameAt, frameCount, t01, type FrameRate } from '../../../src/engine/clock';
import type { Shot } from '../../../src/engine/io';
import type { Params } from '../../../src/state/params';
import { EVERYTHING_MOVING } from './anim-step';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

const MOVES = CAMERA_MOVES.map(({ kind }) => kind).filter((kind) => kind !== 'off');

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  const count = () => frameCount(town.params.loop, town.params.fps as FrameRate);
  return { town, canvas, count };
}

function draw(place: number): Uint8Array {
  const { town, canvas } = app();
  town.drawAt(place);
  return readPixels(canvas);
}

/** Where the camera really was when the frame at `place` was drawn. */
function cameraAt(place: number): CameraView {
  const { town } = app();
  const { renderer, fly } = town;
  let seen: CameraView | undefined;
  const real = renderer.render;
  renderer.render = function (...args) {
    seen = fly.getView();
    // Drawing isn't needed to know where the camera is, and it's slow.
    void args;
  };
  try {
    town.drawAt(place);
  } finally {
    renderer.render = real;
  }
  if (!seen) throw new Error('Nothing was drawn.');
  return seen;
}

const setMove = (kind: CameraMoveKind, camAmt = 3, camCycles = 1): void =>
  void Object.assign(app().town.params, { camMove: kind, camAmt, camCycles });

/** With Off: the app's own drawing against the camera simply standing there. */
export function offAgainstBefore(view: View): Difference[] {
  const { town, canvas, count } = app();
  Object.assign(town.params, EVERYTHING_MOVING);
  setMove('off');
  town.fly.setView(view);
  return [0, t01(7, count()), 0.29, 1].map((place) => {
    const now = draw(place);
    town.renderer.render(place, frameAt(place, count()));
    return compare(now, readPixels(canvas));
  });
}

export interface Seam {
  move: string;
  /** Frame N against frame 0, everything moving and grain on. Must be nothing. */
  seam: Difference;
  /** Frame 0 against the same frame with a still camera. Must be nothing. */
  start: Difference;
  /** A frame a quarter in against the still camera's, no grain. Must be something. */
  moved: Difference;
  /** The still view after drawing, against before. Must be equal. */
  putBack: boolean;
  /** Whether the lights handed to the shaders stay the same ones all through. */
  sameLights: boolean;
}

export function seams(view: View): Seam[] {
  const { town, count } = app();
  const lights = (): string =>
    JSON.stringify([town.psxGlobals.uLPos.value, town.psxGlobals.uIPos.value]);
  town.fly.setView(view);
  const before = JSON.stringify(town.fly.getView());
  return MOVES.map((move) => {
    Object.assign(town.params, EVERYTHING_MOVING, { grain: 0.3 });
    setMove('off');
    const still = draw(0);
    setMove(move);
    const first = draw(0);
    const chosen = lights();
    const seam = compare(first, draw(t01(count(), count())));
    const start = compare(first, still);
    let sameLights = true;
    for (let i = 1; i < 8; i++) {
      town.drawAt(i / 8);
      if (lights() !== chosen) sameLights = false;
    }
    Object.assign(town.params, { rain: 0, snow: 0, grain: 0 });
    const moved = draw(0.25);
    setMove('off');
    return {
      move,
      seam,
      start,
      moved: compare(moved, draw(0.25)),
      putBack: JSON.stringify(town.fly.getView()) === before,
      sameLights,
    };
  });
}

export interface Path {
  shot: string;
  move: string;
  /** How many metres the camera gets from the still view. */
  furthest: number;
  /** What the straight line from the still view to a place on the path runs into, by name. */
  hits: string[];
}

/** Every move of every shot at the largest amount, checked with rays rather than the app's own maths. */
export function paths(shots: readonly Shot[], settings: Partial<Params>): Path[] {
  const { town } = app();
  Object.assign(town.params, settings);
  const found: Path[] = [];
  const ray = new Raycaster();
  for (const shot of shots) {
    town.fly.setView(shot);
    // Rebuilds the clutter and the decorations for these settings.
    setMove('off');
    town.drawAt(0);
    // Rays miss the back of one-sided faces. Every face counts here.
    const solid: Object3D[] = [];
    const sides = new Map<Material, Material['side']>();
    town.scene.traverse((object) => {
      const mesh = object as Mesh;
      if (!mesh.isMesh || !mesh.frustumCulled || object.name === 'person') return;
      solid.push(mesh);
      for (const material of [mesh.material].flat()) {
        if (!sides.has(material)) sides.set(material, material.side);
        material.side = DoubleSide;
      }
    });
    const start = new Vector3(...shot.p);
    for (const move of MOVES) {
      setMove(move);
      const hits = new Set<string>();
      let furthest = 0;
      for (let i = 1; i < 24; i++) {
        const there = new Vector3(...cameraAt(i / 24).p);
        const way = there.clone().sub(start);
        const length = way.length();
        furthest = Math.max(furthest, length);
        if (length < 0.001) continue;
        ray.set(start, way.normalize());
        ray.far = length + 0.1;
        ray.layers.enableAll();
        for (const { object } of ray.intersectObjects(solid, false)) hits.add(areaOf(object));
      }
      found.push({ shot: shot.id, move, furthest: Math.round(furthest * 100) / 100, hits: [...hits] });
    }
    for (const [material, side] of sides) material.side = side;
  }
  setMove('off');
  return found;
}

/** Whether the ray check itself can see a wall: straight ahead of `view`, for `metres`. */
export function blockedAhead(view: View, metres: number): boolean {
  const { town } = app();
  town.fly.setView(view);
  setMove('off');
  town.drawAt(0);
  const ray = new Raycaster(new Vector3(...view.p), town.fly.camera.getWorldDirection(new Vector3()), 0, metres);
  ray.layers.enableAll();
  return ray.intersectObject(town.scene, true).some(({ object }) => (object as Mesh).isMesh && object.frustumCulled);
}

/** The named piece of the town an object belongs to. */
function areaOf(object: Object3D): string {
  let at: Object3D | null = object;
  while (at && !at.name) at = at.parent;
  return at?.name ?? 'unnamed';
}

/** Where the camera is at `places`, for a shot and a move, with these settings on top. */
export function track(view: View, move: ShotMove, settings: Partial<Params>, places: readonly number[]): CameraView[] {
  const { town } = app();
  Object.assign(town.params, settings);
  town.fly.setView(view);
  setMove(move.kind, move.amount, move.cycles);
  return places.map(cameraAt);
}

const LABEL = 24;

/** One row for each move: the still view, then where the camera is furthest each way. */
export function moveSheet(view: View, amount: number, look: Partial<Params> = {}): string {
  const { town, canvas } = app();
  Object.assign(town.params, look);
  town.fly.setView(view);
  const { width, height } = canvas;
  const places = [0, 0.25, 0.5, 0.75];
  const sheet = document.createElement('canvas');
  sheet.width = width * places.length;
  sheet.height = (height + LABEL) * MOVES.length;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '14px sans-serif';
  context.fillStyle = '#ddd';
  MOVES.forEach((move, row) => {
    setMove(move, amount);
    places.forEach((place, i) => {
      town.drawAt(place);
      const y = row * (height + LABEL);
      context.fillText(`${move}, amount ${amount}, ${place * 100}% of the loop`, i * width + 6, y + 16);
      context.drawImage(canvas, i * width, y + LABEL);
    });
  });
  setMove('off');
  return sheet.toDataURL('image/png');
}
