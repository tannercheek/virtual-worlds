import { describe, expect, test } from 'vitest';
import {
  JUNCTIONS,
  LAKE_SHORE,
  ROADS,
  SIDEWALKS,
  STREET_SIGNS,
  TURNING_CIRCLE,
  WORLD_HALF,
  ZONES,
  centreLine,
  distanceToLine,
  distanceToRect,
  distanceToRoad,
  insideRing,
  rectsOverlap,
  type RoadId,
  type Vec2,
} from '../../src/world/layout';

/**
 * How far an area's edge may sit from its road's asphalt and still front it: room for a
 * sidewalk and a verge. The park, which SPEC §9 sets 12 m back from Elm St, is the farthest.
 */
const FRONTAGE = 12;

const roads = Object.values(ROADS);
const lineOf = (id: RoadId) => centreLine(ROADS[id]);
const inside = (p: Vec2) => Math.abs(p[0]) <= WORLD_HALF && Math.abs(p[1]) <= WORLD_HALF;

/** Extra points along a line, no more than `step` apart. */
function densify(line: readonly Vec2[], step: number): Vec2[] {
  const points: Vec2[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i] as Vec2, line[i + 1] as Vec2];
    const pieces = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step);
    for (let k = 0; k < pieces; k++) {
      points.push([a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces]);
    }
  }
  return [...points, line[line.length - 1] as Vec2];
}

describe('areas', () => {
  test('there are the eight areas of SPEC §9, each with a name', () => {
    expect(ZONES.map((zone) => zone.id)).toEqual([
      'downtown', 'gas-station', 'motel', 'apartments', 'park', 'suburbs', 'school', 'lakeside',
    ]);
    for (const zone of ZONES) expect(zone.name.length).toBeGreaterThan(0);
  });

  test('no area overlaps another', () => {
    for (const a of ZONES) {
      for (const b of ZONES) {
        if (a !== b) expect(rectsOverlap(a.bounds, b.bounds), `${a.id} and ${b.id}`).toBe(false);
      }
    }
  });

  test('every area touches its road', () => {
    for (const zone of ZONES) {
      const road = ROADS[zone.road];
      const { x0, x1, z0, z1 } = zone.bounds;
      // The nearest the road's centre comes to the area, checked every 10 cm along it.
      const nearest = Math.min(...densify(lineOf(zone.road), 0.1).map(([x, z]) => distanceToRect(x, z, zone.bounds)));
      expect(nearest - road.width / 2, zone.id).toBeLessThanOrEqual(FRONTAGE);
      // And it isn't just the road passing by a corner: some of the area's edge faces it.
      const corners: Vec2[] = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
      expect(corners.some(([x, z]) => distanceToLine(x, z, lineOf(zone.road)) < Math.max(x1 - x0, z1 - z0))).toBe(true);
    }
  });

  test('every area is inside the ±450 m square', () => {
    for (const { id, bounds } of ZONES) {
      expect([bounds.x0, bounds.x1, bounds.z0, bounds.z1].every((v) => Math.abs(v) <= WORLD_HALF), id).toBe(true);
    }
  });
});

