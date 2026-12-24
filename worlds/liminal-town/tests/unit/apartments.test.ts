import { Box3, DataTexture, Group, Mesh, Vector3, type Object3D } from 'three';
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
import { buildApartmentRoom, canSeeHome, homeWindow } from '../../src/world/zones/apartment-room';
import { DRIVEWAY, FOG_REACH, apartmentsInReach, buildApartments } from '../../src/world/zones/apartments';
import { SCHEMA } from '../../src/state/params';
import {
  APARTMENTS_CLUTTER_SEED,
  APARTMENTS_PROPS,
  APARTMENTS_RULES,
  buildApartmentsClutter,
} from '../../src/world/zones/apartments-clutter';
import {
  BLOCKS,
  COURTYARD,
  FLOOR_HEIGHT,
  HOME,
  HOME_ROOM,
  PANEL,
  WALL_TOP,
  WINDOW,
  panelCentre,
  panelCount,
  windowWidth,
} from '../../src/world/zones/apartments-layout';
import { APARTMENT_TEXTURES, drawApartmentTexture } from '../../src/world/zones/apartments-textures';
import { scatter } from '../../src/world/decals';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The apartment blocks and the 4th-floor apartment (step 4.4). */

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

const BOUNDS = ZONES.find((zone) => zone.id === 'apartments')?.bounds as Rect;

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

describe('the apartment blocks stay inside their bounds (SPEC §9)', () => {
  test('the plot is SPEC §9\'s', () => {
    expect(BOUNDS).toEqual({ x0: -110, x1: -45, z0: -150, z1: -60 });
  });

  // Only the lanes' and paths' mouths cross the 2 m verge to Elm St's sidewalk (D49).
  test('everything it builds is inside x −110…−45, z −150…−60, but the driveways to Elm St', () => {
    const town = buildWith(buildApartments);
    expect(footprints(town).length).toBeGreaterThan(500);
    expect(footprints(town).filter(({ name, box }) => name !== DRIVEWAY && outside(box, 0.1)).map(({ name }) => name)).toEqual([]);
    const driveways = footprints(town).filter(({ name }) => name === DRIVEWAY);
    expect(driveways.length).toBe(4);
    for (const { box } of driveways) expect(box.max.x).toBeCloseTo(-43, 5);
  });

  test('and so does its clutter, at full Clutter', () => {
    const clutter = buildWith((ctx) => buildApartmentsClutter(ctx as ClutterContext, 1));
    expect(footprints(clutter).length).toBeGreaterThan(50);
    expect(footprints(clutter).filter(({ box }) => outside(box, 0.05)).map(({ name }) => name)).toEqual([]);
  });

  test('the room has its desk, CRT, keyboard, mug, lamp, books, radiator, curtains and chair, and the courtyard its playground', () => {
    const town = buildWith((ctx) => {
      buildApartments(ctx);
      buildApartmentRoom(ctx);
    });
    for (const id of ['desk', 'crt-monitor', 'keyboard', 'mug', 'table-lamp', 'books', 'radiator', 'curtains', 'chair', 'pc-tower', 'swings', 'slide', 'climbing-frame']) {
      expect(town.getObjectsByProperty('name', id).length, id).toBe(1);
    }
  });
});

describe('drawn only within reach of the fog (D49)', () => {
  test('at the thinnest fog the slider allows, nothing past the reach shows by even a hundredth of a step', () => {
    const fog = SCHEMA.find((entry) => entry.key === 'fog');
    const thinnest = fog && 'min' in fog ? fog.min : 0;
    expect(thinnest).toBeGreaterThan(0);
    const left = Math.exp(-((thinnest * FOG_REACH) ** 2));
    expect(left * 255).toBeLessThan(0.02);
  });

  test('every built-in view of the area is within reach, and the view high over the forest is not', () => {
    for (const [x, z] of [[-69.95, -97.1], [-91, -108], [-34, -45], [-205, -30], [0, 0]] as const) {
      expect(apartmentsInReach({ x, z }), `${x}, ${z}`).toBe(true);
    }
    expect(apartmentsInReach({ x: -260, z: 240 })).toBe(false);
  });
});

describe('the blocks (DESIGN §6, §14)', () => {
  test('four 5-storey slabs at 2.8 m a floor, each a whole number of 3 m panels long', () => {
    expect(BLOCKS.length).toBe(4);
    expect(WALL_TOP).toBeCloseTo(5 * 2.8, 10);
    for (const block of BLOCKS) {
      const lengthwise = block.front === 'pz' || block.front === 'nz';
      const length = lengthwise ? block.x1 - block.x0 : block.z1 - block.z0;
      expect(panelCount(block) * PANEL, block.id).toBeCloseTo(length, 10);
    }
  });

  test("no two blocks touch, and each faces the courtyard", () => {
    for (const a of BLOCKS) {
      for (const b of BLOCKS) {
        if (a === b) continue;
        const apart = a.x1 <= b.x0 || b.x1 <= a.x0 || a.z1 <= b.z0 || b.z1 <= a.z0;
        expect(apart, `${a.id} and ${b.id}`).toBe(true);
      }
      const front = { pz: a.z1, nz: a.z0, px: a.x1, nx: a.x0 }[a.front];
      const edge = { pz: COURTYARD.z0, nz: COURTYARD.z1, px: COURTYARD.x0, nx: COURTYARD.x1 }[a.front];
      expect(front, a.id).toBe(edge);
    }
  });

  test('windows fit their panels and sit between floor and ceiling', () => {
    for (let i = 0; i < 15; i++) expect(windowWidth(i)).toBeLessThan(PANEL - 0.8);
    expect(WINDOW.centre - WINDOW.height / 2).toBeGreaterThan(0.76);
    expect(WINDOW.centre + WINDOW.height / 2).toBeLessThan(FLOOR_HEIGHT - 0.2);
  });
});

