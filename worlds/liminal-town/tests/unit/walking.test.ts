import { BoxGeometry, DataTexture, Group, Mesh, PlaneGeometry, type Material, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import { nearCorner } from '../../src/engine/camera-room';
import { nearestContact } from '../../src/engine/contact';
import type { Vec3 } from '../../src/engine/io';
import { psxMaterial } from '../../src/engine/psx-material';
import { SurfaceIndex, setSolidPart } from '../../src/engine/surface-index';
import { DOORWAYS, WALK_IN_ROOMS, doorwayAt, roomAt } from '../../src/world/doorways';
import { EYE_HEIGHT } from '../../src/world/landing';
import { GROUND_Y, distanceToRect } from '../../src/world/layout';
import { BUILDINGS } from '../../src/world/buildings';
import { STEP } from '../../src/world/footing';
import { BODY, Walker } from '../../src/world/walking';
import { DOOR as MOTEL_DOOR } from '../../src/world/zones/motel-layout';

/** Walking (step 7.10), in a small made-up yard on flat ground, away from every building. */

const wire = new DataTexture(new Uint8Array(4), 1, 1);
const stone = psxMaterial();
const leaves = psxMaterial({ alphaTest: 0.5 });
const chainLink = psxMaterial({ alphaTest: 0.5, map: wire });
const water = psxMaterial();

/** The middle of Main St's flat ground. */
const [X, Z] = [110, 0];

function box(x: number, z: number, [w, h, d]: readonly [number, number, number], material: Material = stone, y = GROUND_Y): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material);
  mesh.position.set(X + x, y + h / 2, Z + z);
  return mesh;
}

function yard(things: readonly Object3D[], loose: readonly Object3D[] = []): Walker {
  const root = new Group();
  const [land, layer] = [new Group(), new Group()];
  if (loose.length > 0) layer.add(...loose);
  root.add(land, layer, ...things);
  root.updateMatrixWorld(true);
  return new Walker({ root, land, loose: [layer], fenceWire: wire, water });
}

const START: Vec3 = [X, GROUND_Y + EYE_HEIGHT, Z];
/** Walks this many metres east and south in steps of a frame. */
function go(walker: Walker, from: Vec3, x: number, z: number, frames = 120): Vec3 {
  let p = from;
  for (let i = 0; i < frames; i++) p = walker.walk(p, x / frames, z / frames, false, 1 / 60);
  return p;
}
/** Stands still for a second. */
const rest = (walker: Walker, p: Vec3): Vec3 => go(walker, p, 0, 0, 60);
const east = (p: Vec3): number => p[0] - X;
const south = (p: Vec3): number => p[2] - Z;
const feet = (p: Vec3): number => p[1] - EYE_HEIGHT - GROUND_Y;

describe('walls and fences', () => {
  test('open ground is walked across exactly', () => {
    const p = go(yard([]), START, 3, -4);
    expect(east(p)).toBeCloseTo(3, 6);
    expect(south(p)).toBeCloseTo(-4, 6);
    expect(feet(p)).toBeCloseTo(0, 6);
  });

  test('a wall stops you half a body away, even in one enormous step', () => {
    const wall = box(2, 0, [0.02, 3, 6]);
    expect(east(go(yard([wall]), START, 4, 0))).toBeCloseTo(1.99 - BODY, 3);
    expect(east(yard([wall]).walk(START, 50, 0, true, 0.1))).toBeCloseTo(1.99 - BODY, 3);
  });

  test('walking at a slant slides along the wall', () => {
    const p = go(yard([box(2, 0, [0.02, 3, 20])]), START, 4, 4);
    expect(east(p)).toBeCloseTo(1.99 - BODY, 3);
    expect(south(p)).toBeCloseTo(4, 1);
  });

  test('a corner holds you, and you can always turn back', () => {
    const walker = yard([box(2, 0, [0.1, 3, 8]), box(0, 2, [8, 3, 0.1])]);
    const p = go(walker, START, 5, 5);
    expect(east(p)).toBeLessThan(1.95 - BODY + 0.01);
    expect(south(p)).toBeLessThan(1.95 - BODY + 0.01);
    expect(east(go(walker, p, -1, 0))).toBeCloseTo(east(p) - 1, 3);
  });

  test('a gap narrower than the body stays shut, and a wider one is open', () => {
    const wallWithGap = (gap: number) => [-1, 1].map((side) => box(2, side * (gap / 2 + 2), [0.1, 3, 4]));
    expect(east(go(yard(wallWithGap(0.5)), START, 4, 0))).toBeLessThan(2);
    expect(east(go(yard(wallWithGap(0.7)), START, 4, 0))).toBeCloseTo(4, 3);
  });

  test('chain-link stops you, leaves and litter do not, and a pine only at its trunk', () => {
    const across = (material: Material): Mesh => {
      const card = new Mesh(new PlaneGeometry(6, 2), material);
      card.position.set(X + 2, 1, Z);
      card.rotation.y = Math.PI / 2;
      return card;
    };
    expect(east(go(yard([across(chainLink)]), START, 4, 0))).toBeCloseTo(2 - BODY, 3);
    expect(east(go(yard([across(leaves)]), START, 4, 0))).toBeCloseTo(4, 6);
    const pine = across(leaves);
    setSolidPart(pine, () => new PlaneGeometry(0.2, 2).toNonIndexed());
    expect(east(go(yard([pine]), START, 4, 0))).toBeLessThan(2);
    expect(east(go(yard([pine]), [X, START[1], Z + 1], 4, 0))).toBeCloseTo(4, 6);
  });

  test('what is overhead or knee-high is not in the way, and a bench is', () => {
    const block = (y: number, height: number) => east(go(yard([box(2, 0, [0.5, height, 6], stone, GROUND_Y + y)]), START, 4, 0));
    expect(block(1.8, 1)).toBeCloseTo(4, 3);
    expect(block(0, STEP - 0.05)).toBeCloseTo(4, 3);
    expect(block(0, 0.45)).toBeLessThan(2);
  });
});

