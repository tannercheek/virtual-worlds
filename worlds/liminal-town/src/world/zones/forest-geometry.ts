import { BufferGeometry, Float32BufferAttribute, Mesh, PlaneGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec2 } from '../layout';
import { terrain } from '../terrain';

/**
 * Shapes the forest needs that the kit doesn't make: bands of earth laid over the hills, and
 * many small plants merged into one swaying mesh, each bending from its own foot.
 */

/** The land's height here. */
export function landAt(x: number, z: number): number {
  return terrain().heightAt(x, z);
}

/**
 * A band of ground from `from` to `to` metres to the right of `line`, laid over the hills
 * `lift` above them. The line should have a point at least every metre or two, so the band
 * follows the land's 4 m triangles closely. Its texture is measured in metres, as `ground`'s.
 */
export function drape(line: readonly Vec2[], from: number, to: number, lift: number, material: Material, across = 2): Mesh {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const row = across + 1;
  line.forEach(([x, z], i) => {
    const [px, pz] = line[Math.max(0, i - 1)] as Vec2;
    const [nx, nz] = line[Math.min(line.length - 1, i + 1)] as Vec2;
    const length = Math.hypot(nx - px, nz - pz) || 1;
    // Square to the line, to its right as it runs.
    const [sx, sz] = [-(nz - pz) / length, (nx - px) / length];
    for (let k = 0; k <= across; k++) {
      const out = from + ((to - from) * k) / across;
      const [vx, vz] = [x + sx * out, z + sz * out];
      positions.push(vx, landAt(vx, vz) + lift, vz);
      normals.push(0, 1, 0);
      uvs.push(vx, -vz);
    }
  });
  for (let i = 0; i < line.length - 1; i++) {
    for (let k = 0; k < across; k++) {
      const a = i * row + k;
      const [b, c, d] = [a + 1, a + row + 1, a + row];
      for (const [p, q, r] of [[a, b, c], [a, c, d]] as const) {
        // Turned to face up, whichever way the line runs.
        const ux = (positions[q * 3] ?? 0) - (positions[p * 3] ?? 0);
        const uz = (positions[q * 3 + 2] ?? 0) - (positions[p * 3 + 2] ?? 0);
        const wx = (positions[r * 3] ?? 0) - (positions[p * 3] ?? 0);
        const wz = (positions[r * 3 + 2] ?? 0) - (positions[p * 3 + 2] ?? 0);
        if (uz * wx - ux * wz >= 0) indices.push(p, q, r);
        else indices.push(p, r, q);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return new Mesh(geometry, material);
}

/** Points every `step` metres along a straight run, so a band over it follows the land. */
export function straightLine(from: Vec2, to: Vec2, step: number): Vec2[] {
  const pieces = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / step));
  return Array.from({ length: pieces + 1 }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / pieces, from[1] + ((to[1] - from[1]) * i) / pieces] as Vec2);
}

/** A low plant: crossed upright cards standing on `y`. */
export interface Clump {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  /** 0–1: how far it's turned. */
  turn: number;
  /** How many crossed cards: 2 or 3. */
  cards: number;
}

/** Every clump as one mesh, each swaying from its own foot (the `aBase` attribute, as the pines'). */
export function clumps(list: readonly Clump[], material: Material): Mesh | null {
  if (list.length === 0) return null;
  const pieces: BufferGeometry[] = [];
  const bases: number[] = [];
  for (const c of list) {
    for (let k = 0; k < c.cards; k++) {
      const card = new PlaneGeometry(c.width, c.height, 1, 1).translate(0, c.height / 2 - 0.04, 0);
      card.rotateY(c.turn * Math.PI + (k * Math.PI) / c.cards).translate(c.x, c.y, c.z);
      pieces.push(card);
      for (let v = 0; v < card.getAttribute('position').count; v++) bases.push(c.y);
    }
  }
  const geometry = mergeGeometries(pieces, false);
  if (!geometry) throw new Error('The forest could not merge its plants.');
  for (const piece of pieces) piece.dispose();
  geometry.setAttribute('aBase', new Float32BufferAttribute(bases, 1));
  const mesh = new Mesh(geometry, material);
  // It sways, so batching must leave it alone. It's already one mesh.
  mesh.userData.static = false;
  return mesh;
}
