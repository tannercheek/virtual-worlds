import { Box3, BoxGeometry, DataTexture, Group, Mesh, Vector3, type BufferGeometry, type Object3D, type ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { describe, expect, test, vi } from 'vitest';
import { frameCount, t01 } from '../../src/engine/clock';
import { LightRegistry, flicker } from '../../src/engine/lights';
import { NOT_IN_MOODS } from '../../src/state/moods';
import { defaultParams, entryFor, setFromText } from '../../src/state/params';
import { psxMaterial } from '../../src/engine/psx-material';
import { middleBulb } from '../../src/world/holiday/bulb';
import { CHRISTMAS } from '../../src/world/holiday/christmas';
import { CHRISTMAS_ROOMS } from '../../src/world/holiday/christmas-rooms';
import { createHolidayLayer, holidayModels } from '../../src/world/holiday/layer';
import { Dressing, addPiece } from '../../src/world/holiday/pieces';
import { bulbsOf, hasString, holidayAll, holidayPieces, type HolidayPiece, type HolidayRules } from '../../src/world/holiday/scatter';
import { drawBulbs } from '../../src/world/holiday/textures';
import { PixelBuffer } from '../../src/world/textures/pixel-buffer';
import { distanceToRoad, type Rect } from '../../src/world/layout';
import { FALLBACKS, type PropMaterials } from '../../src/world/props';
import { BLOCKS, faceAt, panelCentre } from '../../src/world/zones/apartments-layout';
import { buildApartmentRoom } from '../../src/world/zones/apartment-room';
import { buildDiner } from '../../src/world/zones/diner';
import { buildMotel } from '../../src/world/zones/motel';
import { HOUSES, spans, toWorld } from '../../src/world/zones/suburbs-layout';
import type { ZoneContext } from '../../src/world/zones/zone';
import builtinShots from '../../presets/shots.json';

// Words and neon need a web page to draw in, and the rooms are built here only for their walls.
vi.mock('../../src/world/textures/labels', () => ({ labelTexture: () => new DataTexture(new Uint8Array(4), 1, 1) }));
vi.mock(import('../../src/world/textures/signs'), async (importOriginal) => ({
  ...(await importOriginal()),
  drawn: () => new PixelBuffer(1, 1),
}));

/**
 * A swag like Kenney's: a wire and three bulbs, each a cap in the wire's colour over coloured
 * glass. The middle bulb is the one to take.
 */
function strand(): BufferGeometry {
  const block = (x: number, bottom: number, width: number, height: number, swatch: number) => {
    const made = new BoxGeometry(width, height, 0.06, width > 1 ? 40 : 1).translate(x, bottom + height / 2, 0);
    const uv = made.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, swatch, 0.5);
    return made.toNonIndexed();
  };
  const bulbs = [-0.4, 0, 0.4].flatMap((x) => [block(x, 0.1, 0.06, 0.05, 0.84), block(x, 0, 0.06, 0.1, 0.47)]);
  return mergeGeometries([block(0, 0.2, 1.2, 0.02, 0.84), ...bulbs]) as BufferGeometry;
}

const plain = psxMaterial();
const stub: PropMaterials = new Proxy({}, { get: (_, key) => (key === 'town' ? stub : plain) }) as unknown as PropMaterials;
/** The models as the town has them with the pack, but with a tree that needs no file. */
const MODELS = {
  imported: (id: string) => (id === 'holiday-lights' ? new Group().add(new Mesh(strand(), plain)) : null),
  place: (): Object3D => FALLBACKS.smallTree(stub),
};
const WITH_KIT = holidayModels(MODELS);
const WITHOUT_KIT = holidayModels({ ...MODELS, imported: () => null });

const LEVELS = [0, 0.1, 0.25, 0.5, 0.6, 0.8, 1];
const areas = CHRISTMAS.map((rules) => [rules.area, rules] as const);
const total = (rules: HolidayRules) => holidayAll(rules).length;

