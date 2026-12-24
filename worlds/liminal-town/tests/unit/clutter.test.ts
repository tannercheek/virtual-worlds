import { createHash } from 'node:crypto';
import { Color } from 'three';
import { describe, expect, test } from 'vitest';
import { LightRegistry } from '../../src/engine/lights';
import { psxMaterial } from '../../src/engine/psx-material';
import {
  DECAL_ATLAS,
  DECAL_LIFT,
  DECAL_TEXTURES,
  WALL_LIFT,
  drawDecalTexture,
  footprint,
  footprintsOverlap,
  scatter,
  scatterAll,
  type FlatDecal,
} from '../../src/world/decals';
import { DOWNTOWN_CLUTTER_SEED, DOWNTOWN_PROPS, DOWNTOWN_RULES } from '../../src/world/zones/downtown-clutter';

const all = scatterAll(DOWNTOWN_RULES, DOWNTOWN_CLUTTER_SEED);
const count = (s: ReturnType<typeof scatter>) => s.flats.length + s.walls.length + s.weeds.length;

describe('scatter (SPEC §6.13, DESIGN §8)', () => {
  test.each([0.25, 0.6, 1])('the same seed and clutter %s give the same pieces', (clutter) => {
    expect(scatter(DOWNTOWN_RULES, DOWNTOWN_CLUTTER_SEED, clutter)).toEqual(
      scatter(DOWNTOWN_RULES, DOWNTOWN_CLUTTER_SEED, clutter),
    );
  });

  test('a different seed moves them', () => {
    expect(scatter(DOWNTOWN_RULES, DOWNTOWN_CLUTTER_SEED + 1, 1).flats).not.toEqual(all.flats);
  });

  test('at clutter 0 there are no decals, and no added props: downtown is the prototype (D36)', () => {
    expect(count(scatter(DOWNTOWN_RULES, DOWNTOWN_CLUTTER_SEED, 0))).toBe(0);
    expect(DOWNTOWN_PROPS.filter((prop) => prop.rank <= 0)).toEqual([]);
  });

  test('turning clutter up only adds pieces, and 1 shows them all', () => {
    const key = (piece: object) => JSON.stringify(piece);
    let before = new Set<string>();
    for (const clutter of [0.1, 0.3, 0.6, 0.8, 1]) {
      const now = scatter(DOWNTOWN_RULES, DOWNTOWN_CLUTTER_SEED, clutter);
      const keys = new Set([...now.flats, ...now.walls, ...now.weeds].map(key));
      for (const piece of before) expect(keys.has(piece)).toBe(true);
      expect(keys.size).toBeGreaterThan(before.size);
      before = keys;
    }
    expect(before.size).toBe(count(all));
  });

  test('every kind of decal DESIGN §8 lists is scattered downtown', () => {
    expect(new Set(all.flats.map((decal) => decal.kind))).toEqual(new Set(['crack', 'oil', 'puddle', 'leaves', 'litter']));
    expect(new Set(all.walls.map((decal) => decal.kind))).toEqual(new Set(['poster', 'stain']));
    expect(all.weeds.length).toBeGreaterThan(40);
  });

  test("DESIGN §14's downtown additions are all in by clutter 0.15", () => {
    const early = new Set(DOWNTOWN_PROPS.filter((prop) => prop.rank <= 0.15).map((prop) => prop.id));
    for (const id of ['bus-shelter', 'phone-booth', 'storm-drain', 'fire-escape', 'shopping-cart'] as const) {
      expect(early.has(id), id).toBe(true);
    }
    // A storm drain on each side of each block, west and east of Elm St.
    const drains = DOWNTOWN_PROPS.filter((prop) => prop.id === 'storm-drain');
    for (const [west, north] of [[true, true], [true, false], [false, true], [false, false]]) {
      expect(drains.some((d) => d.x < -36 === west && d.z < 0 === north)).toBe(true);
    }
  });
});

