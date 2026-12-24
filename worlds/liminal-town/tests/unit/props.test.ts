import {
  Box3,
  DataTexture,
  Group,
  Vector3,
  type BufferGeometry,
  type Float32BufferAttribute,
  type Object3D,
} from 'three';
import { describe, expect, test } from 'vitest';
import { mulberry32 } from '../../src/engine/clock';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { MODELS } from '../../src/world/assets/manifest';
import { PROPS, PROP_IDS, createProps, type PropId, type PropMaterials } from '../../src/world/props';
import { glowsOf } from '../../src/world/props/prop';
import { GROUND_Y } from '../../src/world/layout';
import { terrain } from '../../src/world/terrain';
import { MODEL_CHECK_ORIGIN } from '../../src/world/zones/model-check';
import { BAYS, bayView, galleryLayout } from '../../src/world/zones/prop-gallery';
import builtinShots from '../../presets/shots.json' with { type: 'json' };

/** The props library and its gallery (step 2.4). */

// Any PSX material and any texture will do for sizes and sameness.
const plain = psxMaterial();
const texture = new DataTexture(new Uint8Array(4), 1, 1);
const ARRAYS = ['carPaints', 'mugs', 'books'];
const textures = new Proxy({}, { get: () => texture });
const stub: PropMaterials = new Proxy(
  {},
  {
    get: (_, key) => {
      if (ARRAYS.includes(String(key))) return [plain, plain, plain, plain, plain];
      if (key === 'town') return stub;
      if (key === 'tex' || key === 'signWords') return textures;
      return plain;
    },
  },
) as unknown as PropMaterials;

const build = (id: PropId, seed = 7) => PROPS[id].build(stub, mulberry32(seed));

/** Every corner and every placement in a prop, in order: equal lists mean an identical prop. */
function corners(prop: Object3D): number[] {
  const all: number[] = [];
  prop.updateMatrixWorld(true);
  prop.traverse((object) => {
    const geometry = (object as { geometry?: BufferGeometry }).geometry;
    if (geometry) all.push(...(geometry.getAttribute('position') as Float32BufferAttribute).array, ...object.matrixWorld.elements);
  });
  return all;
}

const TOLERANCE = 0.005;

describe('the props', () => {
  test('there are about sixty, each named', () => {
    expect(PROP_IDS.length).toBeGreaterThanOrEqual(60);
    for (const id of PROP_IDS) expect(PROPS[id].name.length).toBeGreaterThan(0);
  });

  test.each(PROP_IDS)('%s is built the same every time from the same seed', (id) => {
    expect(corners(build(id, 7))).toEqual(corners(build(id, 7)));
    expect(corners(build(id, 1234))).toEqual(corners(build(id, 1234)));
  });

  test.each(PROP_IDS)('%s stays inside its declared size, and fills most of it', (id) => {
    const { width, height, length } = PROPS[id].size;
    const bounds = new Box3().setFromObject(build(id), true);
    expect(bounds.min.x).toBeGreaterThanOrEqual(-width / 2 - TOLERANCE);
    expect(bounds.max.x).toBeLessThanOrEqual(width / 2 + TOLERANCE);
    expect(bounds.min.y).toBeGreaterThanOrEqual(-TOLERANCE);
    expect(bounds.max.y).toBeLessThanOrEqual(height + TOLERANCE);
    expect(bounds.min.z).toBeGreaterThanOrEqual(-length / 2 - TOLERANCE);
    expect(bounds.max.z).toBeLessThanOrEqual(length / 2 + TOLERANCE);
    // A declared size much bigger than the prop would space the areas' props wrongly. A fence's
    // few centimetres of thickness don't matter.
    const size = bounds.getSize(new Vector3());
    const fills = (measured: number, declared: number) => declared < 0.2 || measured / declared > 0.6;
    expect(fills(size.x, width), 'width').toBe(true);
    expect(fills(size.y, height), 'height').toBe(true);
    expect(fills(size.z, length), 'length').toBe(true);
  });

  test.each(PROP_IDS)('%s has its lights near it, and glows only if it gives light', (id) => {
    const spec = PROPS[id];
    const lights = 'lights' in spec ? spec.lights : [];
    const { width, height, length } = spec.size;
    for (const { at } of lights) {
      expect(Math.abs(at[0])).toBeLessThanOrEqual(width / 2 + 0.5);
      expect(at[1]).toBeGreaterThanOrEqual(0);
      expect(at[1]).toBeLessThanOrEqual(height + 0.5);
      expect(Math.abs(at[2])).toBeLessThanOrEqual(length / 2 + 0.5);
    }
    const glows = glowsOf(build(id)).length;
    if (lights.length > 0) expect(glows).toBeGreaterThanOrEqual(1);
    else expect(glows).toBe(0);
  });

  test('a prop that uses an imported model names one in the manifest', () => {
    const ids = MODELS.map((entry) => entry.id);
    for (const id of PROP_IDS) {
      const spec = PROPS[id];
      if ('model' in spec) expect(ids).toContain(spec.model);
    }
  });

  test('the books and the bins vary with the seed', () => {
    const seeds = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(new Set(seeds.map((seed) => corners(build('books', seed)).join())).size).toBeGreaterThan(1);
    expect(new Set(seeds.map((seed) => corners(build('hedge', seed)).join())).size).toBeGreaterThan(1);
  });
});

