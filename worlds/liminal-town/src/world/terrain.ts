import { BufferGeometry, Float32BufferAttribute, Mesh, type Material } from 'three';
import { hash1 } from '../engine/clock';
import { ground } from './kit';
import { GROUND_Y, distanceToTown } from './layout';
import type { ZoneContext } from './zones/zone';

/**
 * The land (SPEC §6.13): flat through the town, gentle hills out in the forest, and flat
 * ground running on to ±1000 m so the world never has an edge to fall off. Built from one
 * seeded grid, so the hills are the same every launch.
 */

/** The hills cover this square. Past it, the flat fill takes over. */
export const TERRAIN_HALF = 512;
export const FILL_HALF = 1000;
/** Metres between the land's corners: the prototype's countryside spacing. */
export const TERRAIN_STEP = 4;
/**
 * The land is drawn in squares this big, so the parts out of view can be skipped. Twice the
 * town's batching square (SPEC §6.13): from high up, 64 m pieces of land and forest alone
 * would cost more than the 400 draw calls a whole view may use.
 */
export const LAND_SQUARE = 128;
/** The hills' greatest height. SPEC §6.13 wants them under 6 m. */
export const HILL_MAX = 5.6;
/** The land stays flat this close to anything built, then rises over the next `RAMP` metres. */
export const FLAT_MARGIN = 10;
const RAMP = 50;
const SEED = 9091;
/** Where the prototype's countryside began, so its grass texture lines up exactly as before. */
const UV_ORIGIN = [-220, 220] as const;

/** Smooth seeded noise from 0 to 1, one random value per whole-number corner. */
export function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const sx = smooth(x - ix);
  const sz = smooth(z - iz);
  const at = (i: number, j: number) => hash1(seed + Math.imul(i, 7919), j);
  const north = at(ix, iz) + (at(ix + 1, iz) - at(ix, iz)) * sx;
  const south = at(ix, iz + 1) + (at(ix + 1, iz + 1) - at(ix, iz + 1)) * sx;
  return north + (south - north) * sz;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function smoothstep(from: number, to: number, x: number): number {
  return smooth(Math.min(1, Math.max(0, (x - from) / (to - from))));
}

/** Rolling hills: long swells with smaller bumps on them. */
export function hills(x: number, z: number): number {
  return 4 * valueNoise(x / 170, z / 170, SEED) + 1.6 * valueNoise(x / 64, z / 64, SEED + 1);
}

/** How much of the hills shows here: none near the town and the land's outer edge. */
export function hilliness(x: number, z: number): number {
  const edge = TERRAIN_HALF - Math.max(Math.abs(x), Math.abs(z));
  return smoothstep(FLAT_MARGIN, FLAT_MARGIN + RAMP, Math.min(distanceToTown(x, z), edge));
}

/** The land's height at each corner of its grid, and anywhere in between. */
export class Terrain {
  /** Corners along each side. */
  readonly size = (2 * TERRAIN_HALF) / TERRAIN_STEP + 1;
  /** Row by row from the north-west corner: x grows along a row, z from row to row. */
  readonly heights: Float32Array;

  constructor() {
    this.heights = new Float32Array(this.size * this.size);
    for (let j = 0; j < this.size; j++) {
      for (let i = 0; i < this.size; i++) {
        const [x, z] = [this.coordinate(i), this.coordinate(j)];
        const amount = hilliness(x, z);
        this.heights[j * this.size + i] = GROUND_Y + (amount > 0 ? hills(x, z) * amount : 0);
      }
    }
  }

  coordinate(index: number): number {
    return -TERRAIN_HALF + index * TERRAIN_STEP;
  }

  corner(i: number, j: number): number {
    const clamp = (n: number) => Math.max(0, Math.min(this.size - 1, n));
    return this.heights[clamp(j) * this.size + clamp(i)] ?? GROUND_Y;
  }

  /**
   * The height of the drawn ground at any point, following the same triangles it's drawn
   * with, so whatever stands on it neither floats nor sinks. Flat outside the grid.
   */
  heightAt(x: number, z: number): number {
    const gx = (x + TERRAIN_HALF) / TERRAIN_STEP;
    const gz = (z + TERRAIN_HALF) / TERRAIN_STEP;
    if (gx < 0 || gz < 0 || gx >= this.size - 1 || gz >= this.size - 1) return GROUND_Y;
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const nw = this.corner(i, j);
    const ne = this.corner(i + 1, j);
    const sw = this.corner(i, j + 1);
    const se = this.corner(i + 1, j + 1);
    // Each square is split from its south-west corner to its north-east one.
    if (fx + fz <= 1) return nw + (ne - nw) * fx + (sw - nw) * fz;
    return se + (sw - se) * (1 - fx) + (ne - se) * (1 - fz);
  }
}

let shared: Terrain | undefined;

/** The land, worked out once and shared by everything that stands on it. */
export function terrain(): Terrain {
  shared ??= new Terrain();
  return shared;
}

export function buildTerrain(ctx: ZoneContext): void {
  const land = terrain();
  const material = ctx.materials.countryside;
  const cells = LAND_SQUARE / TERRAIN_STEP;
  const tiles = (land.size - 1) / cells;
  for (let tj = 0; tj < tiles; tj++) {
    for (let ti = 0; ti < tiles; ti++) ctx.add(tileMesh(land, ti * cells, tj * cells, cells, material));
  }
  // The flat fill: four bands around the hills, out to ±1000 m.
  const [h, f] = [TERRAIN_HALF, FILL_HALF];
  for (const [x0, x1, z0, z1] of [
    [-f, f, -f, -h],
    [-f, f, h, f],
    [-f, -h, -h, h],
    [h, f, -h, h],
  ] as const) {
    ctx.add(ground(x0, x1, z0, z1, GROUND_Y, material, 32, UV_ORIGIN));
  }
}

/** One square of the land, `cells` corners across, starting at corner `i0, j0`. */
function tileMesh(land: Terrain, i0: number, j0: number, cells: number, material: Material): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const twoSteps = 2 * TERRAIN_STEP;
  for (let j = j0; j <= j0 + cells; j++) {
    for (let i = i0; i <= i0 + cells; i++) {
      const x = land.coordinate(i);
      const z = land.coordinate(j);
      positions.push(x, land.corner(i, j), z);
      // The slope from the neighbouring corners, so tiles light the same along their joins.
      const nx = -(land.corner(i + 1, j) - land.corner(i - 1, j)) / twoSteps;
      const nz = -(land.corner(i, j + 1) - land.corner(i, j - 1)) / twoSteps;
      const length = Math.hypot(nx, 1, nz);
      normals.push(nx / length, 1 / length, nz / length);
      uvs.push(x - UV_ORIGIN[0], UV_ORIGIN[1] - z);
    }
  }
  const row = cells + 1;
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const nw = j * row + i;
      const sw = nw + row;
      // The same split as the prototype's ground, so the light falls across it the same way.
      indices.push(nw, sw, nw + 1, sw, sw + 1, nw + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return new Mesh(geometry, material);
}
