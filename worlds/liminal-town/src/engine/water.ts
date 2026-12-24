import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  type Texture,
} from 'three';
import { cycles } from './clock';
import { MAX_IN, MAX_OUT, psxGlobals } from './psx-material';
import common from './shaders/common.glsl?raw';
import horizon from './shaders/horizon.glsl?raw';
import waterFragment from './shaders/water.frag.glsl?raw';
import waterVertex from './shaders/water.vert.glsl?raw';

/**
 * Water (SPEC §6.8): the lake, the park pond, and any large still water. One material for all
 * of it, so every surface ripples and rings in step. Nothing moves but what the shader draws
 * from the place in the loop: ripples a whole tile per loop, rain rings a whole number of
 * drops per loop.
 */

/** DESIGN §4.3's deep water. Everything else on the water is mirrored or lamp light. */
export const DEEP_WATER = '#121a1e';
/** Ripples scroll this many whole tiles per loop: slow, as DESIGN §13 asks. */
export const RIPPLE_TILES_PER_LOOP = 1;
/** About how often a raindrop lands on each spot of water, per second. */
const RAIN_RINGS_PER_SECOND = 1.1;

/** Whole raindrops per loop on each spot of water. */
export function rainRingsPerLoop(loopSeconds: number): number {
  return cycles(loopSeconds, RAIN_RINGS_PER_SECOND);
}

export interface WaterSettings {
  loop: number;
  rain: number;
  wind: number;
}

/** A shore, as points around it, east (x) and south (z), in metres. */
export type Outline = readonly (readonly [x: number, z: number])[];

export interface SurfaceOptions {
  /** The water's height. */
  y: number;
  /** Metres between corners: 1–2 (SPEC §6.8), so the lamps' streaks have corners to land on. */
  cell: number;
  /**
   * The surface is cut into squares this big, so parts out of view are skipped. The batching
   * leaves water alone: it would merge the squares back together.
   */
  square?: number;
}

export class Water {
  readonly material: ShaderMaterial;
  private readonly uniforms: {
    uRain: { value: number };
    uRingK: { value: number };
    uRough: { value: number };
  };

  /** `sky` is the sky's own colour, shared, so the water mirrors it as it changes. */
  constructor(ripples: Texture, sky: Color) {
    this.uniforms = { uRain: { value: 0 }, uRingK: { value: 1 }, uRough: { value: 0 } };
    this.material = new ShaderMaterial({
      uniforms: {
        ...psxGlobals,
        ...this.uniforms,
        uRipples: { value: ripples },
        uSkyColor: { value: sky },
        uDeep: { value: new Color(DEEP_WATER) },
        uRippleK: { value: RIPPLE_TILES_PER_LOOP },
      },
      defines: { MAX_OUT, MAX_IN },
      vertexShader: common + waterVertex,
      fragmentShader: horizon + waterFragment,
    });
  }

  /** Water inside `outline`, as meshes ready to add to the scene. */
  surface(outline: Outline, options: SurfaceOptions): Mesh[] {
    return waterGeometries(outline, options).map((geometry) => {
      const mesh = new Mesh(geometry, this.material);
      mesh.name = 'water';
      mesh.userData.static = false;
      return mesh;
    });
  }

  /** Call every frame, before drawing. */
  update({ loop, rain, wind }: WaterSettings): void {
    this.uniforms.uRain.value = rain;
    this.uniforms.uRingK.value = rainRingsPerLoop(loop);
    this.uniforms.uRough.value = wind;
  }
}

/**
 * A grid of `cell`-metre squares over everything inside `outline`. Squares the shore crosses
 * are kept, with their outside corners pulled in to the nearest point of the shore, so the
 * edge follows the outline rather than stepping round it. Neighbouring squares share their
 * corners exactly, so the PS1 wobble can never open a crack between them.
 */