describe('underfoot', () => {
  test('a kerb is stepped up, smoothly, and down again', () => {
    const walker = yard([box(2, 0, [2, 0.21, 6])]);
    let p = START;
    let [last, biggest] = [p[1], 0];
    for (let i = 0; i < 60; i++) {
      p = walker.walk(p, 2 / 60, 0, false, 1 / 60);
      biggest = Math.max(biggest, Math.abs(p[1] - last));
      last = p[1];
    }
    expect(biggest).toBeLessThan(0.05);
    expect(feet(rest(walker, p))).toBeCloseTo(0.21, 3);
    expect(feet(rest(walker, go(walker, p, 2, 0)))).toBeCloseTo(0, 3);
  });

  test('stairs are climbed, and a loading dock is not', () => {
    const stairs = Array.from({ length: 6 }, (_, i) => box(1 + i * 0.3 + 2, 0, [4, 0.18 * (i + 1), 2]));
    const walker = yard(stairs);
    expect(feet(rest(walker, go(walker, START, 3, 0)))).toBeCloseTo(0.18 * 6, 3);
    expect(feet(go(yard([box(3, 0, [4, 0.9, 2])]), START, 3, 0))).toBeCloseTo(0, 3);
  });

  test('clutter is never climbed onto, but tall clutter is in the way', () => {
    const bottle = yard([], [box(1, 0, [0.4, 0.3, 0.4])]);
    let p = START;
    for (let i = 0; i < 90; i++) {
      p = bottle.walk(p, 2 / 90, 0, false, 1 / 60);
      expect(feet(p)).toBeCloseTo(0, 6);
    }
    expect(east(go(yard([], [box(2, 0, [0.8, 1.2, 2])]), START, 4, 0))).toBeLessThan(1.6 - BODY + 0.01);
  });

  test('water is not walked on, but its edge is walked along', () => {
    const pond = new Mesh(new PlaneGeometry(6, 6).rotateX(-Math.PI / 2), water);
    pond.position.set(X + 4, GROUND_Y + 0.05, Z);
    const p = go(yard([pond]), START, 3, 2);
    expect(east(p)).toBeLessThanOrEqual(1);
    expect(east(p)).toBeGreaterThan(0.9);
    expect(south(p)).toBeCloseTo(2, 1);
  });
});

