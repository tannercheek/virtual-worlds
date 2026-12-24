import { Box3, DataTexture, Group, Mesh, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { PixelBuffer } from '../../src/world/textures/pixel-buffer';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials, scatter } from '../../src/world/decals';
import { ROADS, SIDEWALKS, ZONES, distanceToRoad, rectsOverlap, type Rect } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { buildSchool } from '../../src/world/zones/school';
import { SCHOOL_CLUTTER_SEED, SCHOOL_PROPS, SCHOOL_RULES, buildSchoolClutter } from '../../src/world/zones/school-clutter';
import { BLEACHERS, FENCE, FOOTPRINTS, LOT, PITCH, SHELTER, TREES } from '../../src/world/zones/school-layout';
import { SCHOOL_SHOTS } from '../../src/world/zones/school-shots';
import { SCHOOL_TEXTURES, drawSchoolTexture } from '../../src/world/zones/school-textures';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The school (step 4.7). */

// Words on signs need a web page to draw in. Any texture will do for sizes.
vi.mock('../../src/world/textures/labels', () => ({ labelTexture: () => new DataTexture(new Uint8Array(4), 1, 1) }));
vi.mock(import('../../src/world/textures/signs'), async (importOriginal) => ({
  ...(await importOriginal()),
  drawn: () => new PixelBuffer(1, 1),
}));

const plain = psxMaterial();
const texture = new DataTexture(new Uint8Array(4), 1, 1);
const anything = <T,>(arrays: string[] = []): T =>
  new Proxy(
    {},
    {
      get: (_, key) => {
        if (arrays.includes(String(key))) return [plain, plain, plain, plain, plain];
        if (key === 'town') return anything(arrays);
        if (key === 'tex' || key === 'signWords') return new Proxy({}, { get: () => texture });
        return plain;
      },
    },
  ) as T;

const noModels: Models = { place: () => new Group(), imported: () => null, fallback: () => new Group(), has: () => false };

function buildWith(build: (ctx: ZoneContext) => void, dry: unknown[] = []): Group {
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
    weather: { addDryVolume: (min, max) => (dry.push([min, max]), { id: 0, box: new Box3() }), addGlass: () => undefined },
    water: { surface: () => [] },
    params,
    onFrame: () => undefined,
  };
  build(ctx);
  group.updateMatrixWorld(true);
  return group;
}
const BOUNDS = ZONES.find((zone) => zone.id === 'school')?.bounds as Rect;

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

describe('the school stays inside its bounds (SPEC §9)', () => {
  test("the plot is SPEC §9's, reaching to Elm St's paving (D52)", () => {
    expect(BOUNDS).toEqual({ x0: -32, x1: 50, z0: 45, z1: 130 });
    expect(BOUNDS.x0).toBe((ROADS.elm.path[0]?.[0] ?? NaN) + ROADS.elm.width / 2);
  });

  test('everything it builds is inside x −32…50, z 45…130', () => {
    const school = buildWith(buildSchool);
    expect(footprints(school).length).toBeGreaterThan(400);
    expect(footprints(school).filter(({ box }) => outside(box, 0.1)).map(({ name, box }) => `${name} ${box.min.x.toFixed(2)},${box.min.z.toFixed(2)}`)).toEqual([]);
  });

  test('and so does its clutter, at full Clutter', () => {
    const clutter = buildWith((ctx) => buildSchoolClutter(ctx as ClutterContext, 1));
    expect(footprints(clutter).length).toBeGreaterThan(30);
    expect(footprints(clutter).filter(({ box }) => outside(box, 0.05)).map(({ name }) => name)).toEqual([]);
  });

  test("it has DESIGN §14's things: flagpole, bike racks, bus shelter, fence, bleachers, goals, scoreboard", () => {
    const school = buildWith(buildSchool);
    for (const id of ['flagpole', 'bus-shelter', 'bleachers', 'goalposts', 'sedan', 'cobra-lamp', 'downpipe']) {
      expect(school.getObjectsByProperty('name', id).length, id).toBeGreaterThan(0);
    }
    expect(school.getObjectsByProperty('name', 'bleachers').length).toBe(BLEACHERS.length);
    expect(school.getObjectsByProperty('name', 'goalposts').length).toBe(2);
    // The flagpole carries its rope and no flag: nothing but the prop's own parts.
    expect(school.getObjectsByProperty('name', 'flagpole')[0]?.children.length).toBe(5);
  });

  test('the shelter and the entrance canopy stay dry', () => {
    const dry: unknown[] = [];
    buildWith(buildSchool, dry);
    expect(dry.length).toBe(2);
  });
});

