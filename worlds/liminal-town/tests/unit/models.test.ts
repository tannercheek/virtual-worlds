import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Color,
  DataTexture,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type Material,
} from 'three';
import { afterAll, describe, expect, test } from 'vitest';
import { psxMaterial } from '../../src/engine/psx-material';
import { convertModel, scaleFactors, type ModelPart } from '../../src/world/assets/convert';
import { findModelFile, isInPack, joinPath, referencedFiles } from '../../src/world/assets/find';
import { gradeColor } from '../../src/world/assets/grade';
import { MODELS, PACKS } from '../../src/world/assets/manifest';
import { repaintBody } from '../../src/world/assets/paint';
import { MODEL_MAX_EDGE, longestEdge, tessellate } from '../../src/world/assets/tessellate';
import { FALLBACKS, type PropMaterials } from '../../src/world/props';
import { findUsedModels } from '../../tools/model-files';

const CAR_KIT = PACKS['kenney-car-kit'];

describe('tessellation (SPEC §6.14)', () => {
  const shapes: [string, BufferGeometry][] = [
    ['a 10 m box', new BoxGeometry(10, 3, 7)],
    ['a long thin plane', new PlaneGeometry(40, 0.2)],
    ['a tiny box', new BoxGeometry(0.3, 0.3, 0.3)],
  ];

  test.each(shapes)('%s has no edge over 1.5 m afterwards', (_, geometry) => {
    expect(longestEdge(tessellate(geometry))).toBeLessThanOrEqual(MODEL_MAX_EDGE + 1e-6);
  });

  test('keeps the same surface area, facing the same way, with unit normals', () => {
    const before = new BoxGeometry(10, 3, 7);
    const after = tessellate(before);
    expect(area(after)).toBeCloseTo(area(before), 4);
    const normal = after.getAttribute('normal');
    for (let i = 0; i < normal.count; i++) {
      expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 5);
    }
    // Every triangle still turns the way its normal says it faces.
    const position = after.getAttribute('position');
    for (let i = 0; i < position.count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, i + k));
      const face = new Vector3().subVectors(b as Vector3, a as Vector3).cross(new Vector3().subVectors(c as Vector3, a as Vector3));
      expect(face.dot(new Vector3().fromBufferAttribute(normal, i))).toBeGreaterThan(0);
    }
  });

  test('carries every attribute across, with no index', () => {
    const after = tessellate(new BoxGeometry(4, 4, 4));
    expect(after.index).toBeNull();
    expect(Object.keys(after.attributes).sort()).toEqual(['normal', 'position', 'uv']);
  });
});

function area(geometry: BufferGeometry): number {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const position = flat.getAttribute('position');
  let total = 0;
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(position, i + k)) as [Vector3, Vector3, Vector3];
    total += new Vector3().subVectors(b, a).cross(new Vector3().subVectors(c, a)).length() / 2;
  }
  return total;
}

describe('the manifest', () => {
  test('every model has a unique id, a known pack and a procedural stand-in', () => {
    expect(new Set(MODELS.map((entry) => entry.id)).size).toBe(MODELS.length);
    for (const entry of MODELS) {
      expect(PACKS[entry.pack]).toBeDefined();
      expect(FALLBACKS[entry.fallback]).toBeTypeOf('function');
    }
  });

  test('every model has a real size, and every pack is CC0 with a grade', () => {
    for (const entry of MODELS) {
      const sizes = Object.values(entry.scale);
      expect(sizes.length).toBeGreaterThan(0);
      for (const size of sizes) expect(size).toBeGreaterThan(0);
    }
    for (const pack of Object.values(PACKS)) {
      expect(pack.licence).toBe('CC0');
      expect(pack.folder).toMatch(/^[a-z]+\/[a-z0-9-]+$/);
      expect(pack.grade.saturation).toBeGreaterThan(0);
      expect(pack.grade.value).toBeGreaterThan(0);
    }
  });

  test('has 3 to 5 cars, some furniture and some nature, as step 2.3 asks', () => {
    const count = (pack: string) => MODELS.filter((entry) => entry.pack === pack).length;
    expect(count('kenney-car-kit')).toBeGreaterThanOrEqual(3);
    expect(count('kenney-car-kit')).toBeLessThanOrEqual(5);
    expect(count('kenney-furniture-kit')).toBeGreaterThan(0);
    expect(count('kenney-nature-kit')).toBeGreaterThan(0);
  });
});

