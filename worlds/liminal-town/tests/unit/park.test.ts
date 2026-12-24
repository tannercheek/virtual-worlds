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
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { SCHEMA } from '../../src/state/params';
import { scatter } from '../../src/world/decals';
import { PARK_ENTRANCE, PARK_REACH, buildPark, parkInReach } from '../../src/world/zones/park';
import { PARK_CLUTTER_SEED, PARK_PROPS, PARK_RULES, buildParkClutter } from '../../src/world/zones/park-clutter';
import { BENCHES, BRIDGE, LAMPS, PATHS, POND_OUTLINE, TREES, distanceToPath, distanceToShore, inPond } from '../../src/world/zones/park-layout';
import { reedSpots } from '../../src/world/zones/park-plants';
import { PARK_SHOTS } from '../../src/world/zones/park-shots';
import { PARK_TEXTURES, drawParkTexture } from '../../src/world/zones/park-textures';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The park (step 4.5). */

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
const BOUNDS = ZONES.find((zone) => zone.id === 'park')?.bounds as Rect;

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

describe('the park stays inside its bounds (SPEC §9)', () => {
  test("the plot is SPEC §9's", () => {
    expect(BOUNDS).toEqual({ x0: -20, x1: 80, z0: -150, z1: -50 });
  });

  // Only the two paths' mouths cross the verge to Elm St's sidewalk (D50).
  test('everything it builds is inside x −20…80, z −150…−50, but the two entrances from Elm St', () => {
    const park = buildWith(buildPark);
    expect(footprints(park).length).toBeGreaterThan(300);
    expect(footprints(park).filter(({ name, box }) => name !== PARK_ENTRANCE && outside(box, 0.1)).map(({ name, box }) => `${name} ${box.min.x.toFixed(2)},${box.min.z.toFixed(2)}`)).toEqual([]);
    const mouths = footprints(park).filter(({ name }) => name === PARK_ENTRANCE);
    expect(mouths.length).toBe(2);
    for (const { box } of mouths) {
      expect(box.min.x).toBeCloseTo(-29.2, 1);
      expect(box.max.x).toBeLessThan(BOUNDS.x0 + 0.5);
    }
  });

  test('and so does its clutter, at full Clutter', () => {
    const clutter = buildWith((ctx) => buildParkClutter(ctx as ClutterContext, 1));
    expect(footprints(clutter).length).toBeGreaterThan(30);
    expect(footprints(clutter).filter(({ box }) => outside(box, 0.05)).map(({ name }) => name)).toEqual([]);
  });

  test("it has DESIGN §14's things: benches, globe lamps (some dead), a gazebo, a fountain, a footbridge, reeds, a lost glove", () => {
    const park = buildWith(buildPark);
    expect(park.getObjectsByProperty('name', 'bench').length).toBe(BENCHES.length);
    expect(park.getObjectsByProperty('name', 'globe-lamp').length).toBe(LAMPS.filter((lamp) => !lamp.dead).length);
    expect(park.getObjectsByProperty('name', 'globe-lamp-dead').length).toBe(3);
    for (const id of ['gazebo', 'glove', 'notice-board', 'picnic-table', 'hedge', 'path-ring']) {
      expect(park.getObjectsByProperty('name', id).length, id).toBeGreaterThan(0);
    }
    expect(reedSpots().length).toBeGreaterThan(15);
  });
});

describe('drawn only within reach of the fog (as D49)', () => {
  test('at the thinnest fog the slider allows, nothing past the reach shows by even a hundredth of a step', () => {
    const fog = SCHEMA.find((entry) => entry.key === 'fog');
    const thinnest = fog && 'min' in fog ? fog.min : 0;
    expect(Math.exp(-((thinnest * PARK_REACH) ** 2)) * 255).toBeLessThan(0.02);
  });

  test('every built-in view of it is within reach, and the view high over the forest is not', () => {
    for (const shot of PARK_SHOTS) expect(parkInReach({ x: shot.p[0], z: shot.p[2] }), shot.id).toBe(true);
    for (const [x, z] of [[-34, -45], [0, 0], [-91, -108]] as const) expect(parkInReach({ x, z })).toBe(true);
    expect(parkInReach({ x: -260, z: 240 })).toBe(false);
  });
});