describe('the layout', () => {
  test('the building, the lot and the field never overlap, and none reaches a road or sidewalk', () => {
    const entries = Object.entries(FOOTPRINTS);
    entries.forEach(([name, rect], i) => {
      for (const walk of SIDEWALKS) expect(rectsOverlap(rect, walk), name).toBe(false);
      for (const [x, z] of [[rect.x0, rect.z0], [rect.x1, rect.z0], [rect.x0, rect.z1], [rect.x1, rect.z1]] as const) {
        expect(distanceToRoad(x, z), name).toBeGreaterThan(2.9);
      }
      for (const [other, r] of entries.slice(i + 1)) {
        // The entrance bay steps out of the wing by design.
        if (name === 'wing' && other === 'bay') continue;
        expect(rectsOverlap(rect, r), `${name} and ${other}`).toBe(false);
      }
    });
  });

  test('the pitch and the bleachers are inside the fence, and the shelter stands on Elm St’s sidewalk', () => {
    expect(PITCH.x0 > FENCE.x0 && PITCH.x1 < FENCE.x1 && PITCH.z0 > FENCE.z0 && PITCH.z1 < FENCE.z1).toBe(true);
    for (const { z } of BLEACHERS) expect(z - 1.7 > FENCE.z0 && z + 1.7 < PITCH.z0).toBe(true);
    const sidewalk = SIDEWALKS.find((walk) => walk.x0 === -32 && walk.z1 === 133) as Rect;
    expect(SHELTER.x - 0.81 >= sidewalk.x0 && SHELTER.x + 0.81 <= sidewalk.x1).toBe(true);
  });

  test('no tree stands in the lot, the building or the field', () => {
    for (const { x, z } of TREES) {
      for (const [name, r] of Object.entries(FOOTPRINTS)) expect(x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1, `${x}, ${z} in ${name}`).toBe(false);
    }
    expect(LOT.x1 - LOT.x0).toBeGreaterThan(40);
  });

  test('the built-in shots are in presets/shots.json, under the school', () => {
    for (const view of SCHOOL_SHOTS) {
      const shot = (builtinShots as { id: string }[]).find((candidate) => candidate.id === view.id);
      expect(shot).toMatchObject({ ...view, p: [...view.p], area: 'school', builtin: true });
    }
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, and nothing at Clutter 0', () => {
    expect(scatter(SCHOOL_RULES, SCHOOL_CLUTTER_SEED, 0.6)).toEqual(scatter(SCHOOL_RULES, SCHOOL_CLUTTER_SEED, 0.6));
    const none = scatter(SCHOOL_RULES, SCHOOL_CLUTTER_SEED, 0);
    expect(none.flats.length + none.walls.length + none.weeds.length).toBe(0);
    expect(footprints(buildWith((ctx) => buildSchoolClutter(ctx as ClutterContext, 0))).length).toBe(0);
    expect(SCHOOL_PROPS.filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('at the default 0.6 there are cones, bins, cracks, oil, leaves, stains and weeds', () => {
    const shown = SCHOOL_PROPS.filter((prop) => prop.rank <= 0.6);
    expect(shown.filter((prop) => prop.id === 'cone').length).toBeGreaterThanOrEqual(3);
    expect(shown.filter((prop) => prop.id === 'litter-bin').length).toBeGreaterThanOrEqual(3);
    const scattered = scatter(SCHOOL_RULES, SCHOOL_CLUTTER_SEED, 0.6);
    for (const kind of ['crack', 'oil', 'leaves'] as const) expect(scattered.flats.filter((flat) => flat.kind === kind).length, kind).toBeGreaterThanOrEqual(6);
    expect(scattered.walls.length).toBeGreaterThanOrEqual(5);
    expect(scattered.weeds.length).toBeGreaterThanOrEqual(30);
  });
});

describe("step 4.7's textures (DESIGN §7)", () => {
  test.each(SCHOOL_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range', (name) => {
    const { width, height, data } = drawSchoolTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    expect(drawSchoolTexture(name).data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