describe('the holiday scatter (step 6.1, DESIGN §18)', () => {
  test.each(areas)('%s: the same seed and clutter give the same pieces, down to each bulb', (_, rules) => {
    for (const clutter of LEVELS) {
      const [a, b] = [holidayPieces(rules, clutter), holidayPieces(rules, clutter)];
      expect(a).toEqual(b);
      expect(a.map(bulbsOf)).toEqual(b.map(bulbsOf));
    }
  });

  test.each(areas)('%s: at clutter 0 only its anchors (rank 0) are up', (_, rules) => {
    expect(holidayPieces(rules, 0)).toEqual(holidayAll(rules).filter((piece) => piece.rank === 0));
  });

  test('downtown, the gas station, the motel, the apartments, the suburbs and all three rooms each have an anchor', () => {
    const anchored = CHRISTMAS.filter((rules) => holidayPieces(rules, 0).length > 0).map((rules) => rules.area);
    expect(anchored).toEqual(['downtown', 'gas-station', 'motel', 'apartments', 'suburbs', 'diner', 'motel-room', 'apartment-room']);
  });

  test.each(areas)('%s: turning clutter up only adds pieces, never moving or changing one', (_, rules) => {
    let before: HolidayPiece[] = [];
    for (const clutter of LEVELS) {
      const now = holidayPieces(rules, clutter);
      for (const piece of before) expect(now).toContainEqual(piece);
      expect(new Set(now.map((piece) => piece.id)).size).toBe(now.length);
      before = now;
    }
    expect(before).toHaveLength(total(rules));
  });

  test('a different seed picks other places, but keeps the placed ones', () => {
    const suburbs = CHRISTMAS.find((rules) => rules.area === 'suburbs') as HolidayRules;
    const moved = holidayAll({ ...suburbs, seed: suburbs.seed + 1 });
    expect(moved.map((p) => p.piece)).not.toEqual(holidayAll(suburbs).map((p) => p.piece));
    expect(moved.slice(0, suburbs.placed.length).map((p) => p.piece)).toEqual(suburbs.placed.map((p) => p.piece));
  });
});

describe('quiet, never tacky (DESIGN §18)', () => {
  test('about one string in three is coloured, with one in every area that has strings', () => {
    const strings = CHRISTMAS.map((rules) => holidayAll(rules).filter(({ piece }) => hasString(piece)));
    const share = strings.flat().filter((piece) => piece.coloured).length / strings.flat().length;
    expect(share).toBeGreaterThan(0.25);
    expect(share).toBeLessThan(0.42);
    // The apartment's own string is warm white: its area's coloured one is across the courtyard.
    const outdoors = strings.filter((_, i) => !CHRISTMAS_ROOMS.includes(CHRISTMAS[i] as HolidayRules));
    for (const inArea of outdoors) if (inArea.length > 0) expect(inArea.some((piece) => piece.coloured)).toBe(true);
  });

  test('a coloured string is among the anchors', () => {
    const anchors = CHRISTMAS.flatMap((rules) => holidayPieces(rules, 0));
    expect(anchors.some((piece) => piece.coloured && hasString(piece.piece))).toBe(true);
  });

  test('some bulbs are dead and a few fade, but most just burn', () => {
    const states = CHRISTMAS.flatMap(holidayAll).flatMap(bulbsOf).map((bulb) => bulb.state);
    const share = (match: (state: string) => boolean) => states.filter(match).length / states.length;
    expect(share((s) => s === 'dead')).toBeGreaterThan(0.04);
    expect(share((s) => s === 'dead')).toBeLessThan(0.18);
    expect(share((s) => s.startsWith('fade'))).toBeGreaterThan(0.06);
    expect(share((s) => s.startsWith('fade'))).toBeLessThan(0.25);
  });

  test('at most one house in three is dressed', () => {
    const suburbs = CHRISTMAS.find((rules) => rules.area === 'suburbs') as HolidayRules;
    const boxes = holidayAll(suburbs).filter(({ piece }) => piece.kind !== 'kerb-tree').map(boundsOf);
    const dressed = HOUSES.filter((h) => {
      const { body } = spans(h);
      const [x, z] = toWorld(h, (body.x0 + body.x1) / 2, 0);
      return boxes.some((b) => Math.hypot((b.min.x + b.max.x) / 2 - x, (b.min.z + b.max.z) / 2 - z) < h.width * 0.6);
    });
    expect(dressed.length).toBeGreaterThanOrEqual(4);
    expect(dressed.length).toBeLessThanOrEqual(HOUSES.length / 3);
  });

  test("the bulbs are DESIGN §4.2's light colours at the tip, the coloured ones a little faded, darker toward the cap", () => {
    const { data, width, height } = drawBulbs();
    const allowed = ['ffc890', 'ff4a64', '8fb0ff', 'ffb833', 'b9f0c8'].map((hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)));
    expect(width).toBe(allowed.length);
    allowed.forEach((colour, x) => {
      const k = x === 0 ? 1 : 0.86;
      colour.forEach((value, channel) => {
        const up = Array.from({ length: height }, (_, y) => data[(y * width + x) * 4 + channel] ?? 0);
        expect(Math.abs((up[0] ?? 0) - value * k)).toBeLessThanOrEqual(1);
        for (let y = 1; y < height; y++) expect(up[y]).toBeLessThanOrEqual(up[y - 1] ?? 0);
      });
    });
  });
});

