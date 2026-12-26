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
import { DOOR, STORE, STORE_ROOM } from '../../src/world/zones/gas-store';
import type { StoreMaterials } from '../../src/world/zones/gas-store-materials';
import { STORE_TEXTURES, drawStoreTexture } from '../../src/world/zones/gas-store-textures';
import { buildStoreThings } from '../../src/world/zones/gas-store-things';
import { scatter } from '../../src/world/decals';
import { roomFogShare } from '../../src/world/room-fog';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The gas station (step 4.2) and its store (step 7.8). */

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

  // Until step 7.8 both stood inside the store's walls, where nobody could see them.
  test.each(['ice-machine', 'vending-machine'])('the %s stands outside, against the front wall', (name) => {
    const machine = buildWith(buildGasStation).getObjectByName(name);
    expect(machine).toBeDefined();
    const box = new Box3().setFromObject(machine as Object3D, true);
    expect(box.max.z).toBeLessThanOrEqual(STORE.z0 + 1e-6);
    expect(box.max.z).toBeGreaterThan(STORE.z0 - 0.15);
  });
});

describe("the store's furnishings (step 7.8)", () => {
  const room = { ...STORE_ROOM, floor: 0.15, ceiling: 3.0 };
  const things = footprints(buildWith((ctx) => buildStoreThings(ctx, anything<StoreMaterials>(), room)));

  test('all stay inside the room', () => {
    expect(things.length).toBeGreaterThan(200);
    for (const { box } of things) {
      expect(box.min.x).toBeGreaterThanOrEqual(room.x0 - 1e-6);
      expect(box.max.x).toBeLessThanOrEqual(room.x1 + 1e-6);
      expect(box.min.z).toBeGreaterThanOrEqual(room.z0 - 1e-6);
      expect(box.max.z).toBeLessThanOrEqual(room.z1 + 1e-6);
      // The folding sign's leaves lean, so their feet dip a finger's width into the floor.
      expect(box.min.y).toBeGreaterThanOrEqual(room.floor - 0.02);
      expect(box.max.y).toBeLessThanOrEqual(room.ceiling + 1e-6);
    }
  });

  test('leave a metre clear inside the door, but for the mat', () => {
    const clear = { x0: DOOR.x0, x1: DOOR.x1, z0: room.z0, z1: room.z0 + 1 };
    for (const { box } of things) {
      if (box.max.y < room.floor + 0.02) continue;
      const apart = box.max.x <= clear.x0 || box.min.x >= clear.x1 || box.max.z <= clear.z0 || box.min.z >= clear.z1;
      expect(apart).toBe(true);
    }
  });

  test('are the same every time', () => {
    const again = footprints(buildWith((ctx) => buildStoreThings(ctx, anything<StoreMaterials>(), room)));
    expect(again.map(({ box }) => box)).toEqual(things.map(({ box }) => box));
  });
});

describe("the store's share of the fog (D75)", () => {
  test("is any room's from inside, and grows smoothly outside to about half", () => {
    const x = (STORE.x0 + STORE.x1) / 2;
    expect(roomFogShare({ x, z: 34 }, STORE)).toBeCloseTo(0.22, 10);
    expect(roomFogShare({ x, z: STORE.z0 - 0.01 }, STORE)).toBeCloseTo(0.22, 2);
    const walkingAway = [0, 0.5, 1, 1.5, 5, 35, 200].map((away) => roomFogShare({ x, z: STORE.z0 - away }, STORE));
    expect(walkingAway).toEqual([...walkingAway].sort((a, b) => a - b));
    expect(walkingAway.at(-1)).toBe(0.45);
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

describe("the gas station's textures (DESIGN §7)", () => {
  const all = [
    ...GAS_TEXTURES.map((name) => [name, () => drawGasTexture(name)] as const),
    ...STORE_TEXTURES.map((name) => [name, () => drawStoreTexture(name)] as const),
  ];
  test.each(all)('%s is a PS1 size, the same every time, and within the brightness range', (_, draw) => {
    const { width, height, data } = draw();
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 48, 64, 128]).toContain(height);
    expect(draw().data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