describe('roads', () => {
  test('every road is inside the ±450 m square, turning circle included', () => {
    for (const road of roads) expect(centreLine(road).every(inside), road.id).toBe(true);
    const [x, z] = TURNING_CIRCLE.centre;
    const r = TURNING_CIRCLE.radius;
    expect(inside([x - r, z - r]) && inside([x + r, z + r])).toBe(true);
  });

  test('each road is continuous: no gaps between the points along it', () => {
    for (const road of roads) {
      const line = centreLine(road);
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1] as Vec2, line[i] as Vec2];
        const step = Math.hypot(b[0] - a[0], b[1] - a[1]);
        expect(step, road.id).toBeGreaterThan(0);
        // Straight roads are one long piece; a curve is sampled about every 1.5 m.
        if (road.curved) expect(step, road.id).toBeLessThan(2);
      }
    }
  });

  test('every junction lies on both of its roads', () => {
    for (const { at, roads: [a, b] } of JUNCTIONS) {
      expect(distanceToLine(at[0], at[1], lineOf(a))).toBeLessThan(1e-9);
      expect(distanceToLine(at[0], at[1], lineOf(b))).toBeLessThan(1e-9);
    }
  });

  test('the roads form one network, reached from Main St', () => {
    const reached = new Set<RoadId>(['main']);
    for (let pass = 0; pass < roads.length; pass++) {
      for (const { roads: [a, b] } of JUNCTIONS) {
        if (reached.has(a)) reached.add(b);
        if (reached.has(b)) reached.add(a);
      }
    }
    expect([...reached].sort()).toEqual(roads.map((road) => road.id).sort());
  });

  test('every road end meets another road, runs out at the edge of the world, or is a dead end', () => {
    for (const road of roads) {
      const line = centreLine(road);
      const ends: [Vec2, 'start' | 'end'][] = [[line[0] as Vec2, 'start'], [line[line.length - 1] as Vec2, 'end']];
      for (const [point, which] of ends) {
        const atJunction = JUNCTIONS.some(({ at }) => at[0] === point[0] && at[1] === point[1]);
        const atEdge = Math.max(Math.abs(point[0]), Math.abs(point[1])) === WORLD_HALF;
        expect(atJunction || atEdge || road.deadEnd === which, `${road.id} ${which}`).toBe(true);
      }
    }
  });

  test('Lake Rd leaves Elm St heading due north, so their asphalt meets edge to edge', () => {
    // The road's first row is square to its first two points, which make a due-north start.
    const [first, second] = ROADS.lake.path;
    expect(lineOf('lake')[0]).toEqual(ROADS.elm.path[0]);
    expect(first).toEqual(ROADS.elm.path[0]);
    expect(second?.[0]).toBe(first?.[0]);
    expect(second?.[1]).toBeLessThan(first?.[1] ?? NaN);
  });

  test('Lake Rd ends at the overlook and Maple Ct in its turning circle', () => {
    const lake = lineOf('lake');
    const lakeside = ZONES.find((zone) => zone.id === 'lakeside');
    const end = lake[lake.length - 1] as Vec2;
    expect(lakeside && distanceToRect(end[0], end[1], lakeside.bounds)).toBe(0);
    expect(ROADS.maple.path[1]).toEqual(TURNING_CIRCLE.centre);
  });

  test('sidewalks sit beside the roads, never on them, and only in town', () => {
    for (const walk of SIDEWALKS) {
      const middle: Vec2 = [(walk.x0 + walk.x1) / 2, (walk.z0 + walk.z1) / 2];
      // Touching the asphalt's edge, but not over it.
      expect(distanceToRoad(...middle)).toBeGreaterThan(0);
      expect(distanceToRoad(...middle)).toBeLessThanOrEqual(3);
      expect(inside([walk.x0, walk.z0]) && inside([walk.x1, walk.z1])).toBe(true);
    }
  });

  test('street signs stand beside the road, inside the world', () => {
    for (const { at, blades } of STREET_SIGNS) {
      expect(distanceToRoad(at[0], at[1])).toBeGreaterThan(0.5);
      expect(distanceToRoad(at[0], at[1])).toBeLessThan(5);
      expect(blades.length).toBeGreaterThan(0);
    }
  });
});

describe('the lake', () => {
  test('lies north of the overlook, out to z −700, and touches no area', () => {
    const zs = LAKE_SHORE.map(([, z]) => z);
    expect(Math.min(...zs)).toBe(-700);
    expect(Math.max(...zs)).toBeLessThan(-330);
    for (const zone of ZONES) {
      const { x0, x1, z0, z1 } = zone.bounds;
      for (const corner of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as Vec2[]) {
        expect(insideRing(corner[0], corner[1], LAKE_SHORE), zone.id).toBe(false);
      }
    }
  });

  test('the overlook looks straight out over it', () => {
    expect(insideRing(40, -345, LAKE_SHORE)).toBe(true);
  });
});
