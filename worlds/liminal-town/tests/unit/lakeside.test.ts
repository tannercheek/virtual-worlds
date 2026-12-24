import { Box3, DataTexture, Group, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { isShot } from '../../src/engine/io';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { NOT_IN_MOODS } from '../../src/state/moods';
import { defaultParams, entryFor } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials } from '../../src/world/decals';
import { scatterPines } from '../../src/world/forest';
import { ROADS, distanceToLine, distanceToRect, distanceToRoad, insideRing, LAKE_SHORE } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import { PixelBuffer } from '../../src/world/textures/pixel-buffer';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { TRAIL as FOREST_TRAIL } from '../../src/world/zones/forest-layout';
import { LONE_FIGURE, LOT_PAD, buildLakeside } from '../../src/world/zones/lakeside';
import { LAKESIDE_CLUTTER_SEED, LAKESIDE_PROPS, LAKESIDE_RULES, buildLakesideClutter } from '../../src/world/zones/lakeside-clutter';
import {
  CAR,
  FIGURE,
  GUARDRAIL,
  LAKESIDE_BOUNDS,
  LAMPS,
  PAD,
  RAIL_OFFSET,
  TRAIL,
  VIEWER,
  WALL_FACE_Z,
  lakesideInReach,
  lakesidePines,
} from '../../src/world/zones/lakeside-layout';
import { LAKESIDE_SHOTS } from '../../src/world/zones/lakeside-shots';
import { LAKESIDE_TEXTURES, drawLakesideTexture } from '../../src/world/zones/lakeside-textures';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';
import { ROAD_VIEWS } from '../e2e/road-views';

/** The lakeside overlook (step 4.9). */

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

function buildWith(build: (ctx: ZoneContext) => void, lights = new LightRegistry()): Group {
  const group = new Group();
  const params = defaultParams();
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

/** Every corner of everything a builder made, out in the world. Hidden things too. */
function corners(group: Group): Vector3[] {
  const points: Vector3[] = [];
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const position = object.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) points.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld));
  });
  return points;
}

const inside = ({ x, z }: Vector3) => distanceToRect(x, z, LAKESIDE_BOUNDS) === 0;

describe('the overlook stays in its plot (SPEC §9: x −40…120, z −330…−230)', () => {
  test('everything it builds, the pines and the lone figure included', () => {
    const points = corners(buildWith(buildLakeside));
    expect(points.length).toBeGreaterThan(1000);
    expect(points.filter((p) => !inside(p)).slice(0, 5).map(({ x, z }) => `${x.toFixed(2)}, ${z.toFixed(2)}`)).toEqual([]);
  });

  test('and so does its clutter, at full Clutter', () => {
    const points = corners(buildWith((ctx) => buildLakesideClutter(ctx as ClutterContext, 1)));
    expect(points.length).toBeGreaterThan(100);
    expect(points.filter((p) => !inside(p)).length).toBe(0);
  });

  test('nothing but its pad stands on Lake Rd, and nothing reaches into the lake', () => {
    const solid = new Group();
    solid.add(...buildWith(buildLakeside).children.filter((object) => object.name !== LOT_PAD));
    for (const { x, z } of corners(solid)) {
      expect(distanceToRoad(x, z), `${x}, ${z}`).toBeGreaterThan(-0.05);
      expect(insideRing(x, z, LAKE_SHORE)).toBe(false);
    }
  });
});