/** The piece as it's really built, so nothing it's made of is left out. */
function meshesOf(piece: HolidayPiece): Object3D[] {
  const dressing = new Dressing();
  addPiece(dressing, piece, WITH_KIT);
  for (const model of dressing.models) model.updateMatrixWorld(true);
  const material = {} as never;
  const faces = [dressing.plain, ...Object.values(dressing.bulbs), dressing.indoors.plain, dressing.indoors.bulbs].filter((some) => !some.isEmpty);
  return [...faces.map((some) => some.build(material)), ...(dressing.hasTreeWindow ? [dressing.treeWindows.build(material)] : []), ...dressing.models];
}

function boundsOf(piece: HolidayPiece): Box3 {
  const box = new Box3();
  for (const mesh of meshesOf(piece)) box.expandByObject(mesh);
  return box;
}

/**
 * Where someone going through a door would be: as wide as the door and as tall, from a hand's
 * width in front of it to a big step out. A wreath on the door itself is meant to be there.
 */
const HAND = 0.25;
const STEP = 1.4;
const HALF_DOOR = 0.45;
/** Over the tallest door and its step. */
const DOOR_HEIGHT = 2.35;
const DOORWAYS: readonly Rect[] = [
  { x0: 4 - HALF_DOOR, x1: 4 + HALF_DOOR, z0: 7 - STEP, z1: 7 - HAND },
  { x0: -218 + HAND, x1: -218 + STEP, z0: -6.8 - HALF_DOOR, z1: -6.8 + HALF_DOOR },
  ...[24.5, 37.5].map((x) => ({ x0: x - HALF_DOOR, x1: x + HALF_DOOR, z0: 11 - STEP, z1: 11 - HAND })),
  ...HOUSES.map((h) => {
    const { door } = spans(h);
    const corners = [toWorld(h, door - HALF_DOOR, HAND), toWorld(h, door + HALF_DOOR, STEP)];
    return cover(corners);
  }),
  ...BLOCKS.flatMap((block) =>
    block.entrances.map((panel) => {
      const along = panelCentre(block, panel);
      const at = faceAt(block, 'front');
      const out = block.front === 'pz' || block.front === 'px' ? 1 : -1;
      const alongX = block.front === 'pz' || block.front === 'nz';
      const corners = [HAND, STEP].map((d, i) => {
        const a = along + (i === 0 ? -HALF_DOOR : HALF_DOOR);
        return alongX ? ([a, at + out * d] as const) : ([at + out * d, a] as const);
      });
      return cover(corners);
    }),
  ),
];

function cover(points: readonly (readonly [number, number])[]): Rect {
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);
  return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
}

