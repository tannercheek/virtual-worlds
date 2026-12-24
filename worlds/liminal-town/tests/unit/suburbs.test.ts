import { Box3, DataTexture, Group, Mesh, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { PixelBuffer } from '../../src/world/textures/pixel-buffer';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials } from '../../src/world/decals';
import { SIDEWALKS, TURNING_CIRCLE, ZONES, distanceToRoad, rectsOverlap, type Rect } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { SCHEMA } from '../../src/state/params';
import { scatter } from '../../src/world/decals';
import { SUBURBS_REACH, buildSuburbs, suburbsInReach } from '../../src/world/zones/suburbs';
import { SPRINKLERS, SUBURBS_CLUTTER_SEED, SUBURBS_PROPS, SUBURBS_RULES, buildSuburbsClutter } from '../../src/world/zones/suburbs-clutter';
import { CIRCLE_LAMP, HOUSES, MAIN_LAMPS, TREES, driveway, footprint, frontWalk, lotRect } from '../../src/world/zones/suburbs-layout';
import { SUBURBS_SHOTS } from '../../src/world/zones/suburbs-shots';
import { SUBURBS_TEXTURES, drawSuburbsTexture } from '../../src/world/zones/suburbs-textures';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The suburbs and Maple Ct (step 4.6). */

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
const BOUNDS = ZONES.find((zone) => zone.id === 'suburbs')?.bounds as Rect;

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

describe('the suburbs stay inside their bounds (SPEC §9)', () => {
  test("the plot is SPEC §9's", () => {
    expect(BOUNDS).toEqual({ x0: 95, x1: 260, z0: -60, z1: 120 });
  });

  test('everything they build is inside x 95…260, z −60…120', () => {
    const suburbs = buildWith(buildSuburbs);
    expect(footprints(suburbs).length).toBeGreaterThan(1000);
    expect(footprints(suburbs).filter(({ box }) => outside(box, 0.1)).map(({ name, box }) => `${name} ${box.min.x.toFixed(2)},${box.min.z.toFixed(2)}`)).toEqual([]);
  });

  test('and so does their clutter, at full Clutter', () => {
    const clutter = buildWith((ctx) => buildSuburbsClutter(ctx as ClutterContext, 1));
    expect(footprints(clutter).length).toBeGreaterThan(30);
    expect(footprints(clutter).filter(({ box }) => outside(box, 0.05)).map(({ name }) => name)).toEqual([]);
  });

  test("they have DESIGN §14's things: houses with mailboxes, fences, hedges, a hoop, a kid's bike, cars in drives", () => {
    const suburbs = buildWith(buildSuburbs);
    expect(HOUSES.length).toBe(21);
    for (const h of HOUSES) expect(suburbs.getObjectsByProperty('name', `house-${h.id}`).length, h.id).toBe(1);
    expect(suburbs.getObjectsByProperty('name', 'mailbox-post').length).toBe(HOUSES.length);
    for (const id of ['picket-fence', 'chain-link-fence', 'hedge', 'basketball-hoop', 'kids-bike', 'sedan', 'suv']) {
      expect(suburbs.getObjectsByProperty('name', id).length, id).toBeGreaterThan(0);
    }
    // Main St's lamps and the one over the turning circle.
    expect(suburbs.getObjectsByProperty('name', 'cobra-lamp').length).toBe(MAIN_LAMPS.length + 1);
  });

  test('a porch light on every few houses (DESIGN §14), some of them dead', () => {
    const lit = HOUSES.filter((h) => h.porch === 'lit').length;
    expect(lit).toBeGreaterThanOrEqual(4);
    expect(lit).toBeLessThanOrEqual(HOUSES.length / 2);
    expect(HOUSES.filter((h) => h.porch === 'dead').length).toBeGreaterThan(0);
  });
});

describe('drawn only within reach of the fog (as D49)', () => {
  test('at the thinnest fog the slider allows, nothing past the reach shows by even a hundredth of a step', () => {
    const fog = SCHEMA.find((entry) => entry.key === 'fog');
    const thinnest = fog && 'min' in fog ? fog.min : 0;
    expect(Math.exp(-((thinnest * SUBURBS_REACH) ** 2)) * 255).toBeLessThan(0.02);
  });

  test('every built-in view of them is within reach, and the view high over the forest is not', () => {
    for (const shot of SUBURBS_SHOTS) expect(suburbsInReach({ x: shot.p[0], z: shot.p[2] }), shot.id).toBe(true);
    for (const [x, z] of [[88, 2], [170, -8], [34, 1.4]] as const) expect(suburbsInReach({ x, z })).toBe(true);
    expect(suburbsInReach({ x: -260, z: 240 })).toBe(false);
  });
});