describe('the eye', () => {
  test('only the picture bobs, a little, and it stops with you', () => {
    const walker = yard([]);
    let [p, most] = [START, 0];
    for (let i = 0; i < 240; i++) {
      p = walker.walk(p, 2.6 / 60, 0, false, 1 / 60);
      expect(p[1]).toBeCloseTo(START[1], 6);
      most = Math.max(most, Math.abs(walker.bob));
    }
    expect(most).toBeGreaterThan(0.01);
    expect(most).toBeLessThan(0.03);
    rest(walker, p);
    expect(walker.bob).toBe(0);
  });

  test('pushing against a wall is not walking', () => {
    const walker = yard([box(1, 0, [0.1, 3, 6])]);
    const p = go(walker, START, 3, 0);
    go(walker, p, 3, 0);
    expect(Math.abs(walker.bob)).toBeLessThan(0.001);
  });

  test('a view set by something else is left alone until you set off, then you stand up in it', () => {
    const walker = yard([]);
    const low: Vec3 = [X + 5, GROUND_Y + 0.9, Z];
    expect(rest(walker, low)).toEqual(low);
    const first = walker.walk(low, 0.04, 0, false, 1 / 60);
    expect(first[1] - low[1]).toBeLessThan(0.2);
    expect(feet(rest(walker, first))).toBeCloseTo(0, 6);
    // From up in the air, straight down.
    expect(feet(walker.walk([X, 30, Z], 0.04, 0, false, 1 / 60))).toBeCloseTo(0, 6);
  });

  test('looking down stays looking down, unless you came down from the air', () => {
    const walker = yard([]);
    expect(walker.stand({ p: [X, GROUND_Y + 1, Z], yaw: 0.4, pitch: -0.3 })).toMatchObject({ yaw: 0.4, pitch: -0.3 });
    expect(walker.stand({ p: [X, 12, Z], yaw: 0.4, pitch: -0.3 })).toMatchObject({ yaw: 0.4, pitch: 0 });
  });

  test('there is nowhere to stand in a van, so you stand beside it', () => {
    const { p } = yard([box(0, 0, [2, 2, 5])]).stand({ p: START, yaw: 1.2, pitch: 0 });
    expect(Math.abs(east(p)) > 1 + BODY - 0.01 || Math.abs(south(p)) > 2.5 + BODY - 0.01).toBe(true);
    expect(feet(p)).toBeCloseTo(0, 6);
  });

  test("a wall you've walked up to is never cut open by the lens", () => {
    // At the widest the panel goes, near the wide pictures the export makes.
    expect(nearCorner({ near: 0.1, fov: 100, aspect: 16 / 9 })).toBeLessThan(BODY);
  });
});

describe('what a body touches', () => {
  const root = new Group();
  root.add(box(2, 0, [1, 1, 1], stone, 0));
  root.updateMatrixWorld(true);
  const near = new SurfaceIndex(root, new Set(), () => true).near(X, Z, 3);

  test('the nearest side, only between foot and head', () => {
    expect(nearestContact(near, X, Z, 0.4, 1.7, 3)?.distance).toBeCloseTo(1.5, 6);
    expect(nearestContact(near, X, Z, 0.4, 1.7, 1)).toBeUndefined();
    expect(nearestContact(near, X, Z, 1.1, 1.7, 3)).toBeUndefined();
    expect(nearestContact(near, X + 2, Z, 0.4, 1.7, 3)?.distance).toBe(0);
  });

  test('the index finds the same things from anywhere near, and nothing from afar', () => {
    const index = new SurfaceIndex(root, new Set(), () => true);
    expect(index.near(X, Z, 3)).toHaveLength(12);
    expect(index.near(X + 40, Z, 3)).toHaveLength(0);
    expect(new SurfaceIndex(root, new Set(root.children), () => true).near(X, Z, 3)).toHaveLength(0);
  });
});

describe('the doors and rooms', () => {
  test('every door leads from outside a building into a walk-in room', () => {
    for (const { id, along, through, axis, floor } of DOORWAYS) {
      const middle = (along[0] + along[1]) / 2;
      const at = (on: number): [number, number] => (axis === 'z' ? [middle, on] : [on, middle]);
      const sides = [at(through[0] - BODY - 0.1), at(through[1] + BODY + 0.1)];
      const inside = sides.filter(([x, z]) => roomAt(x, floor + 1.6, z));
      expect(inside, id).toHaveLength(1);
      const outside = sides.filter(([x, z]) => BUILDINGS.every(({ rect }) => distanceToRect(x, z, rect) > 0));
      expect(outside, id).toHaveLength(1);
      expect(doorwayAt(...at((through[0] + through[1]) / 2), floor, BODY)?.id).toBe(id);
      // Two people wide at most, and never narrower than a door (DESIGN §6).
      expect(along[1] - along[0]).toBeGreaterThanOrEqual(MOTEL_DOOR.width - 1e-9);
    }
  });

  test('every walk-in room is inside a building', () => {
    for (const { id, rect } of WALK_IN_ROOMS) {
      const [x, z] = [(rect.x0 + rect.x1) / 2, (rect.z0 + rect.z1) / 2];
      expect(BUILDINGS.some((building) => distanceToRect(x, z, building.rect) === 0), id).toBe(true);
    }
  });
});
