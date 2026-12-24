import { Box3, DataTexture, Group, Mesh, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { PixelBuffer } from '../../src/world/textures/pixel-buffer';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials } from '../../src/world/decals';
import { ZONES, type Rect } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import { flicker } from '../../src/engine/lights';
import { buildMotel } from '../../src/world/zones/motel';
import { MOTEL_CLUTTER_SEED, MOTEL_PROPS, MOTEL_RULES, buildMotelClutter } from '../../src/world/zones/motel-clutter';
import { ROOM_INSIDE, doorAt, rooms, windowAt } from '../../src/world/zones/motel-layout';
import { MOTEL_TEXTURES, ROOM_COUNT, drawMotelTexture } from '../../src/world/zones/motel-textures';
import { scatter } from '../../src/world/decals';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The motel and its room (step 4.3). */

// Words on signs need a web page to draw in. Any texture will do for sizes.
vi.mock('../../src/world/textures/labels', () => ({ labelTexture: () => new DataTexture(new Uint8Array(4), 1, 1) }));
// The neon and the box sign are drawn with the browser's lettering too.
vi.mock(import('../../src/world/textures/signs'), async (importOriginal) => ({
  ...(await importOriginal()),
  drawn: () => new PixelBuffer(1, 1),
}));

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

const BOUNDS = ZONES.find((zone) => zone.id === 'motel')?.bounds as Rect;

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

describe('the motel stays inside its bounds (SPEC §9)', () => {
  test('its plot meets Route 9, as the gas station\'s does (D48)', () => {
    expect(BOUNDS).toEqual({ x0: -230, x1: -180, z0: -60, z1: -4 });
  });

  // The streetlight's arm reaches over the road, as downtown's do.
  test('everything it builds is inside x −230…−180, z −60…−4', () => {
    const town = buildWith(buildMotel);
    expect(footprints(town).length).toBeGreaterThan(200);
    expect(footprints(town).filter(({ name, box }) => name !== 'cobra-lamp' && outside(box, 0.1)).map(({ name }) => name)).toEqual([]);
  });

  test('and so does its clutter, at full Clutter', () => {
    const clutter = buildWith((ctx) => buildMotelClutter(ctx as ClutterContext, 1));
    expect(footprints(clutter).length).toBeGreaterThan(50);
    expect(footprints(clutter).filter(({ box }) => outside(box, 0.05)).map(({ name }) => name)).toEqual([]);
  });

  test('the room has its bed, TV, lamp, curtains and picture, and the alcove its machines', () => {
    const town = buildWith(buildMotel);
    for (const id of ['bed', 'crt-tv', 'table-lamp', 'curtains', 'picture-frame', 'dresser', 'nightstand', 'ice-machine', 'vending-machine']) {
      expect(town.getObjectsByProperty('name', id).length, id).toBe(1);
    }
  });
});

describe('the rooms', () => {
  test(`there are ${ROOM_COUNT}, numbered 1 to ${ROOM_COUNT}, and room ${ROOM_INSIDE} is the one with an inside`, () => {
    expect(rooms().map((room) => room.number)).toEqual(Array.from({ length: ROOM_COUNT }, (_, i) => i + 1));
  });

  test("each room's door and window sit on its own front, clear of each other", () => {
    for (const room of rooms()) {
      const [from, to] = room.span;
      const door = doorAt(room);
      const window = windowAt(room);
      expect(door - 0.5).toBeGreaterThan(from);
      expect(door + 0.5).toBeLessThan(to);
      expect(window - 1).toBeGreaterThan(from);
      expect(window + 1).toBeLessThan(to);
      expect(Math.abs(window - door)).toBeGreaterThan(1.5);
    }
  });

  test("the TV's flicker ends where it began, and holds steady at Interior flicker 0", () => {
    for (const loop of [2.5, 6, 10]) expect(flicker.tv(1, loop, 1)).toBeCloseTo(flicker.tv(0, loop, 1), 10);
    expect(flicker.tv(0.37, 6, 0)).toBe(1);
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, and nothing at Clutter 0', () => {
    expect(scatter(MOTEL_RULES, MOTEL_CLUTTER_SEED, 0.6)).toEqual(scatter(MOTEL_RULES, MOTEL_CLUTTER_SEED, 0.6));
    const none = scatter(MOTEL_RULES, MOTEL_CLUTTER_SEED, 0);
    expect(none.flats.length + none.walls.length + none.weeds.length).toBe(0);
    const empty = buildWith((ctx) => buildMotelClutter(ctx as ClutterContext, 0));
    expect(footprints(empty).length).toBe(0);
    expect(MOTEL_PROPS.filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('at the default 0.6 there is oil, cracks and weeds', () => {
    const shown = scatter(MOTEL_RULES, MOTEL_CLUTTER_SEED, 0.6);
    expect(shown.flats.filter((flat) => flat.kind === 'oil').length).toBeGreaterThanOrEqual(5);
    expect(shown.flats.length).toBeGreaterThanOrEqual(40);
    expect(shown.weeds.length).toBeGreaterThanOrEqual(15);
  });
});

describe("step 4.3's textures (DESIGN §7)", () => {
  test.each(MOTEL_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range', (name) => {
    const { width, height, data } = drawMotelTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 96, 128]).toContain(height);
    expect(drawMotelTexture(name).data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