describe('placing props', () => {
  const noModels: Models = {
    place: () => new Group(),
    imported: () => null,
    fallback: () => new Group(),
    has: () => false,
  };

  test('puts the prop where it is asked, turned, with its lights turned with it', () => {
    const registry = new LightRegistry();
    const props = createProps(stub, noModels, registry, defaultParams());
    const lamp = props.place('cobra-lamp', { x: 10, z: 5, turn: Math.PI / 2 });
    expect(lamp.position.toArray()).toEqual([10, 0, 5]);
    expect(lamp.rotation.y).toBeCloseTo(Math.PI / 2);
    const [light] = registry.lights;
    // The head reaches 0.95 m south of the middle. Turned a quarter, that's east.
    expect(light?.pos.x).toBeCloseTo(10.95);
    expect(light?.pos.z).toBeCloseTo(5);
    expect(light?.pos.y).toBeCloseTo(5.4);
  });

  test('a wall fixture goes up to its usual height unless told otherwise', () => {
    const props = createProps(stub, noModels, new LightRegistry(), defaultParams());
    expect(props.place('ac-unit', { x: 0, z: 0 }).position.y).toBe(1.5);
    expect(props.place('ac-unit', { x: 0, z: 0, y: 4 }).position.y).toBe(4);
  });

  test('room lights light rooms, and follow their slider', () => {
    const registry = new LightRegistry();
    const params = defaultParams();
    createProps(stub, noModels, registry, params).place('table-lamp', { x: 0, z: 0 });
    const [light] = registry.lights;
    expect(light?.interior).toBe(true);
    params.interior = 0;
    expect(light?.intensity(0)).toBe(0);
  });
});

describe('the prop gallery', () => {
  const { bays, spots } = galleryLayout();

  test('shows every prop exactly once', () => {
    expect(spots.map((spot) => spot.id).sort()).toEqual([...PROP_IDS].sort());
  });

  test('no two props stand in each other', () => {
    const footprint = (i: number) => {
      const spot = spots[i];
      if (!spot) throw new Error('No spot.');
      const { width, height, length } = PROPS[spot.id].size;
      return { x0: spot.x - width / 2, x1: spot.x + width / 2, y0: spot.y, y1: spot.y + height, z0: spot.z - length / 2, z1: spot.z + length / 2 };
    };
    for (let i = 0; i < spots.length; i++) {
      for (let j = i + 1; j < spots.length; j++) {
        const [a, b] = [footprint(i), footprint(j)];
        const overlap = a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 && b.z0 < a.z1;
        expect(overlap, `${spots[i]?.id} and ${spots[j]?.id}`).toBe(false);
      }
    }
  });

  test('stands on flat ground far beyond the town, well away from the Model check', () => {
    const land = terrain();
    for (const { bay, x0, x1, back, front } of bays) {
      expect(back, bay.id).toBeGreaterThan(600);
      expect(front, bay.id).toBeLessThan(720);
      expect(x0 - 3, bay.id).toBeGreaterThan(MODEL_CHECK_ORIGIN.x + 200);
      expect(x1 + 3, bay.id).toBeLessThan(950);
      for (const x of [x0, x1]) for (const z of [back, front]) expect(land.heightAt(x, z)).toBe(GROUND_Y);
    }
  });

  test('its shots are named differently from every other built-in shot', () => {
    // The browser tests are named after the shots, and two tests can't share a name.
    const names = builtinShots.map((shot) => shot.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test('every bay has a built-in shot, as the layout frames it', () => {
    const shots = builtinShots.filter((shot) => shot.area === 'prop-gallery');
    expect(shots.map((shot) => shot.id)).toEqual(BAYS.map((bay) => `prop-gallery-${bay.id}`));
    for (const bounds of bays) {
      const shot = shots.find((candidate) => candidate.id === `prop-gallery-${bounds.bay.id}`);
      expect(shot).toMatchObject({ name: bounds.bay.name, ...bayView(bounds) });
    }
  });
});
