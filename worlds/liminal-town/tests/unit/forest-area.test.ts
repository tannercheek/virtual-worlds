import { Box3, DataTexture, Group, LineSegments, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import { defaultParams } from '../../src/state/params';
import type { Models } from '../../src/world/assets/models';
import { createDecalMaterials } from '../../src/world/decals';
import { scatterPines } from '../../src/world/forest';
import { WORLD_HALF, ZONES, distanceToLine, distanceToRect, distanceToRoad, type Rect } from '../../src/world/layout';
import { createProps, type PropMaterials } from '../../src/world/props';
import { PixelBuffer } from '../../src/world/textures/pixel-buffer';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { buildCutPiece, buildForestTrail } from '../../src/world/zones/forest-area';
import { FOREST_CLUTTER_SEED, FOREST_FERNS, FOREST_PROPS, forestClutter } from '../../src/world/zones/forest-clutter';
import {
  BENCH,
  CUT,
  CUT_PIECES,
  POLES,
  POLE_SPAN,
  POLE_Z,
  TRAIL,
  TRAIL_CLEAR,
  TRAIL_PIECE,
  TRAIL_WIDTH,
  YARD_LAMP,
  inClearing,
  liningPines,
  pieceInReach,
  type ForestPiece,
} from '../../src/world/zones/forest-layout';
import { FOREST_SHOTS } from '../../src/world/zones/forest-shots';
import { FOREST_TEXTURES, drawForestTexture } from '../../src/world/zones/forest-textures';
import { TRAIL_HEAD } from '../../src/world/zones/park-layout';
import type { ClutterContext, ZoneContext } from '../../src/world/zones/zone';
import { ROAD_VIEWS } from '../e2e/road-views';

/** The forest and trail (step 4.8). */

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

/** Every corner of everything a builder made, out in the world. */
function corners(group: Group): Vector3[] {
  const points: Vector3[] = [];
  group.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof LineSegments)) return;
    const position = object.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) points.push(new Vector3().fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld));
  });
  return points;
}

const pieces: [ForestPiece, (ctx: ZoneContext) => void][] = [
  [TRAIL_PIECE, buildForestTrail],
  ...CUT_PIECES.map((piece) => [piece, buildCutPiece(piece)] as [ForestPiece, (ctx: ZoneContext) => void]),
];
const clutterAtFull = () => buildWith((ctx) => forestClutter(plain)(ctx as ClutterContext, 1));
const PARK = ZONES.find((zone) => zone.id === 'park')?.bounds as Rect;
const LAKESIDE = ZONES.find((zone) => zone.id === 'lakeside')?.bounds as Rect;

describe('the forest stays in the forest (SPEC §9: everything else within ±450)', () => {
  test.each(pieces.map(([piece, build]) => [piece.id, piece, build] as const))('%s: inside the world, off every road and out of every other area', (_, piece, build) => {
    const points = corners(buildWith(build));
    expect(points.length).toBeGreaterThan(100);
    const stray = points.filter(({ x, z }) => {
      if (Math.abs(x) > WORLD_HALF || Math.abs(z) > WORLD_HALF) return true;
      if (distanceToRoad(x, z) < -0.05) return true;
      // The trail's two ends meet the park's trail head and the lakeside plot's edge.
      return ZONES.some((zone) => distanceToRect(x, z, zone.bounds) === 0 && distanceToRect(x, z, { ...zone.bounds, x0: zone.bounds.x0 + 0.15, x1: zone.bounds.x1 - 0.15, z0: zone.bounds.z0 + 0.15, z1: zone.bounds.z1 - 0.15 }) === 0);
    });
    expect(stray.slice(0, 5).map(({ x, z }) => `${x.toFixed(1)}, ${z.toFixed(1)}`)).toEqual([]);
    // And inside the piece's own bounds, give or take a pine's crown, so its distance check is
    // honest. A span of wire may hang on to the next length's first pole.
    const solid = new Group();
    solid.add(...buildWith(build).children.filter((object) => !(object instanceof LineSegments)));
    const outside = corners(solid).filter(({ x, z }) => distanceToRect(x, z, piece.bounds) > 4);
    expect(outside.length).toBe(0);
  });

  test('and so does its clutter, at full Clutter, inside the trail piece it is drawn with', () => {
    const points = corners(clutterAtFull());
    expect(points.length).toBeGreaterThan(500);
    for (const { x, z } of points) {
      expect(ZONES.some((zone) => distanceToRect(x, z, zone.bounds) === 0), `${x}, ${z}`).toBe(false);
      expect(distanceToRoad(x, z)).toBeGreaterThan(0);
    }
    // Drawn only when the trail piece is, so it stays near the trail (the cut's first stretch included).
    const near = { x0: CUT.x0, x1: 130, z0: TRAIL_PIECE.bounds.z0, z1: TRAIL_PIECE.bounds.z1 };
    expect(points.filter(({ x, z }) => distanceToRect(x, z, near) > 2).length).toBe(0);
  });
});

