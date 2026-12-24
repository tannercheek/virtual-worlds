import { BufferGeometry, Color, Float32BufferAttribute, Vector3, type DataTexture } from 'three';
import type { ModelPart } from './convert';

/**
 * Repainting a palette-textured model (step 2.3): Kenney's cars take their bodywork from one
 * strong colour in a shared palette, and everything else (glass, tyres, trim) from greys. The
 * strong colour that covers the most surface is taken to be the body, and every triangle of
 * that colour moves to its own part in a flat paint, like the town's own cars.
 */

/** Graded palette greys stay under this saturation. Kenney's body colours come out above it. */
const STRONG = 0.22;
/** How far a triangle's hue may be from the body's, in turns of the colour wheel. */
const SAME_HUE = 20 / 360;
const BINS = 24;

interface Swatch {
  hue: number;
  saturation: number;
}

function hsv(red: number, green: number, blue: number): Swatch & { value: number } {
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const range = max - min;
  let hue = 0;
  if (range > 0) {
    if (max === red) hue = ((green - blue) / range + 6) % 6;
    else if (max === green) hue = (blue - red) / range + 2;
    else hue = (red - green) / range + 4;
  }
  return { hue: hue / 6, saturation: max > 0 ? range / max : 0, value: max };
}

/** The colour under each triangle's middle, and the triangle's area. */
function triangles(part: ModelPart): { swatch: Swatch; strong: boolean; area: number }[] {
  const image = (part.map as DataTexture | null)?.image as { data: Uint8Array; width: number; height: number } | undefined;
  if (!image) return [];
  const position = part.geometry.getAttribute('position');
  const uv = part.geometry.getAttribute('uv');
  const fract = (value: number) => value - Math.floor(value);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  const result = [];
  for (let i = 0; i + 2 < position.count; i += 3) {
    const u = fract((uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3);
    const v = fract((uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3);
    // Row 0 of the texture's data is where v is 0 (see convert.ts).
    const texel = (Math.floor(v * image.height) * image.width + Math.floor(u * image.width)) * 4;
    const colour = hsv((image.data[texel] ?? 0) / 255, (image.data[texel + 1] ?? 0) / 255, (image.data[texel + 2] ?? 0) / 255);
    a.fromBufferAttribute(position, i);
    b.fromBufferAttribute(position, i + 1).sub(a);
    c.fromBufferAttribute(position, i + 2).sub(a);
    const area = b.cross(c).length() / 2;
    result.push({ swatch: colour, strong: colour.saturation >= STRONG && colour.value > 0.1, area });
  }
  return result;
}

function hueGap(a: number, b: number): number {
  const gap = Math.abs(a - b) % 1;
  return Math.min(gap, 1 - gap);
}

/** The hue of the strong colour that covers the most surface, or null if there is none. */
export function bodyHue(parts: readonly ModelPart[]): number | null {
  const area = new Float64Array(BINS);
  for (const part of parts) {
    for (const triangle of triangles(part)) {
      if (triangle.strong) area[Math.floor(triangle.swatch.hue * BINS) % BINS] += triangle.area;
    }
  }
  let best = -1;
  for (let bin = 0; bin < BINS; bin++) if ((area[bin] ?? 0) > (best < 0 ? 0 : (area[best] ?? 0))) best = bin;
  return best < 0 ? null : (best + 0.5) / BINS;
}

/** A copy of the geometry with only the triangles `keep` says yes to. */
function onlyTriangles(geometry: BufferGeometry, keep: readonly boolean[]): BufferGeometry {
  const result = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    const size = attribute.itemSize;
    const values: number[] = [];
    keep.forEach((kept, t) => {
      if (!kept) return;
      for (let corner = t * 3; corner < t * 3 + 3; corner++) {
        for (let c = 0; c < size; c++) values.push(attribute.getComponent(corner, c));
      }
    });
    result.setAttribute(name, new Float32BufferAttribute(values, size));
  }
  return result;
}

/**
 * The parts with the body's triangles taken out, plus one new part holding all of them in
 * the flat `paint` colour. Unchanged if no strong colour is found.
 */
export function repaintBody(parts: readonly ModelPart[], paint: string): ModelPart[] {
  const hue = bodyHue(parts);
  if (hue === null) return [...parts];
  const kept: ModelPart[] = [];
  const body: BufferGeometry[] = [];
  for (const part of parts) {
    const isBody = triangles(part).map((t) => t.strong && hueGap(t.swatch.hue, hue) <= SAME_HUE);
    if (!isBody.some(Boolean)) {
      kept.push(part);
      continue;
    }
    body.push(onlyTriangles(part.geometry, isBody));
    if (!isBody.every(Boolean)) {
      kept.push({ ...part, geometry: onlyTriangles(part.geometry, isBody.map((painted) => !painted)) });
    }
  }
  if (body.length === 0) return kept;
  const merged = body.length === 1 ? body[0] : mergeAll(body);
  return merged ? [...kept, { geometry: merged, color: new Color(paint), map: null, vertexColors: false }] : kept;
}

function mergeAll(geometries: BufferGeometry[]): BufferGeometry | undefined {
  const first = geometries[0];
  if (!first) return undefined;
  const result = new BufferGeometry();
  for (const name of Object.keys(first.attributes)) {
    const size = first.getAttribute(name).itemSize;
    const values: number[] = [];
    for (const geometry of geometries) values.push(...(geometry.getAttribute(name).array as Float32Array));
    result.setAttribute(name, new Float32BufferAttribute(values, size));
  }
  return result;
}