describe('finding a model in the packs', () => {
  test.each([
    ['kenney/car-kit/sedan.glb', true],
    ['kenney/kenney_car-kit/Models/GLB format/sedan.glb', true],
    ['kenney/Car Kit/sedan.glb', true],
    ['kenney/car-kit-2/sedan.glb', false],
    ['quaternius/car-kit/sedan.glb', false],
    ['sedan.glb', false],
  ])('%s is in the car kit: %s', (file, expected) => {
    expect(isInPack(file, CAR_KIT)).toBe(expected);
  });

  test('prefers .glb, then .gltf, .obj and .fbx', () => {
    const files = [
      'kenney/kenney_car-kit/Models/FBX format/sedan.fbx',
      'kenney/kenney_car-kit/Models/OBJ format/sedan.obj',
      'kenney/kenney_car-kit/Models/GLB format/sedan.glb',
    ];
    expect(findModelFile(files, { file: 'sedan' }, CAR_KIT)).toBe(files[2]);
    expect(findModelFile(files.slice(0, 2), { file: 'sedan' }, CAR_KIT)).toBe(files[1]);
    expect(findModelFile(files.slice(0, 1), { file: 'sedan' }, CAR_KIT)).toBe(files[0]);
  });

  test("picks the file nearest the pack's top folder, and never a different name", () => {
    const files = ['kenney/car-kit/old/deep/sedan.glb', 'kenney/car-kit/sedan.glb', 'kenney/car-kit/sedan-sports.glb'];
    expect(findModelFile(files, { file: 'sedan' }, CAR_KIT)).toBe('kenney/car-kit/sedan.glb');
    expect(findModelFile(['kenney/car-kit/sedan-sports.glb'], { file: 'sedan' }, CAR_KIT)).toBeNull();
    expect(findModelFile([], { file: 'sedan' }, CAR_KIT)).toBeNull();
  });

  test('paths stay inside the models folder', () => {
    expect(joinPath('kenney/car-kit/Models', '../Textures/a.png')).toBe('kenney/car-kit/Textures/a.png');
    expect(joinPath('kenney', '../../etc/passwd')).toBeNull();
  });

  test("finds a glTF's textures, an OBJ's material list and the list's textures", () => {
    const glb = glbWith({ images: [{ uri: 'Textures/colormap.png' }, { uri: 'data:image/png;base64,AAAA' }], buffers: [{ byteLength: 0 }] });
    expect(referencedFiles('kenney/car-kit/Models/sedan.glb', glb)).toEqual(['kenney/car-kit/Models/Textures/colormap.png']);
    const obj = new TextEncoder().encode('# made by hand\nmtllib sedan.mtl\nv 0 0 0\n');
    expect(referencedFiles('kenney/car-kit/sedan.obj', obj)).toEqual(['kenney/car-kit/sedan.mtl']);
    const mtl = new TextEncoder().encode('newmtl paint\nKd 1 1 1\nmap_Kd Textures\\colormap.png\n');
    expect(referencedFiles('kenney/car-kit/sedan.mtl', mtl)).toEqual(['kenney/car-kit/Textures/colormap.png']);
    expect(referencedFiles('kenney/x.glb', glbWith({ images: [{ uri: '../../../secret.png' }] }))).toEqual([]);
  });
});