export function waterGeometries(outline: Outline, { y, cell, square = 128 }: SurfaceOptions): BufferGeometry[] {
  const xs = outline.map(([x]) => x);
  const zs = outline.map(([, z]) => z);
  const [i0, i1] = [Math.floor(Math.min(...xs) / cell), Math.ceil(Math.max(...xs) / cell)];
  const [j0, j1] = [Math.floor(Math.min(...zs) / cell), Math.ceil(Math.max(...zs) / cell)];

  const inside = new Map<string, boolean>();
  const isInside = (i: number, j: number) => {
    const key = `${i},${j}`;
    let found = inside.get(key);
    if (found === undefined) {
      found = insideOutline(i * cell, j * cell, outline);
      inside.set(key, found);
    }
    return found;
  };

  const pieces = new Map<string, { corners: Map<string, number>; positions: number[]; indices: number[] }>();
  for (let j = j0; j < j1; j++) {
    for (let i = i0; i < i1; i++) {
      const corners: [number, number][] = [
        [i, j],
        [i, j + 1],
        [i + 1, j],
        [i + 1, j + 1],
      ];
      if (!corners.some(([ci, cj]) => isInside(ci, cj))) continue;
      const key = `${Math.floor(((i + 0.5) * cell) / square)},${Math.floor(((j + 0.5) * cell) / square)}`;
      let piece = pieces.get(key);
      if (!piece) {
        piece = { corners: new Map(), positions: [], indices: [] };
        pieces.set(key, piece);
      }
      const { corners: seen, positions } = piece;
      const [a, c, b, d] = corners.map(([ci, cj]) => {
        const id = `${ci},${cj}`;
        const known = seen.get(id);
        if (known !== undefined) return known;
        const [x, z] = isInside(ci, cj) ? [ci * cell, cj * cell] : nearestOnOutline(ci * cell, cj * cell, outline);
        positions.push(x, y, z);
        const index = positions.length / 3 - 1;
        seen.set(id, index);
        return index;
      }) as [number, number, number, number];
      // Counter-clockwise seen from above, so the water faces up. Where the shore pulls two
      // corners onto it, a triangle can be left flat on the shore line: it's left out.
      for (const triangle of [
        [a, c, b],
        [b, c, d],
      ] as const) {
        if (upwardArea(positions, triangle) > 1e-4) piece.indices.push(...triangle);
      }
    }
  }

  return [...pieces.values()].map(({ positions, indices }) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(positions.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    geometry.setIndex(indices);
    return geometry;
  });
}

/** A triangle's area seen from above: positive when it faces up. */
function upwardArea(positions: readonly number[], [a, b, c]: readonly [number, number, number]): number {
  const at = (i: number, axis: number) => positions[i * 3 + axis] ?? 0;
  const [ux, uz] = [at(b, 0) - at(a, 0), at(b, 2) - at(a, 2)];
  const [vx, vz] = [at(c, 0) - at(a, 0), at(c, 2) - at(a, 2)];
  return (uz * vx - ux * vz) / 2;
}

/** Whether a point is inside the outline (a ray cast east, counting crossings). */
export function insideOutline(x: number, z: number, outline: Outline): boolean {
  let inside = false;
  for (let k = 0, last = outline.length - 1; k < outline.length; last = k++) {
    const [ax, az] = outline[k] ?? [0, 0];
    const [bx, bz] = outline[last] ?? [0, 0];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** The nearest point on the outline's edge. */
export function nearestOnOutline(x: number, z: number, outline: Outline): [number, number] {
  let best: [number, number] = [x, z];
  let bestDistance = Infinity;
  for (let k = 0; k < outline.length; k++) {
    const [ax, az] = outline[k] ?? [0, 0];
    const [bx, bz] = outline[(k + 1) % outline.length] ?? [0, 0];
    const [dx, dz] = [bx - ax, bz - az];
    const along = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const [px, pz] = [ax + dx * along, az + dz * along];
    const distance = Math.hypot(x - px, z - pz);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = [px, pz];
    }
  }
  return best;
}
