import { describe, expect, test } from 'vitest';
import { PINE_GAP, scatterPines } from '../../src/world/forest';
import {
  GROUND_Y,
  LAKE_SHORE,
  ROADS,
  SIDEWALKS,
  WORLD_HALF,
  ZONES,
  centreLine,
  distanceToRect,
  distanceToRoad,
  distanceToRing,
  distanceToTown,
} from '../../src/world/layout';
import {
  FLAT_MARGIN,
  HILL_MAX,
  TERRAIN_HALF,
  TERRAIN_STEP,
  Terrain,
  terrain,
  valueNoise,
} from '../../src/world/terrain';

const land = terrain();
/** Every corner of the land's grid, with its height. */
const corners = Array.from({ length: land.size * land.size }, (_, n) => {
  const [i, j] = [n % land.size, Math.floor(n / land.size)];
  return { x: land.coordinate(i), z: land.coordinate(j), y: land.corner(i, j) };
});

describe('the land', () => {
  test('is flat at ground level in every area, on every road and sidewalk, and at the lake', () => {
    for (const { x, z, y } of corners) {
      if (distanceToTown(x, z) <= FLAT_MARGIN) expect(y, `${x}, ${z}`).toBe(Math.fround(GROUND_Y));
    }
    // The town really is covered: a corner in each area and on each road.
    for (const zone of ZONES) {
      const { x0, x1, z0, z1 } = zone.bounds;
      expect(land.heightAt((x0 + x1) / 2, (z0 + z1) / 2), zone.id).toBeCloseTo(GROUND_Y, 6);
    }
    for (const road of Object.values(ROADS)) {
      for (const [x, z] of centreLine(road)) expect(land.heightAt(x, z), road.id).toBeCloseTo(GROUND_Y, 6);
    }
  });

  test('has gentle hills elsewhere, under 6 m', () => {
    const heights = corners.map(({ y }) => y - GROUND_Y);
    const highest = Math.max(...heights);
    expect(highest).toBeLessThan(HILL_MAX + 1e-3);
    expect(HILL_MAX).toBeLessThan(6);
    // There are real hills, not just a flat plain.
    expect(highest).toBeGreaterThan(3);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
    // Gentle: never steeper than one in four between neighbouring corners.
    for (let j = 0; j < land.size; j++) {
      for (let i = 1; i < land.size; i++) {
        expect(Math.abs(land.corner(i, j) - land.corner(i - 1, j)) / TERRAIN_STEP).toBeLessThan(0.25);
      }
    }
  });

  test('comes back down to ground level at its edge, where the flat fill takes over', () => {
    const last = land.size - 1;
    for (let k = 0; k < land.size; k++) {
      for (const y of [land.corner(k, 0), land.corner(k, last), land.corner(0, k), land.corner(last, k)]) {
        expect(y).toBe(Math.fround(GROUND_Y));
      }
    }
    expect(land.coordinate(last)).toBe(TERRAIN_HALF);
  });

  test('is the same every time it is made', () => {
    expect(new Terrain().heights).toEqual(land.heights);
    expect(valueNoise(12.3, -4.5, 7)).toBe(valueNoise(12.3, -4.5, 7));
  });

  test('heightAt follows the drawn triangles: exact at the corners, and between them', () => {
    expect(land.heightAt(land.coordinate(100), land.coordinate(40))).toBe(land.corner(100, 40));
    // Halfway along the split from a square's south-west corner to its north-east one.
    const [x, z] = [land.coordinate(100), land.coordinate(40)];
    const middle = land.heightAt(x + TERRAIN_STEP / 2, z + TERRAIN_STEP / 2);
    expect(middle).toBeCloseTo((land.corner(100, 41) + land.corner(101, 40)) / 2, 5);
    // Outside the hills, the ground is flat.
    expect(land.heightAt(900, 900)).toBe(GROUND_Y);
  });
});

describe('the forest', () => {
  const pines = scatterPines();

  test('is the same every time', () => {
    expect(scatterPines()).toEqual(pines);
  });

  test('has enough pines to read as forest, and few enough to draw quickly', () => {
    console.log(`${pines.length} pines`);
    expect(pines.length).toBeGreaterThan(3000);
    expect(pines.length).toBeLessThan(9000);
  });

  test('keeps out of every area, road, sidewalk and the lake, and inside the world', () => {
    for (const { x, z } of pines) {
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(WORLD_HALF);
      for (const zone of ZONES) expect(distanceToRect(x, z, zone.bounds)).toBeGreaterThanOrEqual(PINE_GAP);
      for (const walk of SIDEWALKS) expect(distanceToRect(x, z, walk)).toBeGreaterThanOrEqual(PINE_GAP);
      expect(distanceToRoad(x, z)).toBeGreaterThanOrEqual(PINE_GAP);
      expect(distanceToRing(x, z, LAKE_SHORE)).toBeGreaterThanOrEqual(PINE_GAP);
    }
  });

  test('pines are 8–14 m tall and stand on the ground', () => {
    for (const pine of pines) {
      expect(pine.height).toBeGreaterThanOrEqual(8);
      expect(pine.height).toBeLessThanOrEqual(14);
      const ground = land.heightAt(pine.x, pine.z);
      expect(pine.y).toBeLessThan(ground);
      expect(pine.y).toBeGreaterThan(ground - 0.5);
    }
  });
});
