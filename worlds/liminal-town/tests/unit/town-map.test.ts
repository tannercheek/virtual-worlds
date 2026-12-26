import { BoxGeometry, Group, Mesh } from 'three';
import { describe, expect, test } from 'vitest';
import { CLOSEST, MAP_EDGE, TOWN_AREA, areaShown, keepInside, spreadMarks, toMap, toTown, viewOf, zoomAt } from '../../src/ui/map-view';
import { BUILDINGS, buildingAt, nearestDoor } from '../../src/world/buildings';
import { landingAt } from '../../src/world/landing';
import { ZONES, distanceToRect, rectsOverlap } from '../../src/world/layout';

/* The town map's sums, the buildings it knows, and where a click lands (step 7.4). */

const SIZE = { width: 1400, height: 800 };

describe('the map view', () => {
  test('it opens on every area', () => {
    const shown = areaShown(keepInside(viewOf(TOWN_AREA, SIZE), SIZE), SIZE);
    for (const { id, bounds } of ZONES) {
      const inside = bounds.x0 >= shown.x0 && bounds.x1 <= shown.x1 && bounds.z0 >= shown.z0 && bounds.z1 <= shown.z1;
      expect(inside, id).toBe(true);
    }
  });

  test('a place goes to the map and back', () => {
    const view = { x: 12, z: -40, scale: 3 };
    const { x, z } = toTown(view, SIZE, toMap(view, SIZE, -36, 97));
    expect(x).toBeCloseTo(-36, 9);
    expect(z).toBeCloseTo(97, 9);
    // North (−z) is up, east (+x) is right.
    expect(toMap(view, SIZE, 13, -41)).toEqual({ x: 703, y: 397 });
  });

  test('zooming keeps the place under the pointer, and stops at both ends', () => {
    const view = viewOf(TOWN_AREA, SIZE);
    const point = { x: 900, y: 300 };
    const closer = zoomAt(view, SIZE, point, 3);
    expect(closer.scale).toBeCloseTo(view.scale * 3, 9);
    expect(toTown(closer, SIZE, point).x).toBeCloseTo(toTown(view, SIZE, point).x, 9);
    expect(toTown(closer, SIZE, point).z).toBeCloseTo(toTown(view, SIZE, point).z, 9);
    expect(zoomAt(view, SIZE, point, 1000).scale).toBe(CLOSEST);
    const furthest = areaShown(zoomAt(view, SIZE, point, 0.001), SIZE);
    expect(furthest.z0).toBeCloseTo(MAP_EDGE.z0, 6);
    expect(furthest.z1).toBeCloseTo(MAP_EDGE.z1, 6);
  });

  test('it never moves past the edge of the map', () => {
    const shown = areaShown(keepInside({ x: 9000, z: -9000, scale: 4 }, SIZE), SIZE);
    expect(shown.x1).toBeCloseTo(MAP_EDGE.x1, 9);
    expect(shown.z0).toBeCloseTo(MAP_EDGE.z0, 9);
  });

  test('crowded marks part just enough to click, and the rest stay put', () => {
    const points = [{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 5, y: 3 }, { x: 14, y: 0 }, { x: 300, y: 300 }];
    const spread = spreadMarks(points, 19);
    for (let i = 0; i < spread.length; i++) {
      for (let j = i + 1; j < spread.length; j++) {
        const [a, b] = [spread[i], spread[j]];
        expect(Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0))).toBeGreaterThanOrEqual(18.9);
      }
    }
    expect(spread[4]).toEqual({ x: 300, y: 300 });
    expect(spreadMarks(points, 19)).toEqual(spread);
  });
});

describe('the buildings', () => {
  test('each has its own name, a place in the town, and a door on an outside wall', () => {
    expect(new Set(BUILDINGS.map(({ id }) => id)).size).toBe(BUILDINGS.length);
    for (const building of BUILDINGS) {
      const { id, rect, doors } = building;
      expect(rect.x1 - rect.x0, id).toBeGreaterThan(2);
      expect(rect.z1 - rect.z0, id).toBeGreaterThan(1);
      expect(ZONES.some(({ bounds }) => rectsOverlap(bounds, rect)), id).toBe(true);
      expect(doors.length, id).toBeGreaterThan(0);
      for (const { at } of doors) {
        // On its own wall, or on that of the part next to it that has the door.
        expect(distanceToRect(at[0], at[1], rect), id).toBeLessThan(14);
        const inAnother = BUILDINGS.some(({ rect: r }) => at[0] > r.x0 && at[0] < r.x1 && at[1] > r.z0 && at[1] < r.z1);
        expect(inAnother, id).toBe(false);
      }
    }
  });

  test('a click at the motel finds the door of the room clicked', () => {
    const wing = buildingAt(-224, -27);
    expect(wing?.id).toBe('motel-west-wing');
    expect(wing && nearestDoor(wing, -224, -15).at[1]).toBeCloseTo(-16.2, 6);
    expect(wing && nearestDoor(wing, -224, -27).at[1]).toBeCloseTo(-25.8, 6);
  });
});

describe('landing', () => {
  /** Boxes on Main St east of downtown, where the land itself is flat at −0.06. */
  function street(...boxes: { x: number; size: [number, number, number] }[]) {
    const root = new Group();
    for (const { x, size } of boxes) {
      const box = new Mesh(new BoxGeometry(...size));
      box.position.set(x, size[1] / 2, 0);
      root.add(box);
    }
    return { root, ignore: new Set<never>() };
  }

  test('on open ground it is exact, at eye height, level, looking the same way', () => {
    expect(landingAt(91, 0, 1.2, street())).toEqual({ p: [91, expect.closeTo(1.54, 6), 0], yaw: 1.2, pitch: 0 });
  });

  test('a kerb or a step is stood on', () => {
    expect(landingAt(91, 0, 0, street({ x: 91, size: [6, 0.15, 6] })).p[1]).toBeCloseTo(1.75, 6);
  });

  test('a van, a car or a post in the way is stepped round', () => {
    const cases: { size: [number, number, number]; clear: number }[] = [
      { size: [4.8, 2, 1.9], clear: 0.95 },
      { size: [4.3, 1.45, 1.8], clear: 0.9 },
      { size: [0.2, 6, 0.2], clear: 0.1 },
    ];
    for (const { size, clear } of cases) {
      const { p } = landingAt(91, 0, 0, street({ x: 91, size }));
      expect(Math.abs(p[2])).toBeGreaterThanOrEqual(clear + 0.34);
      expect(Math.hypot(p[0] - 91, p[2])).toBeLessThan(2);
      expect(p[1]).toBeCloseTo(1.54, 6);
    }
  });
});