describe('the layout', () => {
  test('no two lots overlap, and every house stands inside its own lot', () => {
    HOUSES.forEach((h, i) => {
      const lot = lotRect(h);
      const house = footprint(h);
      expect(house.x0 >= lot.x0 && house.x1 <= lot.x1 && house.z0 >= lot.z0 && house.z1 <= lot.z1, h.id).toBe(true);
      for (const other of HOUSES.slice(i + 1)) expect(rectsOverlap(lot, lotRect(other)), `${h.id} and ${other.id}`).toBe(false);
    });
  });

  test('no lot reaches a road, a sidewalk or the turning circle, and every drive and walk meets the sidewalk', () => {
    const [cx, cz] = TURNING_CIRCLE.centre;
    for (const h of HOUSES) {
      const lot = lotRect(h);
      for (const walk of SIDEWALKS) expect(rectsOverlap(lot, walk), h.id).toBe(false);
      for (const [x, z] of [[lot.x0, lot.z0], [lot.x1, lot.z0], [lot.x0, lot.z1], [lot.x1, lot.z1]] as const) {
        expect(distanceToRoad(x, z), h.id).toBeGreaterThan(2.9);
        expect(Math.hypot(x - cx, z - cz), h.id).toBeGreaterThan(TURNING_CIRCLE.radius + 2.9);
      }
      // A drive or walk ends on the lot's front line, which is the sidewalk's back edge (or the circle's).
      for (const strip of [driveway(h), frontWalk(h)]) {
        if (!strip) continue;
        const ends = [[strip.x0, strip.z0], [strip.x1, strip.z1]] as const;
        expect(Math.min(...ends.map(([x, z]) => distanceToRoad(x, z))), h.id).toBeLessThan(3.6);
      }
    }
  });

  test('every tree stands clear of the houses, the drives and the walks', () => {
    expect(TREES.broadleaves.length).toBeGreaterThan(10);
    expect(TREES.pines.length).toBeGreaterThan(60);
    for (const { x, z } of [...TREES.broadleaves, ...TREES.pines]) {
      for (const h of HOUSES) {
        const inside = (r: Rect | null) => !!r && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
        expect(inside(footprint(h)) || inside(driveway(h)) || inside(frontWalk(h)), `${x}, ${z} at ${h.id}`).toBe(false);
      }
    }
  });

  test('the streetlight over the turning circle stands on its sidewalk', () => {
    const [cx, cz] = TURNING_CIRCLE.centre;
    const r = Math.hypot(CIRCLE_LAMP.x - cx, CIRCLE_LAMP.z - cz);
    expect(r).toBeGreaterThan(TURNING_CIRCLE.radius + 0.5);
    expect(r).toBeLessThan(TURNING_CIRCLE.radius + 2.5);
  });

  test('the built-in shots are in presets/shots.json, under the suburbs', () => {
    for (const view of SUBURBS_SHOTS) {
      const shot = (builtinShots as { id: string }[]).find((candidate) => candidate.id === view.id);
      expect(shot).toMatchObject({ ...view, p: [...view.p], area: 'suburbs', builtin: true });
    }
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, and nothing at Clutter 0', () => {
    expect(scatter(SUBURBS_RULES, SUBURBS_CLUTTER_SEED, 0.6)).toEqual(scatter(SUBURBS_RULES, SUBURBS_CLUTTER_SEED, 0.6));
    const none = scatter(SUBURBS_RULES, SUBURBS_CLUTTER_SEED, 0);
    expect(none.flats.length + none.walls.length + none.weeds.length).toBe(0);
    expect(footprints(buildWith((ctx) => buildSuburbsClutter(ctx as ClutterContext, 0))).length).toBe(0);
    expect([...SUBURBS_PROPS, ...SPRINKLERS].filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('at the default 0.6 there are bins at the kerb, sprinklers, leaves, cracks and weeds', () => {
    expect(SUBURBS_PROPS.filter((prop) => prop.rank <= 0.6).length).toBeGreaterThanOrEqual(8);
    expect(SPRINKLERS.filter((sprinkler) => sprinkler.rank <= 0.6).length).toBeGreaterThanOrEqual(10);
    const shown = scatter(SUBURBS_RULES, SUBURBS_CLUTTER_SEED, 0.6);
    expect(shown.flats.filter((flat) => flat.kind === 'leaves').length).toBeGreaterThanOrEqual(30);
    expect(shown.flats.filter((flat) => flat.kind === 'crack').length).toBeGreaterThanOrEqual(20);
    expect(shown.weeds.length).toBeGreaterThanOrEqual(20);
  });
});

describe("step 4.6's textures (DESIGN §7)", () => {
  test.each(SUBURBS_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range', (name) => {
    const { width, height, data } = drawSuburbsTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    expect(drawSuburbsTexture(name).data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
