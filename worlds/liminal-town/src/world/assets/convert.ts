import {
  Box3,
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  Mesh,
  Vector3,
  type Material,
  type Object3D,
  type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pixelated } from '../textures';
import { gradeColor, gradePixels } from './grade';
import type { Grade, ModelEntry, Size } from './manifest';
import { repaintBody } from './paint';
import { tessellate } from './tessellate';

/**
 * PSX conversion (SPEC §6.14): any loaded model becomes a few plain parts, one per material,
 * standing on the ground at its real size, with graded colours and small hard-edged textures.
 * Materials are made later, so the same parts can be placed indoors or out.
 */

/** Imported textures bigger than this are shrunk to it (DESIGN §7). */
export const MAX_TEXTURE = 128;

export interface ModelPart {
  /** Position, normal and texture position, plus `color` if `vertexColors`. */
  geometry: BufferGeometry;
  /** The material's colour, graded unless a texture carries the colour. */
  color: Color;
  map: Texture | null;
  vertexColors: boolean;
}

export interface ModelTemplate {
  parts: ModelPart[];
  /** Its size once converted, in metres: east–west, up, north–south. */
  size: Vector3;
}

interface SourceLook {
  color?: Color;
  map?: Texture | null;
  vertexColors?: boolean;
}

/** Each imported texture is converted once, however many parts share it. */
export type TextureCache = Map<string, Texture>;

export function convertModel(
  root: Object3D,
  entry: Pick<ModelEntry, 'scale' | 'turn' | 'palette' | 'paint' | 'colors'>,
  grade: Grade,
  textures: TextureCache = new Map(),
): ModelTemplate {
  const pieces = collectPieces(root);
  if (pieces.size === 0) throw new Error('The model has nothing to draw.');

  const merged = [...pieces].map(([material, geometries]) => {
    const geometry = mergeGeometries(geometries);
    if (!geometry) throw new Error('The model has parts that could not be joined.');
    if (entry.turn) geometry.rotateY(entry.turn);
    return { material, geometry };
  });

  const bounds = new Box3();
  for (const { geometry } of merged) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox) bounds.union(geometry.boundingBox);
  }
  const factor = scaleFactors(bounds.getSize(new Vector3()), entry.scale);
  const centre = bounds.getCenter(new Vector3());

  const parts = merged.map(({ material, geometry }) => {
    // Bottom on the ground and centred, as the kit's boxes are (CLAUDE.md).
    geometry.translate(-centre.x, -bounds.min.y, -centre.z);
    // three.js turns the normals correctly for an uneven stretch.
    geometry.scale(factor.x, factor.y, factor.z);
    const newColour = entry.colors?.[material.name];
    return partFrom(tessellate(geometry), material, grade, Boolean(entry.palette), textures, newColour);
  });

  const size = bounds.getSize(new Vector3()).multiply(factor);
  return { parts: entry.paint ? repaintBody(parts, entry.paint) : parts, size };
}

/**
 * The real size, from the sizes the manifest gives. One size scales the whole model alike.
 * With more, each side is stretched on its own, and any side not given takes their average.
 */
export function scaleFactors(modelSize: Vector3, wanted: Size): Vector3 {
  const factors: [number | undefined, number | undefined, number | undefined] = [
    wanted.width !== undefined ? wanted.width / modelSize.x : undefined,
    wanted.height !== undefined ? wanted.height / modelSize.y : undefined,
    wanted.length !== undefined ? wanted.length / modelSize.z : undefined,
  ];
  const given = factors.filter((value): value is number => value !== undefined && Number.isFinite(value));
  const average = given.length > 0 ? given.reduce((sum, value) => sum + value, 0) / given.length : 1;
  return new Vector3(...factors.map((value) => (value !== undefined && Number.isFinite(value) ? value : average)));
}