describe('where things are', () => {
  const built = CHRISTMAS.flatMap((rules) => holidayAll(rules).map((piece) => ({ id: `${rules.area} ${piece.id}`, piece, rules, box: boundsOf(piece) })));

  test('every piece is inside its area', () => {
    for (const { id, rules, box } of built) {
      const { x0, x1, z0, z1 } = rules.bounds;
      expect(box.min.x >= x0 && box.max.x <= x1 && box.min.z >= z0 && box.max.z <= z1, id).toBe(true);
    }
  });

  test('nothing is in or over a road', () => {
    for (const { id, box } of built) {
      for (const x of [box.min.x, box.max.x]) for (const z of [box.min.z, box.max.z]) {
        expect(distanceToRoad(x, z), id).toBeGreaterThan(0);
      }
    }
  });

  test("nothing hangs in front of the laundromat's sign (D60)", () => {
    for (const { id, box } of built) {
      const onSidewalk = box.max.x > -18 && box.min.x < -6 && box.max.z > -6.6 && box.min.z < -4;
      expect(onSidewalk, id).toBe(false);
    }
  });

  test('nothing is in a doorway', () => {
    for (const { id, piece } of built) {
      // Corner by corner, since a string that turns down a porch post spans the door it frames.
      for (const mesh of meshesOf(piece)) {
        // A whole model stands well clear of any door: its box is checked against the roads above.
        if (!(mesh instanceof Mesh)) continue;
        const at = mesh.geometry.getAttribute('position');
        for (let i = 0; i < at.count; i++) {
          const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
          if (y > DOOR_HEIGHT) continue;
          expect(DOORWAYS.some((door) => x > door.x0 && x < door.x1 && z > door.z0 && z < door.z1), id).toBe(false);
        }
      }
    }
  });
});

describe('the three rooms (step 6.2)', () => {
  const pieces = CHRISTMAS_ROOMS.flatMap((rules) => holidayAll(rules).map((piece) => ({ id: `${rules.area} ${piece.id}`, area: rules.area, piece })));

  /** The boxes the room's own builder keeps the rain and snow out of. */
  const dryVolumes = (build: (ctx: ZoneContext) => void): Box3[] => {
    const dry: Box3[] = [];
    build({
      add: () => undefined,
      materials: stub,
      models: { place: () => new Group() },
      props: { place: () => new Group() },
      textures: {},
      lights: new LightRegistry(),
      weather: {
        addDryVolume: (min: readonly [number, number, number], max: readonly [number, number, number]) =>
          dry.push(new Box3(new Vector3(...min), new Vector3(...max))),
        addGlass: () => undefined,
      },
      params: defaultParams(),
      onFrame: () => undefined,
    } as unknown as ZoneContext);
    return dry;
  };
  const DRY: Record<string, Box3[]> = {
    diner: dryVolumes(buildDiner),
    'motel-room': dryVolumes(buildMotel),
    'apartment-room': dryVolumes(buildApartmentRoom),
  };

  test('every piece is inside its room, where no rain or snow falls', () => {
    for (const { id, area, piece } of pieces) {
      const box = boundsOf(piece);
      expect(DRY[area]?.some((dry) => dry.containsBox(box)), id).toBe(true);
    }
  });

  test('the diner has a tree and snowflakes, the motel room a tree, the apartment a string and one card', () => {
    const kinds = (area: string) => pieces.filter((p) => p.area === area).map((p) => p.piece.piece.kind);
    expect(kinds('diner')).toEqual(['room-tree', 'snowflakes', 'snowflakes', 'snowflakes']);
    expect(kinds('motel-room')).toEqual(['room-tree']);
    expect(kinds('apartment-room')).toEqual(['string', 'card']);
  });

  test("nothing indoors fades: a room's one light that may flicker is its own (DESIGN §12)", () => {
    const inside = CHRISTMAS.flatMap(holidayAll).filter((piece) => piece.indoors);
    // The rooms' own pieces, and the string inside the diner's window, which is one of downtown's.
    expect(inside.map((piece) => piece.id)).toEqual(['diner-window-string', ...pieces.map((p) => p.piece.id)]);
    const states = new Set(inside.flatMap(bulbsOf).map((bulb) => bulb.state));
    expect([...states].sort()).toEqual(['dead', 'steady']);
  });

  test('what is indoors is drawn with room materials, which snow never settles on, and the rest is not', () => {
    const holiday = createHolidayLayer({ lights: new LightRegistry(), params: defaultParams(), models: MODELS as never });
    holiday.update('christmas', 1);
    const interior = (area: string) =>
      ((holiday.group.getObjectByName(`holiday-${area}`)?.getObjectsByProperty('isMesh', true) ?? []) as Mesh[]).map(
        (mesh) => (mesh.material as ShaderMaterial).uniforms.uInterior?.value as number,
      );
    for (const { area } of CHRISTMAS_ROOMS) {
      expect(interior(area).length, area).toBeGreaterThan(0);
      expect(new Set(interior(area)), area).toEqual(new Set([1]));
    }
    expect(new Set(interior('suburbs'))).toEqual(new Set([0]));
  });

  test("the apartment's pieces are drawn only from inside its block, as the room is", () => {
    const holiday = createHolidayLayer({ lights: new LightRegistry(), params: defaultParams(), models: MODELS as never });
    const shown = () => holiday.group.getObjectByName('holiday-apartment-room')?.visible;
    holiday.update('christmas', 1);
    holiday.lookFrom(new Vector3(-70.3, 9.7, -95.5));
    expect(shown()).toBe(true);
    holiday.lookFrom(new Vector3(-91, 1, -108));
    expect(shown()).toBe(false);
    // Built again for a new Clutter, it's the new one that's shown or not.
    holiday.update('christmas', 0.6);
    holiday.lookFrom(new Vector3(-91, 1, -108));
    expect(shown()).toBe(false);
  });

  test("every bulb on a tree is at its branches, not floating off them or buried", () => {
    for (const { id, piece } of pieces) {
      if (piece.piece.kind !== 'room-tree') continue;
      const { at, height } = piece.piece;
      for (const bulb of bulbsOf(piece)) {
        const out = Math.hypot(bulb.at[0] - at[0], bulb.at[2] - at[2]) / height;
        expect(out, id).toBeGreaterThan(0.02);
        expect(out, id).toBeLessThan(0.3);
        expect(bulb.at[1], id).toBeGreaterThan(at[1] + height * 0.2);
        expect(bulb.at[1], id).toBeLessThan(at[1] + height);
      }
    }
  });
});