describe('the overlook (DESIGN §14)', () => {
  test('Lake Rd ends at its pad, and the pad reaches the plot’s lake edge', () => {
    const end = ROADS.lake.path[ROADS.lake.path.length - 1] ?? [0, 0];
    expect(end[1]).toBe(PAD.z1);
    expect(end[0] - ROADS.lake.width / 2).toBeGreaterThan(PAD.x0);
    expect(end[0] + ROADS.lake.width / 2).toBeLessThan(PAD.x1);
    expect(PAD.z0).toBe(LAKESIDE_BOUNDS.z0);
  });

  test('has its things: the low wall, the old car, the viewer, a bin, a sign, a guardrail and the lone figure', () => {
    const built = buildWith(buildLakeside);
    for (const id of ['coin-viewer', 'notice-board', 'sedan', 'litter-bin', LONE_FIGURE]) {
      expect(built.getObjectsByProperty('name', id).length, id).toBe(1);
    }
    expect(built.getObjectsByProperty('name', 'cobra-lamp').length).toBe(2);
    // The car is parked side on along the wall, the viewer stands at it, both on the pad.
    expect(CAR.z - WALL_FACE_Z).toBeLessThan(5);
    expect(VIEWER.z - WALL_FACE_Z).toBeLessThan(1);
    expect(GUARDRAIL.length).toBeGreaterThan(30);
  });

  test('the pad is paved, with faded parking bays painted along the wall (owner’s choice, D54)', () => {
    const built = buildWith(buildLakeside);
    expect(built.getObjectsByProperty('name', LOT_PAD).length).toBe(1);
    // Painted lines lie just above the paving: one long line out from the wall and a tick every 6 m.
    const lines = built.children.filter((object) => object instanceof Mesh && Math.abs(object.position.y - (PAD.top + 0.015)) < 1e-6);
    expect(lines.length).toBeGreaterThanOrEqual(7);
    const painted = new Group().add(...lines.map((line) => line.clone()));
    painted.updateMatrixWorld(true);
    for (const { x, z } of corners(painted)) {
      expect(distanceToRect(x, z, PAD)).toBe(0);
      expect(z).toBeGreaterThan(WALL_FACE_Z);
      expect(z - WALL_FACE_Z).toBeLessThan(3);
    }
  });

  test('the guardrail runs along Lake Rd’s lake side, just off its paved edge', () => {
    const line = ROADS.lake;
    for (const [x, z] of GUARDRAIL) {
      expect(distanceToRoad(x, z)).toBeCloseTo(RAIL_OFFSET - line.width / 2, 0);
      expect(z).toBeLessThan(LAKESIDE_BOUNDS.z1);
    }
    // West of the road on its last straight: the side away from the trail.
    const straight = GUARDRAIL.filter(([, z]) => z < -290);
    expect(straight.length).toBeGreaterThan(3);
    for (const [x] of straight) expect(x).toBeLessThan(40);
  });

  test('two sodium lamps: one over the car by the wall, one where the road meets the pad', () => {
    const lights = new LightRegistry();
    buildWith(buildLakeside, lights);
    expect(lights.lights.length).toBe(2);
    const [wall, road] = lights.lights;
    expect(wall?.color().getHexString()).toBe(defaultParams().lampColor.slice(1));
    expect(Math.hypot((wall?.pos.x ?? 0) - CAR.x, (wall?.pos.z ?? 0) - CAR.z)).toBeLessThan(6);
    expect(Math.hypot((road?.pos.x ?? 0) - 40, (road?.pos.z ?? 0) - PAD.z1)).toBeLessThan(8);
    expect(LAMPS.roadEnd.z).toBeGreaterThan(PAD.z1);
  });

  test('the forest’s trail goes on from the plot’s edge to the pad', () => {
    const [first, last] = [TRAIL[0], TRAIL[TRAIL.length - 1]];
    expect(first).toEqual(FOREST_TRAIL[FOREST_TRAIL.length - 1]);
    expect(last?.[1]).toBe(PAD.z1);
    expect(distanceToRect(last?.[0] ?? 0, PAD.z1, PAD)).toBe(0);
    for (const [x, z] of TRAIL) expect(distanceToRoad(x, z)).toBeGreaterThan(10);
  });

  test('pines frame it on both sides, never on the pad, the road, the guardrail or the trail', () => {
    const pines = lakesidePines();
    expect(pines.filter(({ x }) => x < PAD.x0).length).toBeGreaterThan(40);
    expect(pines.filter(({ x }) => x > PAD.x1).length).toBeGreaterThan(40);
    for (const { x, z } of pines) {
      expect(distanceToRect(x, z, PAD)).toBeGreaterThan(2);
      expect(distanceToRoad(x, z)).toBeGreaterThan(2);
      expect(distanceToLine(x, z, GUARDRAIL)).toBeGreaterThan(1);
      expect(distanceToLine(x, z, TRAIL)).toBeGreaterThan(2.5);
    }
    // The forest's own scattered pines keep out of the plot, as they do every area.
    for (const { x, z } of scatterPines()) expect(distanceToRect(x, z, LAKESIDE_BOUNDS)).toBeGreaterThan(0);
  });
});