describe('no z-fighting (CLAUDE.md gotchas, SPEC §6.13)', () => {
  const surfaces = new Map(DOWNTOWN_RULES.flats.map((rule) => [rule.surface.id, rule.surface]));

  test('every flat decal lies at least 0.015 m above what it lies on', () => {
    for (const decal of all.flats) {
      const top = surfaces.get(decal.surface)?.top ?? Infinity;
      expect(decal.y - top).toBeGreaterThanOrEqual(DECAL_LIFT - 1e-9);
    }
  });

  test('road decals clear the painted lines by 0.015 m too', () => {
    for (const decal of all.flats.filter((d) => d.surface.startsWith('road'))) {
      expect(decal.y).toBeGreaterThanOrEqual(0.035 + DECAL_LIFT - 1e-9);
    }
  });

  test('wall decals stand at least 0.015 m off their wall', () => {
    expect(WALL_LIFT).toBeGreaterThanOrEqual(DECAL_LIFT);
  });

  test('no two flat decals on one surface overlap, so none is ever coplanar with another', () => {
    const bySurface = new Map<string, FlatDecal[]>();
    for (const decal of all.flats) bySurface.set(decal.surface, [...(bySurface.get(decal.surface) ?? []), decal]);
    for (const decals of bySurface.values()) {
      for (let i = 0; i < decals.length; i++) {
        for (let j = i + 1; j < decals.length; j++) {
          const [a, b] = [decals[i], decals[j]];
          if (!a || !b) continue;
          expect(footprintsOverlap(footprint(a), footprint(b)), `${a.kind} and ${b.kind}`).toBe(false);
        }
      }
    }
  });

  test('flat decals stay off the manholes and storm drains, which lie flat on the road', () => {
    for (const decal of all.flats) {
      for (const circle of DOWNTOWN_RULES.keepouts) {
        // The decal's corners and middle are all outside each keep-out circle.
        const f = footprint(decal);
        const square = { x: circle.x, z: circle.z, halfLength: circle.r * 0.7, halfWidth: circle.r * 0.7, turn: 0 };
        expect(footprintsOverlap(f, square)).toBe(false);
      }
    }
  });

  test('no two wall decals on one wall overlap', () => {
    for (const [i, a] of all.walls.entries()) {
      for (const b of all.walls.slice(i + 1)) {
        if (a.wall !== b.wall) continue;
        const apart =
          Math.abs(a.along - b.along) >= (a.width + b.width) / 2 || Math.abs(a.up - b.up) >= (a.height + b.height) / 2;
        expect(apart, `${a.kind} and ${b.kind} on ${a.wall}`).toBe(true);
      }
    }
  });

  test('posters stay at arm’s height', () => {
    for (const poster of all.walls.filter((decal) => decal.kind === 'poster')) {
      expect(poster.up + poster.height / 2).toBeLessThanOrEqual(2.5 + 1e-9);
    }
  });

  test('footprints that cross overlap, and footprints side by side don’t', () => {
    const a = { x: 0, z: 0, halfLength: 1, halfWidth: 0.1, turn: 0 };
    expect(footprintsOverlap(a, { ...a, turn: Math.PI / 2 })).toBe(true);
    expect(footprintsOverlap(a, { ...a, z: 0.25 })).toBe(false);
    expect(footprintsOverlap(a, { ...a, x: 1.05, turn: Math.PI / 4 })).toBe(true);
    expect(footprintsOverlap(a, { ...a, x: 2.5, turn: Math.PI / 4 })).toBe(false);
  });
});

describe('decal textures (DESIGN §7)', () => {
  test.each(DECAL_TEXTURES)('%s is a whole number of power-of-two cells with clear borders', (name) => {
    const { width, height, columns, rows } = DECAL_ATLAS[name];
    const buffer = drawDecalTexture(name);
    expect([16, 32, 64, 128]).toContain(width);
    expect([16, 32, 64, 128]).toContain(height);
    const [cw, ch] = [width / columns, height / rows];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const border = x % cw === 0 || x % cw === cw - 1 || y % ch === 0 || y % ch === ch - 1;
        if (border) expect(buffer.alphaAt(x, y), `${name} at ${x},${y}`).toBe(0);
      }
    }
    // Every variant has something in it.
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        let filled = 0;
        for (let y = row * ch; y < (row + 1) * ch; y++) {
          for (let x = column * cw; x < (column + 1) * cw; x++) if (buffer.alphaAt(x, y) > 0) filled++;
        }
        expect(filled, `${name} cell ${column},${row}`).toBeGreaterThan(3);
      }
    }
  });

  test.each(DECAL_TEXTURES.filter((name) => name !== 'crack'))(
    '%s stays under 75%% brightness (cracks are tinted by their material)',
    (name) => {
      const { data } = drawDecalTexture(name);
      for (let i = 0; i < data.length; i += 4) {
        if ((data[i + 3] ?? 0) === 0) continue;
        expect(Math.max(data[i] ?? 0, data[i + 1] ?? 0, data[i + 2] ?? 0)).toBeLessThanOrEqual(191);
      }
    },
  );

  test('puddle depth comes in eight steps, so puddles spread with wetness', () => {
    const { data } = drawDecalTexture('puddle');
    const alphas = new Set<number>();
    for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) > 0) alphas.add(data[i] ?? 0);
    expect(alphas.size).toBeGreaterThan(3);
    expect(alphas.size).toBeLessThanOrEqual(8);
  });

  test('every decal texture has the same pixels on every run', () => {
    const hash = (name: (typeof DECAL_TEXTURES)[number]) => {
      const { width, height, data } = drawDecalTexture(name);
      return createHash('sha256').update(`${width}x${height}`).update(data).digest('hex');
    };
    for (const name of DECAL_TEXTURES) expect(hash(name)).toBe(hash(name));
  });
});

describe('lights that can be taken away (the clutter layer is rebuilt)', () => {
  const steady = { kind: 'sign' as const, pos: [0, 0, 0] as const, range: 5, color: () => new Color(1, 1, 1), intensity: () => 1 };

  test('removeOwned takes away exactly the lights and glows added for that owner', () => {
    const registry = new LightRegistry();
    const kept = registry.add(steady);
    const owner = {};
    const glowing = psxMaterial();
    registry.own(owner, () => {
      const light = registry.add(steady);
      registry.link(glowing, light);
    });
    expect(registry.lights).toHaveLength(2);
    expect(registry.removeOwned(owner)).toEqual([glowing]);
    expect(registry.lights).toEqual([kept]);
    // A rebuilt layer's lights get new ids, never one already in use.
    registry.own(owner, () => registry.add(steady));
    const ids = registry.lights.map((light) => light.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
