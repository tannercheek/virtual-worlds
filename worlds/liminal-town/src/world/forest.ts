import { BufferGeometry, Float32BufferAttribute, Mesh, type Material } from 'three';
import { hash1 } from '../engine/clock';
import { setSolidPart } from '../engine/surface-index';
import { WORLD_HALF, distanceToTown } from './layout';
import { LAND_SQUARE, terrain, valueNoise } from './terrain';
import { inClearing } from './zones/forest-layout';
import type { ZoneContext } from './zones/zone';

/**
 * The forest filler (SPEC §9): seeded pines everywhere that isn't an area, a road or the lake.
 * Each pine is three crossed cut-out cards and a flat one on top, as on the PS1, and every
 * pine in a 128 m square of land is drawn as one mesh, so a whole forest costs few draw calls.
 * The wind still bends each tree from its own foot.
 */

export interface Pine {
  x: number;
  z: number;
  /** Where its trunk stands, a little below the ground so it never floats. */
  y: number;
  /** 8–14 m (DESIGN §6). */
  height: number;
  /** 0–1: how far it's turned, so neighbours don't look stamped. */
  turn: number;
}

/** One chance of a pine in each square this big. */
export const PINE_SPACING = 7.5;
/** Pines keep this far from anything built, a road's edge or the lake shore. */
export const PINE_GAP = 5;
const SEED = 5150;
/** Sunk this far, the trunk stays planted where the ground slopes. */
const SINK = 0.15;

/** Within this distance of the town and its roads, the forest thickens into a dark wall. */
const EDGE = 40;

/**
 * How likely a square is to hold a pine: dense stands with thinner patches between, and a
 * thick tree line along the roads and round the town, so it fades into forest (DESIGN §1).
 * `clearance` is how far the square is from anything built.
 */
export function pineDensity(x: number, z: number, clearance: number): number {
  const edge = 1 - Math.min(1, Math.max(0, (clearance - PINE_GAP) / (EDGE - PINE_GAP)));
  return 0.3 + 0.55 * valueNoise(x / 90, z / 90, SEED + 7) + 0.4 * edge;
}

/**
 * Every pine in the forest. Each square decides its own pine from its own random numbers, so
 * clearing ground for a new area later removes only the pines there and moves no others.
 */
export function scatterPines(): Pine[] {
  const land = terrain();
  const squares = Math.floor((2 * WORLD_HALF) / PINE_SPACING);
  const pines: Pine[] = [];
  for (let j = 0; j < squares; j++) {
    for (let i = 0; i < squares; i++) {
      const id = j * squares + i;
      const roll = (k: number) => hash1(SEED, id * 5 + k);
      // Anywhere in the middle 70 % of its square, so rows don't show.
      const x = -WORLD_HALF + (i + 0.15 + 0.7 * roll(0)) * PINE_SPACING;
      const z = -WORLD_HALF + (j + 0.15 + 0.7 * roll(1)) * PINE_SPACING;
      const clearance = distanceToTown(x, z);
      if (clearance < PINE_GAP || roll(2) >= pineDensity(x, z, clearance)) continue;
      // The trail and the power-line cut (step 4.8) are cleared, as an area's ground is.
      if (inClearing(x, z)) continue;
      pines.push({ x, z, y: land.heightAt(x, z) - SINK, height: 8 + 6 * roll(3), turn: roll(4) });
    }
  }
  return pines;
}

/** How a card's width compares with its height. */
const CARD_WIDTH = 0.5;
/** The flat top card: how high up the tree, and how wide. */
const TOP_AT = 0.62;
const TOP_WIDTH = 0.42;
/** Pieces up each card, so the wind can bend it and light can vary along it. */
const CARD_ROWS = 3;
/** The texture holds the side view in its left half and the view from above at bottom right. */
const SIDE_U = [0.004, 0.496] as const;
const TOP_UV = [0.504, 0.004, 0.996, 0.496] as const;
/** The painted trunk's half width compared with the tree's height, and how far up it matters. */
const TRUNK_WIDTH = 0.0156;
const TRUNK_TOP = 3;

