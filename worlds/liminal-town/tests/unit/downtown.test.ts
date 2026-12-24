import { Box3, DataTexture, Group, Mesh, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials } from '../../src/world/decals';
import { ZONES, distanceToRect, type Rect } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import { buildDowntown } from '../../src/world/zones/downtown';
import { BACK_ALLEYS, KEEP_CLEAR } from '../../src/world/zones/downtown-blocks';
import { buildDowntownClutter } from '../../src/world/zones/downtown-clutter';
import { REAR_CLUTTER_SEED, REAR_PROPS, REAR_RULES, buildDowntownRearClutter } from '../../src/world/zones/downtown-rear-clutter';
import { DOWNTOWN_TEXTURES, drawDowntownTexture } from '../../src/world/zones/downtown-textures';
import { scatter } from '../../src/world/decals';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** Downtown, completed (step 4.1). */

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

const BOUNDS = ZONES.find((zone) => zone.id === 'downtown')?.bounds as Rect;

/** Every mesh's box on the ground, with what it is, for messages. */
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

/**
 * Things allowed past downtown's edge: the prototype's power line, whose last pole stands at
 * x = 105 on Main St's kerb (roads belong to the map, SPEC §6.13), and tree crowns, whose
 * trunks stand inside but whose leaves can spread a few metres over.
 */
const OVERHANG = 3;
const onPowerLine = (box: Box3) => box.min.x >= BOUNDS.x1 - 30 && box.max.z <= -3 && box.min.z >= -6;
const isOutside = (box: Box3, margin: number) =>
  box.min.x < BOUNDS.x0 - margin || box.max.x > BOUNDS.x1 + margin || box.min.z < BOUNDS.z0 - margin || box.max.z > BOUNDS.z1 + margin;

describe('downtown stays inside its bounds (SPEC §9, §6.13)', () => {
  const town = buildWith(buildDowntown);

  test('everything downtown builds is inside x −90…90, z −40…40', () => {
    expect(footprints(town).length).toBeGreaterThan(300);
    const outside = footprints(town)
      .filter(({ box }) => isOutside(box, 0.11) && !onPowerLine(box))
      .filter(({ box }) => isOutside(box, OVERHANG) || box.max.y < 3);
    expect(outside.map(({ name, box }) => `${name} ${box.min.toArray().map((v) => v.toFixed(1))}…${box.max.toArray().map((v) => v.toFixed(1))}`)).toEqual([]);
  });

  test('and so does its clutter, at full Clutter', () => {
    for (const builder of [buildDowntownClutter, buildDowntownRearClutter]) {
      const clutter = buildWith((ctx) => builder(ctx as ClutterContext, 1));
      const outside = footprints(clutter).filter(({ box }) => isOutside(box, 0.05));
      expect(outside.map(({ name }) => name), builder.name).toEqual([]);
    }
  });

  test('every alley, yard and new plot is inside the bounds', () => {
    for (const plot of [...BACK_ALLEYS, ...KEEP_CLEAR]) {
      expect(plot.x0).toBeGreaterThanOrEqual(BOUNDS.x0);
      expect(plot.x1).toBeLessThanOrEqual(BOUNDS.x1);
      expect(plot.z0).toBeGreaterThanOrEqual(BOUNDS.z0);
      expect(plot.z1).toBeLessThanOrEqual(BOUNDS.z1);
    }
  });

  test('no tree stands on ground step 4.1 built on', () => {
    const trunks: Box3[] = [];
    town.traverse((object) => {
      if (object instanceof Mesh && object.material === bark) trunks.push(new Box3().setFromObject(object));
    });
    expect(trunks.length).toBeGreaterThan(20);
    for (const box of trunks) {
      const [x, z] = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
      expect(KEEP_CLEAR.every((plot) => distanceToRect(x, z, plot) >= 1.5), `tree at ${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
    }
  });
});

describe('the rear clutter (DESIGN §8)', () => {
  test('is the same every time, and nothing at Clutter 0', () => {
    expect(scatter(REAR_RULES, REAR_CLUTTER_SEED, 0.6)).toEqual(scatter(REAR_RULES, REAR_CLUTTER_SEED, 0.6));
    const none = scatter(REAR_RULES, REAR_CLUTTER_SEED, 0);
    expect(none.flats.length + none.walls.length + none.weeds.length).toBe(0);
    expect(REAR_PROPS.filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('at the default 0.6 the alleys and car park have bins, fixtures and surface detail', () => {
    const shown = scatter(REAR_RULES, REAR_CLUTTER_SEED, 0.6);
    expect(REAR_PROPS.filter((prop) => prop.rank <= 0.6).length).toBeGreaterThanOrEqual(12);
    expect(shown.flats.length).toBeGreaterThanOrEqual(60);
    expect(shown.walls.length).toBeGreaterThanOrEqual(10);
    expect(shown.weeds.length).toBeGreaterThanOrEqual(30);
  });
});

describe("step 4.1's textures (DESIGN §7)", () => {
  test.each(DOWNTOWN_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range', (name) => {
    const { width, height, data } = drawDowntownTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 48, 64, 128]).toContain(height);
    expect(drawDowntownTexture(name).data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      // DESIGN §4.1: no pure white or black texels; paint and signs may reach 85 %.
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