describe('the trail and the cut', () => {
  test("the trail starts at the park's trail head and ends at the lakeside plot's south edge", () => {
    const [first, last] = [TRAIL[0], TRAIL[TRAIL.length - 1]];
    expect(Math.hypot((first?.[0] ?? 0) - TRAIL_HEAD[0], (first?.[1] ?? 0) - TRAIL_HEAD[1])).toBeLessThan(0.5);
    expect(first?.[1]).toBeCloseTo(PARK.z0 + 0.1, 5);
    expect(last?.[1]).toBe(LAKESIDE.z1);
    for (const [x, z] of TRAIL) expect(distanceToRoad(x, z)).toBeGreaterThan(20);
  });

  test('it crosses the cut, under the yard lamp', () => {
    expect(TRAIL.some(([x, z]) => Math.abs(z - CUT.z) < 0.6 && Math.abs(x - YARD_LAMP.poleX) < 4)).toBe(true);
  });

  test('the forest’s scattered pines stay out of the trail and the cut', () => {
    const pines = scatterPines();
    expect(pines.length).toBeGreaterThan(1000);
    for (const { x, z } of pines) {
      expect(inClearing(x, z), `${x}, ${z}`).toBe(false);
      if (z < PARK.z0 && z > LAKESIDE.z1) expect(distanceToLine(x, z, TRAIL)).toBeGreaterThanOrEqual(TRAIL_CLEAR);
    }
  });

  test('its own pines line both, with none on the trail, the cut or the bench', () => {
    const { trail, cut } = liningPines();
    expect(trail.length).toBeGreaterThan(25);
    expect(cut.length).toBeGreaterThan(150);
    for (const { x, z } of [...trail, ...cut]) {
      expect(distanceToLine(x, z, TRAIL)).toBeGreaterThan(TRAIL_CLEAR);
      expect(Math.abs(z - CUT.z) > CUT.half || x < CUT.x0).toBe(true);
      expect(Math.hypot(x - BENCH.x, z - BENCH.z)).toBeGreaterThan(2.5);
      for (const zone of ZONES) expect(distanceToRect(x, z, zone.bounds)).toBeGreaterThan(3.5);
    }
  });

  test('the poles march from Elm St to the edge of the world, 20 m apart, all in the cut', () => {
    expect(POLES[0]).toBeGreaterThan(CUT.x0);
    expect(POLES[POLES.length - 1]).toBeGreaterThan(WORLD_HALF - POLE_SPAN - 3);
    POLES.slice(1).forEach((x, i) => expect(x - (POLES[i] ?? 0)).toBe(POLE_SPAN));
    expect(Math.abs(POLE_Z - CUT.z)).toBeLessThan(CUT.half);
    const built = pieces.slice(1).flatMap(([, build]) => buildWith(build).children);
    expect(built.filter((object) => object instanceof LineSegments).length).toBe(CUT_PIECES.length);
  });

  test("the forest's one light is the mercury yard lamp, and the bench is in its pool", () => {
    const lights = new LightRegistry();
    for (const [, build] of pieces) buildWith(build, lights);
    const all = lights.lights;
    expect(all.length).toBe(1);
    const lamp = all[0];
    expect(lamp?.color().getHexString()).toBe('b9f0c8');
    expect(lamp?.pos.distanceTo(new Vector3(BENCH.x, lamp.pos.y - 5.5, BENCH.z))).toBeLessThan(0.55 * (lamp?.range ?? 0));
  });

  test("it has DESIGN §14's things: the trail sign with its map, a rotting bench, logs and stumps", () => {
    const trail = buildWith(buildForestTrail);
    for (const id of ['trail-sign', 'rotting-bench', 'log', 'stump']) expect(trail.getObjectsByProperty('name', id).length, id).toBe(1);
    expect(TRAIL_WIDTH).toBeGreaterThan(1);
  });
});

describe('the shots', () => {
  test('are in presets/shots.json, under the forest', () => {
    for (const view of FOREST_SHOTS) {
      const shot = (builtinShots as { id: string }[]).find((candidate) => candidate.id === view.id);
      expect(shot).toMatchObject({ ...view, p: [...view.p], area: 'forest', builtin: true });
    }
  });

  test('every one is within reach of the trail and the cut’s first stretch; the view high over the forest reaches no piece', () => {
    for (const { p } of FOREST_SHOTS) {
      expect(pieceInReach(TRAIL_PIECE, { x: p[0], z: p[2] })).toBe(true);
      expect(pieceInReach(CUT_PIECES[0] as ForestPiece, { x: p[0], z: p[2] })).toBe(true);
    }
    const high = ROAD_VIEWS.find((view) => view.id === 'high-forest');
    for (const [piece] of pieces) expect(pieceInReach(piece, { x: high?.p[0] ?? 0, z: high?.p[2] ?? 0 })).toBe(false);
  });
});

describe('the clutter (DESIGN §8)', () => {
  test('is the same every time, nothing at Clutter 0, and only more as it rises', () => {
    expect(FOREST_CLUTTER_SEED).toBe(4848);
    expect(corners(buildWith((ctx) => forestClutter(plain)(ctx as ClutterContext, 0))).length).toBe(0);
    const count = (clutter: number) => FOREST_FERNS.filter((f) => f.rank <= clutter).length + FOREST_PROPS.filter((p) => p.rank <= clutter).length;
    expect(count(0.3)).toBeLessThan(count(0.6));
    expect(count(0.6)).toBeLessThan(count(1));
  });

  test('at the default 0.6 there are ferns, logs, stumps and rocks, none on the trail or the track', () => {
    const shown = FOREST_PROPS.filter((p) => p.rank <= 0.6);
    expect(FOREST_FERNS.filter((f) => f.rank <= 0.6).length).toBeGreaterThanOrEqual(150);
    for (const [kind, least] of [['log', 4], ['stump', 8], ['rock', 2]] as const) expect(shown.filter((p) => p.id === kind).length, kind).toBeGreaterThanOrEqual(least);
    for (const { x, z } of [...FOREST_FERNS, ...FOREST_PROPS]) expect(distanceToLine(x, z, TRAIL)).toBeGreaterThan(TRAIL_WIDTH / 2 + 0.3);
  });
});

describe("step 4.8's textures (DESIGN §7)", () => {
  test.each(FOREST_TEXTURES)('%s is a PS1 size, the same every time, and within the brightness range where it shows', (name) => {
    const { width, height, data } = drawForestTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    expect(drawForestTexture(name).data).toEqual(data);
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
