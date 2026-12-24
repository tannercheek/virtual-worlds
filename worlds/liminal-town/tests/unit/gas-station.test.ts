import { Box3, DataTexture, Group, Mesh, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials } from '../../src/world/decals';
import { ZONES, type Rect } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import { buildGasStation } from '../../src/world/zones/gas-station';
import { GAS_CLUTTER_SEED, GAS_PROPS, GAS_RULES, buildGasStationClutter } from '../../src/world/zones/gas-station-clutter';
import { GAS_TEXTURES, drawGasTexture } from '../../src/world/zones/gas-station-textures';
import { scatter } from '../../src/world/decals';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The gas station (step 4.2). */

// Words on signs need a web page to draw in. Any texture will do for sizes.
vi.mock('../../src/world/textures/labels', () => ({ labelTexture: () => new DataTexture(new Uint8Array(4), 1, 1) }));

const plain = psxMaterial();
/** Its own material, so the test can find the trees by their trunks. */
const bark = psxMaterial();
const texture = new DataTexture(new Uint8Array(4), 1, 1);
const anything = <T,>(arrays: string[] = []): T =>
  new Proxy(
    {},
    {
      get: (_, key) => {
        if (arrays.includes(String(key))) return [plain, plain, plain, plain, plain];
        if (key === 'town') return anything(arrays);
        if (key === 'bark') return bark;
        if (key === 'tex' || key === 'signWords') return new Proxy({}, { get: () => texture });
        return plain;
      },
    },
  ) as T;

const noModels: Models = { place: () => new Group(), imported: () => null, fallback: () => new Group(), has: () => false };

function buildWith(build: (ctx: ZoneContext) => void): Group {
  const group = new Group();
  const params = defaultParams();
  const lights = new LightRegistry();
  const ctx: ZoneContext = {
    add: (...objects: Object3D[]) => group.add(...objects),
    materials: anything(),
    models: noModels,
    props: createProps(anything<PropMaterials>(['carPaints', 'mugs', 'books']), noModels, lights, params),
    decals: createDecalMaterials(),
    textures: new Proxy({}, { get: () => texture }) as ZoneContext['textures'],
    lights,
    weather: { addDryVolume: () => ({ id: 0, box: new Box3() }), addGlass: () => undefined },
    water: { surface: () => [] },
    params,
    onFrame: () => undefined,
  };
  build(ctx);
  group.updateMatrixWorld(true);
  return group;
}

const BOUNDS = ZONES.find((zone) => zone.id === 'gas-station')?.bounds as Rect;

function footprints(group: Group): { name: string; box: Box3 }[] {
  const found: { name: string; box: Box3 }[] = [];
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    let named: Object3D | null = object;
    while (named && !named.name && named.parent !== group) named = named.parent;
    found.push({ name: named?.name || object.type, box: new Box3().setFromObject(object, true) });
  });
  return found;
}

const outside = (box: Box3, margin: number) =>
  box.min.x < BOUNDS.x0 - margin || box.max.x > BOUNDS.x1 + margin || box.min.z < BOUNDS.z0 - margin || box.max.z > BOUNDS.z1 + margin;

describe('the gas station stays inside its bounds (SPEC §9)', () => {
  // The streetlights' arms reach over the road, as downtown's do.
  test('everything it builds is inside x −170…−130, z 4…45', () => {
    const town = buildWith(buildGasStation);
    expect(footprints(town).length).toBeGreaterThan(60);
    expect(footprints(town).filter(({ name, box }) => name !== 'cobra-lamp' && outside(box, 0.1)).map(({ name }) => name)).toEqual([]);
  });

  test('and so does its clutter, at full Clutter', () => {
    const clutter = buildWith((ctx) => buildGasStationClutter(ctx as ClutterContext, 1));
    expect(footprints(clutter).filter(({ box }) => outside(box, 0.05)).map(({ name }) => name)).toEqual([]);
  });

  test('the canopy and its four pumps are built', () => {
    const town = buildWith(buildGasStation);
    expect(town.getObjectByName('gas-canopy')).toBeDefined();
    expect(town.getObjectsByProperty('name', 'gas-pump').length).toBe(4);
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, and nothing at Clutter 0', () => {
    expect(scatter(GAS_RULES, GAS_CLUTTER_SEED, 0.6)).toEqual(scatter(GAS_RULES, GAS_CLUTTER_SEED, 0.6));
    const none = scatter(GAS_RULES, GAS_CLUTTER_SEED, 0);
    expect(none.flats.length + none.walls.length + none.weeds.length).toBe(0);
    const empty = buildWith((ctx) => buildGasStationClutter(ctx as ClutterContext, 0));
    expect(footprints(empty).length).toBe(0);
    expect(GAS_PROPS.filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('at the default 0.6 there is oil, cracks and weeds', () => {
    const shown = scatter(GAS_RULES, GAS_CLUTTER_SEED, 0.6);
    expect(shown.flats.filter((flat) => flat.kind === 'oil').length).toBeGreaterThanOrEqual(5);
    expect(shown.flats.length).toBeGreaterThanOrEqual(40);
    expect(shown.weeds.length).toBeGreaterThanOrEqual(15);
  });
});

describe("step 4.2's textures (DESIGN §7)", () => {
  test.each(GAS_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range', (name) => {
    const { width, height, data } = drawGasTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 48, 64, 128]).toContain(height);
    expect(drawGasTexture(name).data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