describe('the lone figure (DESIGN §11)', () => {
  test('is one still mesh, never merged, hidden until a shot turns it on', () => {
    const figures = buildWith(buildLakeside).getObjectsByProperty('name', LONE_FIGURE);
    expect(figures.length).toBe(1);
    const figure = figures[0] as Mesh;
    expect(figure).toBeInstanceOf(Mesh);
    expect(figure.visible).toBe(false);
    expect(figure.userData.static).toBe(false);
    const box = new Box3().setFromObject(figure);
    expect(box.max.y - box.min.y).toBeGreaterThan(1.6);
    expect(box.max.y - box.min.y).toBeLessThan(1.9);
  });

  test('stands at the wall, at least 15 m from the hero shot he belongs in (nearer, the town hides him)', () => {
    expect(FIGURE.nearest).toBe(15);
    expect(FIGURE.z - WALL_FACE_Z).toBeLessThan(0.6);
    const [x, , z] = LAKESIDE_SHOTS[0].p;
    expect(Math.hypot(x - FIGURE.x, z - FIGURE.z)).toBeGreaterThanOrEqual(15);
  });

  test('is a setting that starts off, is no part of a mood, and that a shot can keep', () => {
    expect(entryFor('figure')).toMatchObject({ type: 'select', default: 0 });
    expect(defaultParams().figure).toBe(0);
    expect(NOT_IN_MOODS).toContain('figure');
    const shot = { id: 'view-1', name: 'View 1', area: 'lakeside', p: [0, 1.6, 0], yaw: 0, pitch: 0, fov: 55 };
    expect(isShot({ ...shot, figure: true })).toBe(true);
    expect(isShot({ ...shot, figure: 'yes' })).toBe(false);
  });

  test('no built-in shot shows him (DESIGN §11: empty by default)', () => {
    for (const shot of builtinShots as { figure?: boolean }[]) expect(shot.figure).toBeUndefined();
  });
});

describe('the shots', () => {
  test('are in presets/shots.json, under the lakeside', () => {
    for (const view of LAKESIDE_SHOTS) {
      const shot = (builtinShots as { id: string }[]).find((candidate) => candidate.id === view.id);
      expect(shot).toMatchObject({ ...view, p: [...view.p], area: 'lakeside', builtin: true });
    }
  });

  test('match DESIGN §14: 1.6 m eyes, at 55°, 45° and 50°', () => {
    expect(LAKESIDE_SHOTS.map((shot) => shot.fov)).toEqual([55, 45, 50]);
    expect(LAKESIDE_SHOTS[0].p[1] - PAD.top).toBeCloseTo(1.6, 5);
    expect(LAKESIDE_SHOTS[1].p[1] - PAD.top).toBeCloseTo(1.6, 5);
  });

  test('every one is within reach; the view high over the forest is not', () => {
    for (const { p } of LAKESIDE_SHOTS) expect(lakesideInReach({ x: p[0], z: p[2] })).toBe(true);
    const high = ROAD_VIEWS.find((view) => view.id === 'high-forest');
    expect(lakesideInReach({ x: high?.p[0] ?? 0, z: high?.p[2] ?? 0 })).toBe(false);
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, nothing at Clutter 0, and only more as it rises', () => {
    expect(LAKESIDE_CLUTTER_SEED).toBe(4949);
    expect(corners(buildWith((ctx) => buildLakesideClutter(ctx as ClutterContext, 0))).length).toBe(0);
    const count = (clutter: number) => corners(buildWith((ctx) => buildLakesideClutter(ctx as ClutterContext, clutter))).length;
    expect(count(0.3)).toBeLessThan(count(0.6));
    expect(count(0.6)).toBeLessThan(count(1));
  });

  test('puddles on the wet pad, weeds at the wall’s foot, rocks among the pines', () => {
    expect(LAKESIDE_RULES.flats.find((rule) => rule.kind === 'puddle')?.surface.top).toBe(PAD.top);
    expect(LAKESIDE_RULES.weeds[0]?.edges.length).toBeGreaterThan(0);
    for (const { x, z } of LAKESIDE_PROPS) expect(distanceToRect(x, z, PAD)).toBeGreaterThan(2);
  });
});

describe("step 4.9's textures (DESIGN §7)", () => {
  test.each(LAKESIDE_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range', (name) => {
    const { width, height, data } = drawLakesideTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    expect(drawLakesideTexture(name).data).toEqual(data);
    for (let i = 0; i < data.length; i += 4) {
      const brightest = Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0);
      expect(brightest).toBeLessThanOrEqual(0.85 * 255);
      expect(brightest).toBeGreaterThanOrEqual(0.12 * 255);
    }
  });
});
