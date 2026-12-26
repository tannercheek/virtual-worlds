import { Box3, Color, DataTexture, Group, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry, selectNearest } from '../../src/engine/lights';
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
import { roomFogShare } from '../../src/world/room-fog';
import { buildSchoolHall } from '../../src/world/zones/school-hall';
import {
  CEILING_Y,
  CLASSROOM,
  CORRIDOR,
  DOORWAY,
  FLOOR_Y,
  FRONT_DOORS,
  LOBBY,
  LOCKERS,
  LOCKER,
  SCHOOL_WING,
  SHUT_DOORS,
  canSeeHall,
} from '../../src/world/zones/school-hall-layout';
import type { HallMaterials } from '../../src/world/zones/school-hall-materials';
import { HALL_TEXTURES, drawHallTexture } from '../../src/world/zones/school-hall-textures';
import { buildHallThings } from '../../src/world/zones/school-hall-things';
import { HALL_SHOTS, SCHOOL_SHOTS } from '../../src/world/zones/school-shots';
import { SCHOOL_TEXTURES, drawSchoolTexture } from '../../src/world/zones/school-textures';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';

/** The school (step 4.7) and its hallway (step 7.9). */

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
    for (const view of [...SCHOOL_SHOTS, ...HALL_SHOTS]) {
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

describe('inside the school (step 7.9)', () => {
  const things = footprints(buildWith((ctx) => buildHallThings(ctx, anything<HallMaterials>())));
  const rooms = [CORRIDOR, LOBBY, CLASSROOM, { x0: DOORWAY.x0, x1: DOORWAY.x1, z0: CORRIDOR.z1, z1: CLASSROOM.z0 }];
  /** What stands in a stretch of floor, but for papers and mats lying flat on it. */
  const standingIn = ({ x0, x1, z0, z1 }: Rect) =>
    things.filter(({ box }) => box.max.y > FLOOR_Y + 0.02 && box.min.y < FLOOR_Y + 1.9 && box.max.x > x0 && box.min.x < x1 && box.max.z > z0 && box.min.z < z1);

  test('everything stands inside one of its rooms, between floor and ceiling', () => {
    expect(things.length).toBeGreaterThan(250);
    const e = 1e-3;
    for (const { box } of things) {
      const { min, max } = box;
      const where = `${min.x.toFixed(2)},${min.y.toFixed(2)},${min.z.toFixed(2)}`;
      expect(rooms.some((r) => min.x >= r.x0 - e && max.x <= r.x1 + e && min.z >= r.z0 - e && max.z <= r.z1 + e), where).toBe(true);
      expect(min.y >= FLOOR_Y - e && max.y <= CEILING_Y + e, where).toBe(true);
    }
  });

  test('the middle of the corridor, the front doors and the classroom doorway are clear', () => {
    expect(standingIn({ ...CORRIDOR, x1: CORRIDOR.x1 - 0.5, z0: 54.7, z1: 56.3 })).toEqual([]);
    expect(standingIn({ x0: FRONT_DOORS.x0, x1: FRONT_DOORS.x1, z0: LOBBY.z0, z1: LOBBY.z1 })).toEqual([]);
    expect(standingIn({ x0: DOORWAY.x0 + 0.03, x1: DOORWAY.x1, z0: CORRIDOR.z1 - 1, z1: CLASSROOM.z0 + 1 })).toEqual([]);
  });

  test('no lockers stand across a door, and every row is whole lockers', () => {
    for (const side of ['north', 'south'] as const) {
      const doors = [...SHUT_DOORS[side], ...(side === 'south' ? [(DOORWAY.x0 + DOORWAY.x1) / 2] : [])];
      for (const [x0, x1] of LOCKERS[side]) {
        expect((x1 - x0) / LOCKER.width).toBeCloseTo(Math.round((x1 - x0) / LOCKER.width), 6);
        for (const door of doors) expect(x1 <= door - 0.55 || x0 >= door + 0.55, `${side} ${x0} and ${door}`).toBe(true);
      }
    }
  });

  test('it all fits within the school, and is the same every time', () => {
    const build = () => footprints(buildWith(buildSchoolHall)).map(({ box }) => box);
    const hall = build();
    for (const { min, max } of hall) {
      expect(min.x >= SCHOOL_WING.x0 && max.x <= SCHOOL_WING.x1 && min.z >= SCHOOL_WING.z0 && max.z <= SCHOOL_WING.z1 + 1e-6).toBe(true);
    }
    expect(build()).toEqual(hall);
  });

  test("it's seen from inside and from in front of its doors, and from nowhere else", () => {
    const from = (x: number, z: number, y = 1.6) => canSeeHall({ x, y, z });
    expect([from(0, 55.5), from(8, 62.8), from(8, 70), from(-10, 79), from(10, 200)]).toEqual([true, true, true, true, true]);
    expect([from(8, 45), from(0, 0), from(-40, 55), from(40, 62), from(8, 55, 30)]).toEqual([false, false, false, false, false]);
  });

  test('it takes the usual thin fog from inside, and up to 70 % from the car park (D77)', () => {
    expect(roomFogShare({ x: 8, z: 62.9 }, SCHOOL_WING)).toBeCloseTo(0.22, 10);
    const walkingAway = [0, 1, 3, 10, 40].map((away) => roomFogShare({ x: 8, z: SCHOOL_WING.z1 + away }, SCHOOL_WING));
    expect(walkingAway).toEqual([...walkingAway].sort((a, b) => a - b));
    expect(walkingAway.at(-1)).toBe(0.7);
  });

  test("its lights take no slots from rooms in view elsewhere", () => {
    const lights = new LightRegistry();
    const plainLight = { kind: 'tube', interior: true, range: 8, color: () => new Color(), intensity: () => 1 } as const;
    const shut = lights.add({ ...plainLight, pos: [0, 0, 1], seenFrom: ({ z }) => z > 0 });
    const open = lights.add({ ...plainLight, pos: [0, 0, -30] });
    expect(selectNearest(lights.lights, new Vector3(0, 0, -1), 4)).toEqual([open]);
    expect(selectNearest(lights.lights, new Vector3(0, 0, 2), 4)).toEqual([shut, open]);
  });
});

describe("steps 4.7's and 7.9's textures (DESIGN §7)", () => {
  const all = [
    ...SCHOOL_TEXTURES.map((name) => [name, () => drawSchoolTexture(name)] as const),
    ...HALL_TEXTURES.map((name) => [name, () => drawHallTexture(name)] as const),
  ];
  test.each(all)('%s is a PS1 size, the same every time, and within the brightness range', (_, draw) => {
    const { width, height, data } = draw();
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    expect(draw().data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