describe('the slow fade (DESIGN §13)', () => {
  const SEEDS = [6111, 6128];

  test.each([2, 6, 10, 20])('ends a %s s loop where it began', (loop) => {
    for (const seed of SEEDS) expect(flicker.holidayFade(1, loop, seed)).toBe(flicker.holidayFade(0, loop, seed));
  });

  test.each([6, 8, 10, 15, 20])('in a %s s loop, dims and comes back, without ever blinking or going out', (loop) => {
    const count = frameCount(loop, 24);
    const lows = SEEDS.map((seed) => {
      const levels = Array.from({ length: count + 1 }, (_, frame) => flicker.holidayFade(t01(frame, count), loop, seed));
      // From one frame to the next the change is too small to see as a jump.
      for (let i = 1; i < levels.length; i++) expect(Math.abs((levels[i] ?? 0) - (levels[i - 1] ?? 0))).toBeLessThan(0.06);
      expect(Math.min(...levels)).toBeGreaterThan(0.3);
      return Math.max(...levels) - Math.min(...levels);
    });
    // At least one of the two groups is seen to fade.
    expect(Math.max(...lows)).toBeGreaterThan(0.3);
  });
});

describe('the holiday layer', () => {
  const meshes = (root: Object3D) => root.getObjectsByProperty('isMesh', true) as Mesh[];
  const layer = () => {
    const lights = new LightRegistry();
    const params = defaultParams();
    return { lights, params, holiday: createHolidayLayer({ lights, params, models: MODELS as never }) };
  };

  test('with Holiday off nothing is built, no light is added, and nothing glows', () => {
    const { lights, params, holiday } = layer();
    holiday.update(params.holiday, 1);
    expect(params.holiday).toBe('off');
    expect(holiday.group.children).toEqual([]);
    expect(lights.lights).toEqual([]);
  });

  test('Christmas adds no lights, and turning it off again leaves nothing behind', () => {
    const { lights, holiday } = layer();
    holiday.update('christmas', 1);
    expect(meshes(holiday.group).length).toBeGreaterThan(10);
    expect(lights.lights).toEqual([]);
    holiday.update('off', 1);
    expect(holiday.group.children).toEqual([]);
    expect(lights.removeOwned({})).toEqual([]);
  });

  test('it builds the same thing every time, and only when something changed', () => {
    const { holiday } = layer();
    const positions = () => meshes(holiday.group).map((mesh) => Array.from(mesh.geometry.getAttribute('position').array));
    holiday.update('christmas', 0.6);
    const [first, kept] = [positions(), holiday.group.children[0]];
    holiday.update('christmas', 0.6);
    expect(holiday.group.children[0]).toBe(kept);
    holiday.update('christmas', 1);
    holiday.update('christmas', 0.6);
    expect(holiday.group.children[0]).not.toBe(kept);
    expect(positions()).toEqual(first);
  });

  // Up to five of its own, and the tree at the kerb: one mesh from the pack, four as a stand-in.
  test('each area is a handful of draw calls', () => {
    const { holiday } = layer();
    holiday.update('christmas', 1);
    for (const area of holiday.group.children) expect(meshes(area).length, area.name).toBeLessThanOrEqual(9);
  });
});

