import { describe, expect, test } from 'vitest';
import { aimAt } from '../../src/engine/camera';
import { BUILTIN_SHOTS, isShot, type Vec3 } from '../../src/engine/io';
import { prototypeCode } from '../prototype';

interface PrototypeShot {
  name: string;
  p: Vec3;
  t: Vec3;
  fov: number;
  yaw: number;
  pitch: number;
}

/** Runs the prototype's own `aim()` on each of its shots, with a stand-in camera. */
const PROTOTYPE_SHOTS = new Function(`
  const cam = { position: { set() {} } };
  let yaw, pitch;
  ${prototypeCode('function aim(', 'function setShot(')}
  return SHOTS.map((shot) => { aim(...shot.p, ...shot.t); return { ...shot, yaw, pitch }; });
`)() as PrototypeShot[];

test('the prototype has the 7 shots this step copies', () => {
  expect(PROTOTYPE_SHOTS).toHaveLength(7);
});

describe.each(PROTOTYPE_SHOTS)('$name', (shot) => {
  test("aimAt gives exactly the prototype's yaw and pitch", () => {
    expect(aimAt(shot.p, shot.t)).toEqual({ yaw: shot.yaw, pitch: shot.pitch });
  });

  test('is a built-in shot with the same place, direction and field of view', () => {
    const builtin = BUILTIN_SHOTS.find((saved) => saved.name === shot.name);
    expect(builtin).toMatchObject({
      area: 'downtown',
      builtin: true,
      p: shot.p,
      yaw: shot.yaw,
      pitch: shot.pitch,
      fov: shot.fov,
    });
  });
});

test('the built-in shots keep the prototype order, and every one is a valid shot', () => {
  // Later areas add their own shots after downtown's (step 2.3 on), and step 4.1 adds more of
  // downtown's after the prototype's.
  const downtown = BUILTIN_SHOTS.filter((shot) => shot.area === 'downtown');
  const prototype = downtown.slice(0, PROTOTYPE_SHOTS.length);
  expect(prototype.map((shot) => shot.name)).toEqual(PROTOTYPE_SHOTS.map((shot) => shot.name));
  expect(BUILTIN_SHOTS.slice(0, downtown.length)).toEqual(downtown);
  expect(BUILTIN_SHOTS.filter((shot) => !isShot(shot))).toEqual([]);
  expect(new Set(BUILTIN_SHOTS.map((shot) => shot.id)).size).toBe(BUILTIN_SHOTS.length);
});

test('looking straight along an axis gives the expected angles', () => {
  // North is −z, and yaw grows turning left (towards −x), as in three.js.
  const north = aimAt([0, 0, 0], [0, 0, -1]);
  expect(north.yaw).toBeCloseTo(0);
  expect(north.pitch).toBeCloseTo(0);
  expect(aimAt([0, 0, 0], [-1, 0, 0]).yaw).toBeCloseTo(Math.PI / 2);
  expect(aimAt([0, 0, 0], [0, 1, -1]).pitch).toBeCloseTo(Math.PI / 4);
});
