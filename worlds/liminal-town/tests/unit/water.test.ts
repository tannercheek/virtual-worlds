import { describe, expect, test } from 'vitest';
import type { BufferGeometry } from 'three';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { LOOP_SECONDS } from '../../src/engine/clock';
import {
  RIPPLE_TILES_PER_LOOP,
  insideOutline,
  nearestOnOutline,
  rainRingsPerLoop,
  waterGeometries,
  type Outline,
} from '../../src/engine/water';
import { LAKE_SHORE } from '../../src/world/layout';
import { drawPixels } from '../../src/world/textures/recipes';
import { POND_OUTLINE, WATER_CHECK_SHOTS } from '../../src/world/zones/water-check';
import { POND_OUTLINE as PARK_POND } from '../../src/world/zones/park-layout';

type Triangle = [number, number, number][];

function triangles(geometry: BufferGeometry): Triangle[] {
  const position = geometry.getAttribute('position');
  const index = geometry.getIndex();
  if (!index) throw new Error('No index.');
  const corner = (k: number): [number, number, number] => {
    const i = index.getX(k);
    return [position.getX(i), position.getY(i), position.getZ(i)];
  };
  return Array.from({ length: index.count / 3 }, (_, t) => [corner(t * 3), corner(t * 3 + 1), corner(t * 3 + 2)]);
}

/** Seen from above: positive when the triangle faces up. */
function upArea([a, b, c]: Triangle): number {
  const [ux, uz] = [b[0] - a[0], b[2] - a[2]];
  const [vx, vz] = [c[0] - a[0], c[2] - a[2]];
  return (uz * vx - ux * vz) / 2;
}

function outlineArea(outline: Outline): number {
  let sum = 0;
  outline.forEach(([ax, az], k) => {
    const [bx, bz] = outline[(k + 1) % outline.length] ?? [ax, az];
    sum += ax * bz - bx * az;
  });
  return Math.abs(sum) / 2;
}

const onOrInside = (x: number, z: number, outline: Outline) => {
  if (insideOutline(x, z, outline)) return true;
  const [px, pz] = nearestOnOutline(x, z, outline);
  return Math.hypot(x - px, z - pz) < 1e-3;
};

describe.each([
  // The share of whole squares: a small pond is mostly shore.
  ['the lake', LAKE_SHORE, 2, 0.95],
  ['the test pond', POND_OUTLINE, 1, 0.6],
  // Two lobes and a waist: the shore bends both ways.
  ['the park pond', PARK_POND, 1, 0.7],
] as const)('%s', (_name, outline, cell, wholeShare) => {
  const pieces = waterGeometries(outline, { y: 0, cell });
  const all = pieces.flatMap(triangles);

  test('fills its shore, no more and no less', () => {
    const area = all.reduce((sum, triangle) => sum + upArea(triangle), 0);
    expect(area / outlineArea(outline)).toBeGreaterThan(0.99);
    expect(area / outlineArea(outline)).toBeLessThan(1.01);
    for (const triangle of all) for (const [x, , z] of triangle) expect(onOrInside(x, z, outline)).toBe(true);
  });

  test('faces up everywhere', () => {
    expect(all.every((triangle) => upArea(triangle) >= -1e-9)).toBe(true);
  });

  test(`is a grid of ${cell} m squares, so the lamps' streaks have corners to land on`, () => {
    const full = all.filter((triangle) => Math.abs(upArea(triangle) - (cell * cell) / 2) < 1e-6);
    expect(full.length / all.length).toBeGreaterThan(wholeShare);
    let longest = 0;
    for (const [a, b, c] of all) {
      for (const [p, q] of [[a, b], [b, c], [c, a]] as const) {
        longest = Math.max(longest, Math.hypot(p[0] - q[0], p[2] - q[2]));
      }
    }
    // A square's diagonal, or a little more where the shore pulls a corner in.
    expect(longest).toBeLessThan(cell * 2.2);
  });

  test('is cut into squares of at most 128 m, so the parts out of view are skipped', () => {
    for (const piece of pieces) {
      piece.computeBoundingBox();
      const box = piece.boundingBox;
      if (!box) throw new Error('No box.');
      expect(box.max.x - box.min.x).toBeLessThanOrEqual(128 + cell * 2);
      expect(box.max.z - box.min.z).toBeLessThanOrEqual(128 + cell * 2);
    }
  });

  test('is the same every time', () => {
    const again = waterGeometries(outline, { y: 0, cell }).flatMap(triangles);
    expect(again).toEqual(all);
  });
});

describe('loops', () => {
  test('ripples scroll a whole number of tiles per loop', () => {
    expect(Number.isInteger(RIPPLE_TILES_PER_LOOP)).toBe(true);
    expect(RIPPLE_TILES_PER_LOOP).toBeGreaterThanOrEqual(1);
  });

  test('each spot of water gets a whole number of raindrops per loop, at about one a second', () => {
    for (let loop = LOOP_SECONDS.min; loop <= LOOP_SECONDS.max; loop += LOOP_SECONDS.step) {
      const drops = rainRingsPerLoop(loop);
      expect(Number.isInteger(drops)).toBe(true);
      expect(drops).toBeGreaterThanOrEqual(1);
      expect(drops / loop).toBeGreaterThan(0.7);
      expect(drops / loop).toBeLessThan(1.5);
    }
  });
});

describe('the ripple texture', () => {
  const { width, height, data } = drawPixels('waterRipples');
  const at = (x: number, y: number, channel: number) => data[(y * width + x) * 4 + channel] ?? 0;

  test('tilts both ways about evenly, so the water lies flat on average', () => {
    for (const channel of [0, 1]) {
      let sum = 0;
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) sum += at(x, y, channel);
      expect(Math.abs(sum / (width * height) - 128)).toBeLessThan(6);
    }
  });

  test('joins up across its edges, so it tiles without a seam', () => {
    // Heights at opposite edges differ no more than neighbours inside do.
    let inside = 0;
    let across = 0;
    for (let y = 0; y < height; y++) {
      inside = Math.max(inside, Math.abs(at(1, y, 2) - at(2, y, 2)));
      across = Math.max(across, Math.abs(at(width - 1, y, 2) - at(0, y, 2)));
    }
    expect(across).toBeLessThanOrEqual(inside * 2 + 4);
  });
});

test('the Water check shots in presets/shots.json are the views the area is built for', () => {
  for (const view of WATER_CHECK_SHOTS) {
    const shot = (builtinShots as { id: string }[]).find((candidate) => candidate.id === view.id);
    expect(shot).toMatchObject({ ...view, area: 'water-check', builtin: true });
  }
});