describe('the layout', () => {
  test('the pond is shut, with a waist the footbridge spans from bank to bank', () => {
    expect(POND_OUTLINE.length).toBeGreaterThan(60);
    const middle = (BRIDGE.z0 + BRIDGE.z1) / 2;
    expect(inPond(BRIDGE.x, middle)).toBe(true);
    expect(inPond(BRIDGE.x, BRIDGE.z0 + 0.4)).toBe(false);
    expect(inPond(BRIDGE.x, BRIDGE.z1 - 0.4)).toBe(false);
  });

  test('no path runs into the water, but the footbridge', () => {
    for (const path of PATHS) {
      if (path.id.startsWith('bridge')) continue;
      for (const [x, z] of path.line) expect(distanceToShore(x, z) > path.width / 2 && !inPond(x, z), `${path.id} at ${x}, ${z}`).toBe(true);
    }
  });

  test('trees stand clear of the water and the paths, inside the plot', () => {
    const all = [...TREES.broadleaves, ...TREES.pines];
    expect(TREES.broadleaves.length).toBeGreaterThan(15);
    expect(TREES.pines.length).toBeGreaterThan(25);
    for (const { x, z } of all) {
      expect(inPond(x, z)).toBe(false);
      expect(distanceToPath(x, z)).toBeGreaterThan(2);
      expect(x > BOUNDS.x0 && x < BOUNDS.x1 && z > BOUNDS.z0 && z < BOUNDS.z1).toBe(true);
    }
  });

  test('every lamp and bench is on dry ground', () => {
    for (const { x, z } of [...LAMPS, ...BENCHES]) expect(inPond(x, z) || distanceToShore(x, z) < 0.6).toBe(false);
  });

  test('the built-in shots are in presets/shots.json, under the park', () => {
    for (const view of PARK_SHOTS) {
      const shot = (builtinShots as { id: string }[]).find((candidate) => candidate.id === view.id);
      expect(shot).toMatchObject({ ...view, p: [...view.p], area: 'park', builtin: true });
    }
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, and nothing at Clutter 0', () => {
    expect(scatter(PARK_RULES, PARK_CLUTTER_SEED, 0.6)).toEqual(scatter(PARK_RULES, PARK_CLUTTER_SEED, 0.6));
    const none = scatter(PARK_RULES, PARK_CLUTTER_SEED, 0);
    expect(none.flats.length + none.walls.length + none.weeds.length).toBe(0);
    expect(footprints(buildWith((ctx) => buildParkClutter(ctx as ClutterContext, 0))).length).toBe(0);
    expect(PARK_PROPS.filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('at the default 0.6 there are fallen leaves, cracks, notices and weeds', () => {
    const shown = scatter(PARK_RULES, PARK_CLUTTER_SEED, 0.6);
    expect(shown.flats.filter((flat) => flat.kind === 'leaves').length).toBeGreaterThanOrEqual(30);
    expect(shown.flats.filter((flat) => flat.kind === 'crack').length).toBeGreaterThanOrEqual(5);
    expect(shown.walls.length).toBeGreaterThanOrEqual(1);
    expect(shown.weeds.length).toBeGreaterThanOrEqual(10);
  });
});

describe("step 4.5's textures (DESIGN §7)", () => {
  test.each(PARK_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range where it shows', (name) => {
    const { width, height, data } = drawParkTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    expect(drawParkTexture(name).data).toEqual(data);
    let shown = 0;
    for (let i = 0; i < data.length; i += 4) {
      if ((data[i + 3] ?? 0) === 0) continue;
      shown++;
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
    expect(shown).toBeGreaterThan(100);
  });
});