/** Vertices for every pine in one square of ground. */
class PineSquare {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly uvs: number[] = [];
  readonly bases: number[] = [];
  readonly indices: number[] = [];
  private readonly pines: Pine[] = [];

  add(pine: Pine): void {
    this.pines.push(pine);
    const { x, z, y, height } = pine;
    const half = (height * CARD_WIDTH) / 2;
    for (let k = 0; k < 3; k++) {
      const angle = pine.turn * Math.PI + (k * Math.PI) / 3;
      const [ax, az] = [Math.cos(angle), Math.sin(angle)];
      const first = this.positions.length / 3;
      for (let row = 0; row <= CARD_ROWS; row++) {
        const up = row / CARD_ROWS;
        for (const side of [-1, 1]) {
          this.vertex(x + ax * half * side, y + height * up, z + az * half * side, pine.y);
          this.normals.push(-az, 0, ax);
          this.uvs.push(side < 0 ? SIDE_U[0] : SIDE_U[1], up);
        }
      }
      for (let row = 0; row < CARD_ROWS; row++) {
        const a = first + row * 2;
        this.indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
      }
    }
    // The flat card, which is all of a pine that shows from straight above.
    const top = y + height * TOP_AT;
    const reach = (height * TOP_WIDTH) / 2;
    const turn = pine.turn * Math.PI;
    const [cx, cz] = [Math.cos(turn) * reach, Math.sin(turn) * reach];
    const first = this.positions.length / 3;
    const [u0, v0, u1, v1] = TOP_UV;
    const corners = [
      [-cx + cz, -cz - cx, u0, v0],
      [cx + cz, cz - cx, u1, v0],
      [cx - cz, cz + cx, u1, v1],
      [-cx - cz, -cz + cx, u0, v1],
    ] as const;
    for (const [dx, dz, u, v] of corners) {
      this.vertex(x + dx, top, z + dz, pine.y);
      this.normals.push(0, 1, 0);
      this.uvs.push(u, v);
    }
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  private vertex(x: number, y: number, z: number, base: number): void {
    this.positions.push(x, y, z);
    this.bases.push(base);
  }

  build(material: Material): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    // How high each tree's foot is, which the wind bends it from (SWAY_BASE in psx.vert).
    geometry.setAttribute('aBase', new Float32BufferAttribute(this.bases, 1));
    geometry.setIndex(this.indices);
    const mesh = new Mesh(geometry, material);
    // It sways, so batching must leave it alone. It's already one mesh per square.
    mesh.userData.static = false;
    setSolidPart(mesh, () => trunks(this.pines));
    return mesh;
  }
}

/** Two crossed uprights where each trunk is painted: what someone walking bumps into (step 7.10). */
function trunks(pines: readonly Pine[]): BufferGeometry {
  const corners = pines.flatMap(({ x, y, z, height }) => {
    const half = height * TRUNK_WIDTH;
    const top = y + TRUNK_TOP;
    return ([[half, 0], [0, half]] as const).flatMap(([dx, dz]) => [
      x - dx, y, z - dz, x + dx, y, z + dz, x + dx, top, z + dz,
      x - dx, y, z - dz, x + dx, top, z + dz, x - dx, top, z - dz,
    ]);
  });
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(corners, 3));
}

/** Some pines as one mesh, each swaying from its own foot: a grove inside an area (step 4.5). */
export function pineGrove(pines: readonly Pine[], material: Material): Mesh {
  const square = new PineSquare();
  for (const pine of pines) square.add(pine);
  return square.build(material);
}

/** One forest pine on its own, standing at the origin: the stand-in for an imported pine. */
export function singlePine(height: number, material: Material): Mesh {
  const square = new PineSquare();
  square.add({ x: 0, z: 0, y: 0, height, turn: 0 });
  return square.build(material);
}

export function buildForest(ctx: ZoneContext): void {
  const squares = new Map<string, PineSquare>();
  for (const pine of scatterPines()) {
    const key = `${Math.floor(pine.x / LAND_SQUARE)},${Math.floor(pine.z / LAND_SQUARE)}`;
    let square = squares.get(key);
    if (!square) squares.set(key, (square = new PineSquare()));
    square.add(pine);
  }
  for (const square of squares.values()) ctx.add(square.build(ctx.materials.pine));
}