describe("Kenney's bulbs and tree (D62)", () => {
  test("the middle bulb comes off its string, glass and cap apart, hanging from the origin", () => {
    const bulb = middleBulb(strand());
    if (!bulb) throw new Error('No bulb was found.');
    // A box each: 12 triangles of glass and 12 of cap, and none of the wire or the other bulbs.
    expect(bulb.glass.points).toHaveLength(36);
    expect(bulb.cap.points).toHaveLength(36);
    const all = [...bulb.glass.points, ...bulb.cap.points];
    expect(Math.max(...all.map((p) => p.y))).toBeCloseTo(0, 6);
    expect(bulb.drop).toBeCloseTo(0.15, 6);
    expect(Math.max(...all.map((p) => Math.abs(p.x)))).toBeLessThan(0.04);
    expect(Math.max(...bulb.glass.points.map((p) => p.y))).toBeLessThan(-0.04);
  });

  test('a model with nothing to take gives no bulb', () => {
    expect(middleBulb(new BoxGeometry().toNonIndexed())).toBeNull();
  });

  test('without the pack every string still has its bulbs', () => {
    const string = CHRISTMAS.flatMap(holidayAll).find(({ piece }) => piece.kind === 'string') as HolidayPiece;
    const dressing = new Dressing();
    addPiece(dressing, string, WITHOUT_KIT);
    expect(WITHOUT_KIT.bulb).toBeNull();
    expect(dressing.bulbs.steady.isEmpty).toBe(false);
  });

  test('the tree lies on the ground, only its lowest branches pressed into it', () => {
    const tree = CHRISTMAS.flatMap(holidayAll).find(({ piece }) => piece.kind === 'kerb-tree') as HolidayPiece;
    const box = boundsOf(tree);
    const ground = (tree.piece as { at: readonly number[] }).at[1] ?? NaN;
    expect(ground - box.min.y).toBeGreaterThan(0);
    expect(ground - box.min.y).toBeLessThan(0.2);
    expect(box.max.y - box.min.y).toBeLessThan(1.3);
  });
});

describe('the settings', () => {
  test('Holiday is Off or Christmas, Off by default, and sits in Detail', () => {
    expect(entryFor('holiday')).toMatchObject({ type: 'select', group: 'Detail', default: 'off' });
    const params = defaultParams();
    setFromText(params, 'holiday', 'christmas');
    expect(params.holiday).toBe('christmas');
  });

  test('Holiday lights runs from 0 to 1.5, starting at 1', () => {
    expect(entryFor('holidayLights')).toMatchObject({ type: 'range', group: 'Lights', min: 0, max: 1.5, default: 1 });
  });

  test('neither belongs to a mood or a shot (D58)', () => {
    expect(NOT_IN_MOODS).toEqual(expect.arrayContaining(['holiday', 'holidayLights']));
    for (const shot of builtinShots) expect(Object.keys(shot)).not.toContain('holiday');
  });
});