describe('the 4th-floor apartment', () => {
  test('is on the 4th floor, about 10 m up at eye height, behind a wide window', () => {
    expect(HOME.floor).toBe(3);
    expect(HOME_ROOM.y0 + 1.6).toBeCloseTo(10, 0);
    expect(windowWidth(HOME.panel)).toBe(WINDOW.double);
  });

  test('its window is inside the room, and the room inside its block, clear of the next windows', () => {
    const w = homeWindow();
    expect(w.x0).toBeGreaterThan(HOME_ROOM.x0);
    expect(w.x1).toBeLessThan(HOME_ROOM.x1);
    expect(w.head).toBeLessThan(HOME_ROOM.y1);
    const { block } = w;
    expect(HOME_ROOM.x0).toBeGreaterThan(block.x0);
    expect(HOME_ROOM.x1).toBeLessThan(block.x1);
    expect(HOME_ROOM.z0).toBeGreaterThan(block.z0);
    expect(HOME_ROOM.z1).toBeLessThan(block.z1);
    for (const next of [HOME.panel - 1, HOME.panel + 1]) {
      const centre = panelCentre(block, next);
      const half = windowWidth(next) / 2;
      expect(centre + half < HOME_ROOM.x0 - 0.15 || centre - half > HOME_ROOM.x1 + 0.15, `panel ${next}`).toBe(true);
    }
  });

  test('is drawn only when the camera is inside its block, the one place it can be seen from', () => {
    const room = new Box3(new Vector3(HOME_ROOM.x0, HOME_ROOM.y0, HOME_ROOM.z0), new Vector3(HOME_ROOM.x1, HOME_ROOM.y1, HOME_ROOM.z1));
    expect(canSeeHome(room.getCenter(new Vector3()))).toBe(true);
    // Every built-in view of it is from inside.
    expect(canSeeHome(new Vector3(-69.95, 10, -97.1))).toBe(true);
    expect(canSeeHome(new Vector3(-70.3, 9.7, -95.5))).toBe(true);
    // From the courtyard, the street, or high over the forest, it's hidden inside the block.
    for (const [x, y, z] of [[-80, 1, -108], [-41, 1.6, -92], [-260, 70, 240], [-70, 20, -92]] as const) {
      expect(canSeeHome(new Vector3(x, y, z)), `${x}, ${y}, ${z}`).toBe(false);
    }
  });

  test("the lamp's flicker ends where it began, and holds steady at Interior flicker 0", () => {
    for (const loop of [2.5, 6, 10]) expect(flicker.bulb(1, loop, 1, 44)).toBeCloseTo(flicker.bulb(0, loop, 1, 44), 10);
    expect(flicker.bulb(0.37, 6, 0, 44)).toBe(1);
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, and nothing at Clutter 0', () => {
    expect(scatter(APARTMENTS_RULES, APARTMENTS_CLUTTER_SEED, 0.6)).toEqual(scatter(APARTMENTS_RULES, APARTMENTS_CLUTTER_SEED, 0.6));
    const none = scatter(APARTMENTS_RULES, APARTMENTS_CLUTTER_SEED, 0);
    expect(none.flats.length + none.walls.length + none.weeds.length).toBe(0);
    const empty = buildWith((ctx) => buildApartmentsClutter(ctx as ClutterContext, 0));
    expect(footprints(empty).length).toBe(0);
    expect(APARTMENTS_PROPS.filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('at the default 0.6 there is oil, cracks, stains and weeds', () => {
    const shown = scatter(APARTMENTS_RULES, APARTMENTS_CLUTTER_SEED, 0.6);
    expect(shown.flats.filter((flat) => flat.kind === 'oil').length).toBeGreaterThanOrEqual(5);
    expect(shown.flats.length).toBeGreaterThanOrEqual(40);
    expect(shown.walls.length).toBeGreaterThanOrEqual(6);
    expect(shown.weeds.length).toBeGreaterThanOrEqual(20);
  });
});

describe("step 4.4's textures (DESIGN §7)", () => {
  test.each(APARTMENT_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range', (name) => {
    const { width, height, data } = drawApartmentTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    expect(drawApartmentTexture(name).data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