/** Every visible mesh's triangles, in the model's own space, gathered by material. */
function collectPieces(root: Object3D): Map<Material, BufferGeometry[]> {
  root.updateMatrixWorld(true);
  const pieces = new Map<Material, BufferGeometry[]>();
  root.traverse((object) => {
    if (!(object instanceof Mesh) || !isShown(object)) return;
    const source = object.geometry as BufferGeometry;
    const flat = source.index ? source.toNonIndexed() : source.clone();
    const materials: Material[] = Array.isArray(object.material) ? object.material : [object.material];
    // Groups give each material its own run of corners. Without them, it's all the first.
    const runs =
      Array.isArray(object.material) && flat.groups.length > 0
        ? flat.groups.map((group) => ({ ...group, material: materials[group.materialIndex ?? 0] }))
        : [{ start: 0, count: flat.getAttribute('position').count, material: materials[0] }];
    for (const run of runs) {
      if (!run.material) continue;
      const wantsColors = Boolean((run.material as SourceLook).vertexColors);
      const piece = plainGeometry(flat, run.start, Math.min(run.count, flat.getAttribute('position').count - run.start), wantsColors);
      piece.applyMatrix4(object.matrixWorld);
      // A mirrored mesh turns its triangles inside out. Swapping two corners turns them back.
      if (object.matrixWorld.determinant() < 0) reverseWinding(piece);
      const list = pieces.get(run.material) ?? [];
      list.push(piece);
      pieces.set(run.material, list);
    }
  });
  return pieces;
}

function isShown(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) if (!node.visible) return false;
  return true;
}

/**
 * Only what the PSX material reads, so every part merges with the others: position, normal,
 * texture position (zeros when the model has none) and, if wanted, colour (white if missing).
 */
function plainGeometry(flat: BufferGeometry, start: number, count: number, withColors: boolean): BufferGeometry {
  const geometry = new BufferGeometry();
  const copy = (name: string, size: number, fill: number) => {
    const attribute = flat.getAttribute(name);
    const values = new Float32Array(count * size).fill(fill);
    if (attribute) {
      for (let i = 0; i < count; i++) {
        for (let c = 0; c < Math.min(size, attribute.itemSize); c++) {
          values[i * size + c] = attribute.getComponent(start + i, c);
        }
      }
    }
    geometry.setAttribute(name, new Float32BufferAttribute(values, size));
    return attribute !== undefined;
  };
  copy('position', 3, 0);
  const hasNormals = copy('normal', 3, 0);
  copy('uv', 2, 0);
  if (withColors) copy('color', 3, 1);
  if (!hasNormals) geometry.computeVertexNormals();
  return geometry;
}

function reverseWinding(geometry: BufferGeometry): void {
  for (const attribute of Object.values(geometry.attributes)) {
    for (let i = 0; i + 2 < attribute.count; i += 3) {
      for (let c = 0; c < attribute.itemSize; c++) {
        const second = attribute.getComponent(i + 1, c);
        attribute.setComponent(i + 1, c, attribute.getComponent(i + 2, c));
        attribute.setComponent(i + 2, c, second);
      }
    }
  }
}

function partFrom(
  geometry: BufferGeometry,
  material: Material,
  grade: Grade,
  palette: boolean,
  textures: TextureCache,
  newColour?: string,
): ModelPart {
  const look = material as SourceLook;
  // A colour chosen for the town is used as it is.
  if (newColour) return { geometry, color: new Color(newColour), map: null, vertexColors: false };
  const map = look.map ? pixelTexture(look.map, grade, palette, textures) : null;
  const source = look.color ?? new Color(1, 1, 1);
  // A texture is graded already. Grading its colour as well would darken it twice.
  const [red, green, blue] = map ? [source.r, source.g, source.b] : gradeColor([source.r, source.g, source.b], grade);
  return { geometry, color: new Color(red, green, blue), map, vertexColors: Boolean(look.vertexColors) && geometry.hasAttribute('color') };
}

/**
 * The texture redrawn as plain pixels: shrunk to `MAX_TEXTURE` with no smoothing, unless it's
 * a palette whose swatches would blur together, then graded, with no filtering or mipmaps.
 */
function pixelTexture(source: Texture, grade: Grade, palette: boolean, cache: TextureCache): Texture | null {
  const key = `${source.uuid}|${palette}|${JSON.stringify(grade)}`;
  const cached = cache.get(key);
  if (cached) return cached;
  const image = source.image as CanvasImageSource & { width: number; height: number } | undefined;
  if (!image || !image.width || !image.height) return null;

  const shrink = palette ? 1 : Math.min(1, MAX_TEXTURE / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * shrink));
  const height = Math.max(1, Math.round(image.height * shrink));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.imageSmoothingEnabled = false;
  context.drawImage(image, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;
  gradePixels(pixels, grade);

  // A canvas starts at the top row. A texture loaded upside down (`flipY`) starts at the bottom.
  const data = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) {
    const from = source.flipY ? height - 1 - row : row;
    data.set(pixels.subarray(from * width * 4, (from + 1) * width * 4), row * width * 4);
  }
  const texture = pixelated(new DataTexture(data, width, height));
  cache.set(key, texture);
  return texture;
}