/** A .glb file with this JSON and no binary chunk. */
function glbWith(json: object): Uint8Array {
  const text = new TextEncoder().encode(JSON.stringify(json).padEnd(Math.ceil(JSON.stringify(json).length / 4) * 4, ' '));
  const bytes = new Uint8Array(20 + text.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, bytes.length, true);
  view.setUint32(12, text.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  bytes.set(text, 20);
  return bytes;
}

describe("the build's search of assets/models", () => {
  const folder = mkdtempSync(path.join(tmpdir(), 'liminal-models-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  test("finds a model and the texture it loads, and reports the rest as missing", () => {
    const glbFolder = path.join(folder, 'kenney', 'kenney_car-kit', 'Models', 'GLB format');
    mkdirSync(path.join(glbFolder, 'Textures'), { recursive: true });
    writeFileSync(path.join(glbFolder, 'sedan.glb'), glbWith({ images: [{ uri: 'Textures/colormap.png' }] }));
    writeFileSync(path.join(glbFolder, 'Textures', 'colormap.png'), 'png');
    writeFileSync(path.join(glbFolder, 'unused.glb'), glbWith({}));
    const used = findUsedModels(folder);
    expect(used.find(({ entry }) => entry.id === 'car-sedan')?.files).toEqual([
      'kenney/kenney_car-kit/Models/GLB format/Textures/colormap.png',
      'kenney/kenney_car-kit/Models/GLB format/sedan.glb',
    ]);
    expect(used.filter(({ file }) => file !== null)).toHaveLength(1);
  });

  test('an empty or missing folder means every model uses its stand-in', () => {
    expect(findUsedModels(path.join(folder, 'nothing-here')).every(({ file }) => file === null)).toBe(true);
  });
});

describe('grading (DESIGN §7)', () => {
  test('keeps the hue, lowers saturation and brightness', () => {
    const [r, g, b] = gradeColor([0.9, 0.5, 0.3], { saturation: 0.6, value: 0.85 });
    expect(r).toBeCloseTo(0.9 * 0.85, 6);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    // Each channel's distance from the brightest shrinks by the saturation.
    expect(r - g).toBeCloseTo((0.9 - 0.5) * 0.6 * 0.85, 6);
  });

  test('a grey stays grey, saturation 0 makes grey, and a tint multiplies', () => {
    expect(gradeColor([0.5, 0.5, 0.5], { saturation: 0.6, value: 1 })).toEqual([0.5, 0.5, 0.5]);
    const [r, g, b] = gradeColor([0.9, 0.2, 0.1], { saturation: 0, value: 1 });
    expect(g).toBeCloseTo(r, 6);
    expect(b).toBeCloseTo(r, 6);
    expect(gradeColor([1, 1, 1], { saturation: 1, value: 1, tint: '#808080' })[0]).toBeCloseTo(128 / 255, 6);
  });
});

describe('scale', () => {
  test('one size keeps the proportions, three stretch each side', () => {
    expect(scaleFactors(new Vector3(1, 2, 4), { height: 1 }).toArray()).toEqual([0.5, 0.5, 0.5]);
    expect(scaleFactors(new Vector3(1, 2, 4), { width: 2, height: 1, length: 8 }).toArray()).toEqual([2, 0.5, 2]);
  });
});

describe('procedural stand-ins', () => {
  // Any PSX material will do for sizes and sameness.
  const plain = psxMaterial();
  const stub = new Proxy({}, { get: (_, key) => (key === 'carPaints' ? [plain, plain, plain, plain, plain] : key === 'town' ? stub : plain) }) as unknown as PropMaterials & Record<string, Material>;

  test.each(MODELS.map((entry) => [entry.id, entry] as const))('%s is about the size its model is scaled to', (_, entry) => {
    const size = new Box3().setFromObject(FALLBACKS[entry.fallback](stub)).getSize(new Vector3());
    const sides = { width: size.x, height: size.y, length: size.z };
    for (const [side, wanted] of Object.entries(entry.scale)) {
      expect(sides[side as keyof typeof sides] / wanted).toBeGreaterThan(0.75);
      expect(sides[side as keyof typeof sides] / wanted).toBeLessThan(1.25);
    }
  });

  test.each(MODELS.map((entry) => [entry.fallback] as const))('%s is built the same every time', (name) => {
    const corners = (group: ReturnType<(typeof FALLBACKS)[typeof name]>) => {
      const all: number[] = [];
      group.updateMatrixWorld(true);
      group.traverse((object) => {
        const geometry = (object as { geometry?: BufferGeometry }).geometry;
        if (geometry) all.push(...(geometry.getAttribute('position') as Float32BufferAttribute).array, ...object.matrixWorld.elements);
      });
      return all;
    };
    expect(corners(FALLBACKS[name](stub))).toEqual(corners(FALLBACKS[name](stub)));
  });
});

describe('repainting and new colours', () => {
  /** A 2 × 1 palette: an orange swatch on the left, a grey one on the right. */
  function palette(): DataTexture {
    const data = new Uint8Array([200, 110, 60, 255, 100, 100, 108, 255]);
    return new DataTexture(data, 2, 1);
  }

  /** Triangles of one square metre each, the first `orange` of them on the orange swatch. */
  function part(orange: number, grey: number): ModelPart {
    const positions: number[] = [];
    const uvs: number[] = [];
    for (let t = 0; t < orange + grey; t++) {
      positions.push(t * 2, 0, 0, t * 2 + 1, 0, 0, t * 2, 0, 2);
      const u = t < orange ? 0.25 : 0.75;
      uvs.push(u, 0.5, u, 0.5, u, 0.5);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    return { geometry, color: new Color(1, 1, 1), map: palette(), vertexColors: false };
  }

  test("the strong colour covering the most is the body, and only it is painted", () => {
    const parts = repaintBody([part(3, 5)], '#7a3438');
    expect(parts).toHaveLength(2);
    const [rest, body] = parts;
    expect(rest?.geometry.getAttribute('position').count).toBe(5 * 3);
    expect(body?.geometry.getAttribute('position').count).toBe(3 * 3);
    expect(body?.map).toBeNull();
    expect(body?.color.getHexString()).toBe('7a3438');
  });

  test('a model with only greys is left as it is', () => {
    const greys = part(0, 4);
    expect(repaintBody([greys], '#7a3438')).toEqual([greys]);
  });

  test("a material given a new colour by name takes it as it is, ungraded", () => {
    const material = new MeshBasicMaterial({ color: '#f05e58' });
    material.name = 'carpet';
    const model = new Mesh(new BoxGeometry(2, 1, 3), material);
    const template = convertModel(model, { scale: { height: 0.5 }, colors: { carpet: '#3e4a56' } }, { saturation: 0.5, value: 0.7 });
    expect(template.parts[0]?.color.getHexString()).toBe('3e4a56');
    // And the rest of the conversion: real size, standing on the ground, short edges.
    expect(template.size.y).toBeCloseTo(0.5, 6);
    const bounds = new Box3().setFromBufferAttribute(template.parts[0]?.geometry.getAttribute('position') as Float32BufferAttribute);
    expect(bounds.min.y).toBeCloseTo(0, 6);
    expect(bounds.getCenter(new Vector3()).x).toBeCloseTo(0, 6);
  });

  test('without a new colour, a plain material is graded', () => {
    const model = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: '#ff0000' }));
    const [red, green, blue] = convertModel(model, { scale: { height: 1 } }, { saturation: 0.5, value: 0.5 }).parts[0]?.color.toArray() ?? [];
    expect(red).toBeCloseTo(0.5, 6);
    expect(green).toBeCloseTo(0.25, 6);
    expect(blue).toBeCloseTo(0.25, 6);
  });
});
