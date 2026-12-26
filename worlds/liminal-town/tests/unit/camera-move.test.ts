import { BoxGeometry, Group, Mesh, PerspectiveCamera } from 'three';
import { describe, expect, test } from 'vitest';
import {
  CAMERA_MOVES,
  LONGEST_MOVE,
  MOVE_AMOUNT,
  isShotMove,
  movedView,
  type CameraMove,
} from '../../src/engine/camera-move';
import { CameraRoom, nearCorner } from '../../src/engine/camera-room';
import type { CameraView } from '../../src/engine/camera';

const VIEW: CameraView = { p: [34, 1.7, 1.4], yaw: 1.55, pitch: -0.04, fov: 50 };
const KINDS = CAMERA_MOVES.map(({ kind }) => kind).filter((kind) => kind !== 'off');
const PLACES = Array.from({ length: 240 }, (_, i) => i / 240);
const distance = (a: CameraView, b: CameraView): number =>
  Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]);

describe.each(KINDS)('%s', (kind) => {
  test.each([1, 2, 3, 4])('starts at the shot and ends exactly there, with %i per loop', (cycles) => {
    const move: CameraMove = { kind, amount: MOVE_AMOUNT.max, cycles };
    expect(movedView(VIEW, move, 1)).toEqual(movedView(VIEW, move, 0));
    const start = movedView(VIEW, move, 0);
    expect(distance(start, VIEW)).toBeLessThan(1e-12);
    expect(start.yaw).toBeCloseTo(VIEW.yaw, 12);
    expect(start.pitch).toBeCloseTo(VIEW.pitch, 12);
    // Whole moves: each part of the loop is the same move again.
    const again = movedView(VIEW, move, 0.3 + 1 / cycles);
    expect(distance(again, movedView(VIEW, move, 0.3))).toBeLessThan(1e-9);
  });

  test('goes somewhere, never further than the longest move, and with no jumps', () => {
    const move: CameraMove = { kind, amount: MOVE_AMOUNT.max, cycles: 1 };
    const path = [...PLACES, 1].map((place) => movedView(VIEW, move, place));
    const furthest = Math.max(...path.map((view) => distance(view, VIEW)));
    expect(furthest).toBeGreaterThan(0.03);
    expect(furthest).toBeLessThan(LONGEST_MOVE);
    const steps = path.slice(1).map((view, i) => distance(view, path[i] ?? VIEW));
    expect(Math.max(...steps)).toBeLessThan((furthest * 2 * Math.PI) / 100);
  });
});

test('Off, and an amount of 0, leave the view alone', () => {
  expect(movedView(VIEW, { kind: 'off', amount: 3, cycles: 1 }, 0.4)).toBe(VIEW);
  expect(movedView(VIEW, { kind: 'dolly', amount: 0, cycles: 1 }, 0.4)).toBe(VIEW);
});

test("handheld drift at amount 1 stays within DESIGN §13's 0.02 m and 0.3°", () => {
  for (const place of PLACES) {
    const view = movedView(VIEW, { kind: 'handheld', amount: 1, cycles: 1 }, place);
    expect(distance(view, VIEW)).toBeLessThanOrEqual(0.02);
    const turned = Math.hypot(view.yaw - VIEW.yaw, view.pitch - VIEW.pitch);
    expect((turned * 180) / Math.PI).toBeLessThanOrEqual(0.3);
  }
});

test('the orbit keeps what it swings round in the middle of the picture', () => {
  const level = { ...VIEW, pitch: 0 };
  const centre = [level.p[0] - Math.sin(level.yaw) * 8, level.p[2] - Math.cos(level.yaw) * 8] as const;
  for (const place of [0.1, 0.25, 0.6, 0.75]) {
    const view = movedView(level, { kind: 'orbit', amount: 3, cycles: 1 }, place);
    const [dx, dz] = [centre[0] - view.p[0], centre[1] - view.p[2]];
    expect(Math.hypot(dx, dz)).toBeCloseTo(8, 6);
    expect(Math.atan2(-dx, -dz)).toBeCloseTo(view.yaw, 6);
  }
});

test('only a real move can be kept by a shot', () => {
  expect(isShotMove({ kind: 'dolly', amount: 1.5, cycles: 2 })).toBe(true);
  for (const bad of [
    { kind: 'off', amount: 1, cycles: 1 },
    { kind: 'spin', amount: 1, cycles: 1 },
    { kind: 'dolly', amount: 9, cycles: 1 },
    { kind: 'dolly', amount: Number.NaN, cycles: 1 },
    { kind: 'dolly', amount: 1, cycles: 1.5 },
    { kind: 'dolly', amount: 1 },
    null,
  ]) {
    expect(isShotMove(bad)).toBe(false);
  }
});

describe('room to move', () => {
  const corner = nearCorner(new PerspectiveCamera(55, 16 / 9, 0.1));
  // Looking north from the middle, eye height.
  const still: CameraView = { p: [0, 1.6, 0], yaw: 0, pitch: 0, fov: 55 };
  const dolly: CameraMove = { kind: 'dolly', amount: 3, cycles: 1 };

  /** A thin wall `z` metres north of the camera. */
  function wallAt(z: number, ignored = false): CameraRoom {
    const root = new Group();
    const wall = new Mesh(new BoxGeometry(6, 4, 0.02));
    wall.position.set(0, 1.5, -z);
    root.add(wall);
    return new CameraRoom({ root, ignore: new Set(ignored ? [wall] : []) });
  }
  const furthest = (move: CameraMove): number =>
    Math.max(...PLACES.map((place) => distance(movedView(still, move, place), still)));

  test('with nothing in the way, a move is left as asked', () => {
    expect(wallAt(4).fit(still, dolly, corner)).toBe(3);
    expect(wallAt(1, true).fit(still, dolly, corner)).toBe(3);
  });

  test('a move towards a wall stops short of it, and uses most of the room', () => {
    const amount = wallAt(1.5).fit(still, dolly, corner);
    const reached = furthest({ ...dolly, amount });
    expect(1.49 - reached).toBeGreaterThanOrEqual(corner);
    expect(1.49 - reached).toBeLessThan(corner + 0.1);
  });

  test('a move away from a wall, or along it, is left alone', () => {
    const crane: CameraMove = { kind: 'crane', amount: 1, cycles: 1 };
    expect(wallAt(1.5).fit(still, crane, corner)).toBe(1);
    expect(wallAt(1.5).fit({ ...still, yaw: Math.PI }, dolly, corner)).toBe(3);
  });

  test('a shot right against a wall gets no nearer, and one inside it stays still', () => {
    const close = wallAt(0.12);
    expect(furthest({ ...dolly, amount: close.fit(still, dolly, corner) })).toBeLessThan(0.03);
    expect(wallAt(0).fit(still, dolly, corner)).toBe(0);
  });

  test('the answer is the same however the camera got there', () => {
    const wandered = wallAt(1.5);
    for (const x of [30, 1.9, 0.5]) wandered.fit({ ...still, p: [x, 1.6, 0] }, dolly, corner);
    expect(wandered.fit(still, dolly, corner)).toBe(wallAt(1.5).fit(still, dolly, corner));
  });
});
