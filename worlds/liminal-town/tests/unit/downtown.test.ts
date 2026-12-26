import { Box3, DataTexture, Group, Mesh, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials } from '../../src/world/decals';
import { ZONES, distanceToRect, type Rect } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import { STREET_TREES, buildDowntown } from '../../src/world/zones/downtown';
import { BACK_ALLEYS, KEEP_CLEAR } from '../../src/world/zones/downtown-blocks';
import { DOWNTOWN_PROPS, buildDowntownClutter } from '../../src/world/zones/downtown-clutter';
import { REAR_CLUTTER_SEED, REAR_PROPS, REAR_RULES, buildDowntownRearClutter } from '../../src/world/zones/downtown-rear-clutter';
import { LAUNDROMAT_ROOM } from '../../src/world/zones/laundromat';
import { buildLaundryThings } from '../../src/world/zones/laundromat-things';
import { pitAround } from '../../src/world/zones/tree-pits';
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

describe('street trees (D63)', () => {
  const SIDEWALKS = [{ z0: 4, z1: 7 }, { z0: -7, z1: -4 }];
  const trunksInSidewalk = () => {
    const found: [number, number][] = [];
    buildWith(buildDowntown).traverse((object) => {
      if (!(object instanceof Mesh) || object.material !== bark) return;
      const box = new Box3().setFromObject(object);
      const [x, z] = [(box.min.x + box.max.x) / 2, (box.min.z + box.max.z) / 2];
      if (Math.abs(z) > 4 && Math.abs(z) < 7) found.push([x, z]);
    });
    return found.sort((a, b) => a[0] - b[0]);
  };

  test('every tree in the sidewalk has a pit, and every pit a tree', () => {
    const trunks = trunksInSidewalk();
    expect(trunks).toHaveLength(STREET_TREES.length);
    STREET_TREES.forEach(([x, z], i) => {
      expect(trunks[i]?.[0]).toBeCloseTo(x, 3);
      expect(trunks[i]?.[1]).toBeCloseTo(z, 3);
    });
  });

  test('each pit is inside the sidewalk, clear of the kerb, the walls and every prop', () => {
    for (const tree of STREET_TREES) {
      const pit = pitAround(tree);
      expect(SIDEWALKS.some(({ z0, z1 }) => pit.z0 > z0 + 0.5 && pit.z1 < z1 - 0.5)).toBe(true);
      for (const prop of DOWNTOWN_PROPS) expect(distanceToRect(prop.x, prop.z, pit), prop.id).toBeGreaterThan(0.3);
    }
  });
});

describe("the laundromat's furnishings (step 7.7)", () => {
  const room = { ...LAUNDROMAT_ROOM, floor: 0.15, ceiling: 3.3 };
  const things = footprints(buildWith((ctx) => buildLaundryThings(ctx, anything(), room)));

  test('all stay inside the room', () => {
    expect(things.length).toBeGreaterThan(40);
    for (const { box } of things) {
      expect(box.min.x).toBeGreaterThanOrEqual(room.x0);
      expect(box.max.x).toBeLessThanOrEqual(room.x1 + 1e-6);
      expect(box.min.z).toBeGreaterThanOrEqual(room.z0);
      expect(box.max.z).toBeLessThanOrEqual(room.z1);
      expect(box.min.y).toBeGreaterThanOrEqual(room.floor - 1e-6);
      expect(box.max.y).toBeLessThanOrEqual(room.ceiling + 1e-6);
    }
  });

  test('leave a metre clear inside both doors', () => {
    const clear = [
      { x0: -7.4, x1: -6.4, z0: room.z1 - 1, z1: room.z1 },
      { x0: -8.1, x1: -7.1, z0: room.z0, z1: room.z0 + 1 },
    ];
    for (const { box } of things) {
      for (const plot of clear) {
        const apart = box.max.x <= plot.x0 || box.min.x >= plot.x1 || box.max.z <= plot.z0 || box.min.z >= plot.z1;
        expect(apart).toBe(true);
      }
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
