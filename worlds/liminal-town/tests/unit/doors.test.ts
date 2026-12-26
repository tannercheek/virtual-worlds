import { Box3, BoxGeometry, Group, Mesh, PlaneGeometry, Vector3, type BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { cutBox, joinShapes } from '../../src/engine/cut-box';
import { psxMaterial } from '../../src/engine/psx-material';
import { DoorSwing, LEAF_CLEARANCE, angleOf, hungLeaves, type Swing } from '../../src/world/door-swing';
import { DOORWAYS, type Doorway } from '../../src/world/doorways';
import { Doors } from '../../src/world/doors';
import type { TownMaterials } from '../../src/world/materials';

/** The doors that swing open for someone walking (step 7.10). */

const stone = psxMaterial();
const FRAME = 1 / 60;

function area(geometry: BufferGeometry): number {
  const position = geometry.getAttribute('position');
  const { index } = geometry;
  const corner = (i: number) => new Vector3().fromBufferAttribute(position, index ? index.getX(i) : i);
  let sum = 0;
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const a = corner(i);
    sum += corner(i + 1).sub(a).cross(corner(i + 2).sub(a)).length() / 2;
  }
  return sum;
}

describe('cutting a box out of a mesh', () => {
  const wall = () => {
    const mesh = new Mesh(new PlaneGeometry(4, 3, 3, 2), stone);
    mesh.position.set(10, 1.5, 0);
    mesh.updateMatrixWorld(true);
    return mesh;
  };
  const hole = new Box3(new Vector3(9.5, 0, -1), new Vector3(10.5, 2, 1));

  test('the pieces add up to the whole, and carry on its texture', () => {
    const mesh = wall();
    const cut = cutBox(mesh, hole);
    const [inside, outside] = [joinShapes(cut?.inside ?? []), joinShapes(cut?.outside ?? [])];
    expect(inside.reduce((sum, { geometry }) => sum + area(geometry), 0)).toBeCloseTo(2, 5);
    const rest = area(cut?.without as BufferGeometry) + outside.reduce((sum, { geometry }) => sum + area(geometry), 0);
    expect(rest).toBeCloseTo(4 * 3 - 2, 5);
    for (const { geometry } of [...inside, ...outside]) {
      const [position, uv] = [geometry.getAttribute('position'), geometry.getAttribute('uv')];
      for (let i = 0; i < position.count; i++) {
        expect(uv.getX(i)).toBeCloseTo((position.getX(i) - 8) / 4, 5);
        expect(uv.getY(i)).toBeCloseTo(position.getY(i) / 3, 5);
      }
    }
  });

  test('the mesh itself is untouched, and what is elsewhere or ignored has nothing cut', () => {
    const mesh = wall();
    const { geometry } = mesh;
    const before = Array.from(geometry.index?.array ?? []);
    cutBox(mesh, hole);
    expect(mesh.geometry).toBe(geometry);
    expect(Array.from(geometry.index?.array ?? [])).toEqual(before);
    expect(cutBox(mesh, new Box3(new Vector3(20, 0, -1), new Vector3(21, 2, 1)))).toBeUndefined();
    expect(cutBox(mesh, hole, () => true)).toBeUndefined();
  });

  test('a box with a material for each face keeps the rest of its faces', () => {
    const faces = Array.from({ length: 6 }, () => psxMaterial());
    const mesh = new Mesh(new BoxGeometry(4, 3, 0.2), faces);
    mesh.updateMatrixWorld(true);
    const cut = cutBox(mesh, new Box3(new Vector3(-0.5, -1, -1), new Vector3(0.5, 1, 1)));
    expect(cut?.without.groups.map(({ count }) => count)).toEqual([6, 6, 6, 6, 0, 0]);
    expect(new Set(cut?.inside.map(({ material }) => material))).toEqual(new Set([faces[4], faces[5]]));
  });
});

const middleOf = ({ along, through }: Doorway) => ({ across: (along[0] + along[1]) / 2, on: (through[0] + through[1]) / 2 });
const placeAt = (door: Doorway, on: number, across = middleOf(door).across) =>
  door.axis === 'z' ? { x: across, z: on, feet: door.floor } : { x: on, z: across, feet: door.floor };
const find = (swing: DoorSwing, { id }: Doorway): Swing | undefined => swing.ajar.find(({ door }) => door.id === id);

describe('swinging open', () => {
  test.each(DOORWAYS.flatMap((door) => ([1, -1] as const).flatMap((way) => ([2.6, 6] as const).map((speed) => ({ id: door.id, door, way, speed })))))(
    '$id is open before anyone gets there, way $way at $speed m/s, and shuts behind them',
    ({ door, way, speed }) => {
      const swing = new DoorSwing();
      const [near, far] = way > 0 ? door.through : [door.through[1], door.through[0]];
      let [on, before] = [near - way * 8, 0];
      for (; (far - on) * way > 0; on += way * speed * FRAME) {
        swing.step(placeAt(door, on), speed > 3, FRAME);
        const now = find(swing, door);
        // Smoothly, never all at once.
        expect((now?.share ?? 0) - before).toBeLessThan(0.05);
        before = now?.share ?? 0;
        if ((near - on) * way > 7) expect(now).toBeUndefined();
        // From arm's length on, it's as good as open. It always swings away.
        if ((near - on) * way < 0.35) expect(angleOf(before)).toBeGreaterThan(angleOf(1) * 0.97);
        if (now) expect(now.way).toBe(way);
      }
      for (let i = 0; i < 400; i++, on += way * speed * FRAME) swing.step(placeAt(door, on), speed > 3, FRAME);
      expect(swing.ajar).toEqual([]);
      expect(swing.inTheWay).toEqual([]);
    },
  );

  test('only one door is ever open: they are too far apart', () => {
    for (const a of DOORWAYS) {
      for (const b of DOORWAYS) {
        if (a === b) continue;
        const [p, q] = [placeAt(a, middleOf(a).on), placeAt(b, middleOf(b).on)];
        expect(Math.hypot(p.x - q.x, p.z - q.z), `${a.id} and ${b.id}`).toBeGreaterThan(13);
      }
    }
  });

  test('nobody about, or somebody four floors up, opens nothing', () => {
    const swing = new DoorSwing();
    const [door] = DOORWAYS as [Doorway];
    const at = placeAt(door, door.through[0] - 1);
    for (let i = 0; i < 60; i++) swing.step({ ...at, feet: 8 }, false, FRAME);
    expect(swing.ajar).toEqual([]);
    for (let i = 0; i < 60; i++) swing.step(at, false, FRAME);
    expect(find(swing, door)?.share).toBe(1);
    for (let i = 0; i < 60; i++) swing.step(undefined, false, FRAME);
    expect(swing.ajar).toEqual([]);
  });

  test('an open leaf is something to walk into, but never where someone already is', () => {
    const [door] = DOORWAYS as [Doorway];
    const [{ hinge, pivot } = { hinge: 0, pivot: 0 }] = hungLeaves(door, 1);
    const swing = new DoorSwing();
    swing.step(placeAt(door, door.through[0] - 1), false, 1);
    expect(swing.inTheWay).toHaveLength(2);
    swing.shut();
    expect([swing.ajar, swing.inTheWay]).toEqual([[], []]);

    swing.step(placeAt(door, door.through[0] - 1), false, 0.3);
    const inIt = placeAt(door, pivot + 0.6, hinge + 0.05);
    swing.step(inIt, false, 1);
    expect(swing.inTheWay).toEqual([]);
    swing.step(placeAt(door, pivot + 0.6, hinge - LEAF_CLEARANCE - 0.05), false, FRAME);
    expect(swing.inTheWay).toHaveLength(2);
  });
});

describe('drawing them', () => {
  const [diner] = DOORWAYS as [Doorway];
  const materials = { darkMetal: psxMaterial(), interiorTrim: psxMaterial(), interiorDark: psxMaterial() } as unknown as TownMaterials;

  /** A wall across the diner's door, the door's two pictures on it, and a wreath hung on the street side. */
  function town() {
    const [root, layer] = [new Group(), new Group()];
    const [wallMaterial, front, back, leaves] = [psxMaterial(), psxMaterial(), psxMaterial(), psxMaterial()];
    const wall = new Mesh(new BoxGeometry(3, 3, 0.3), wallMaterial);
    wall.position.set(4, 1.5, 7.15);
    const picture = (z: number, material: typeof front, turn: number) => {
      const mesh = new Mesh(new PlaneGeometry(1, 2.1), material);
      mesh.position.set(4, 1.2, z);
      mesh.rotation.y = turn;
      return mesh;
    };
    const wreath = new Mesh(new PlaneGeometry(0.6, 0.6), leaves);
    // As far out as a real one's bow.
    wreath.position.set(4, 1.62, 6.8);
    layer.add(wreath);
    root.add(wall, picture(6.98, front, Math.PI), picture(7.32, back, 0), layer);
    root.updateMatrixWorld(true);
    return { root, layer, wall, wreath, front, back, leaves, doors: new Doors({ root, loose: [layer] }, materials) };
  }

  /** Where everything drawn with a material is, while the door stands like this. */
  function drawnWith(root: Group, material: unknown): Box3 {
    const box = new Box3();
    const point = new Vector3();
    root.traverse((object) => {
      if (!(object instanceof Mesh) || object.material !== material) return;
      const geometry = object.geometry as BufferGeometry;
      const position = geometry.getAttribute('position');
      const count = geometry.index?.count ?? position.count;
      for (let i = 0; i < count; i++) box.expandByPoint(point.fromBufferAttribute(position, geometry.index ? geometry.index.getX(i) : i).applyMatrix4(object.matrixWorld));
    });
    return box;
  }

  test('the door and its wreath swing in from the street, and the town is whole again after', () => {
    const { root, wall, wreath, front, back, leaves, doors } = town();
    const [whole, hung] = [wall.geometry, wreath.geometry];
    const things = root.children.length;
    doors.during([{ door: diner, share: 1, way: 1 }], () => {
      expect(wall.geometry).not.toBe(whole);
      for (const material of [front, back, leaves]) {
        const box = drawnWith(root, material);
        // Folded back along the frame's far side, into the room.
        expect(box.min.x, 'x').toBeGreaterThan(4.2);
        expect(box.max.z, 'z').toBeGreaterThan(7.5);
      }
    });
    expect([wall.geometry, wreath.geometry, root.children.length]).toEqual([whole, hung, things]);
  });

  test('going out it swings into the street, and starts exactly where the picture of it was', () => {
    const { root, back, doors } = town();
    doors.during([{ door: diner, share: 1, way: -1 }], () => expect(drawnWith(root, back).min.z).toBeLessThan(6.4));
    doors.during([{ door: diner, share: 1e-6, way: -1 }], () => {
      const box = drawnWith(root, back);
      expect([box.min.z, box.max.z]).toEqual([expect.closeTo(7.32, 4), expect.closeTo(7.32, 4)]);
      expect([box.min.x, box.max.x]).toEqual([expect.closeTo(3.5, 4), expect.closeTo(4.5, 4)]);
    });
  });

  test('a curtain that hangs across the door from beside it is drawn aside, not swung', () => {
    const { root, doors } = town();
    const cloth = psxMaterial();
    const curtain = new Mesh(new PlaneGeometry(1.2, 2.3, 6, 1), cloth);
    curtain.position.set(3.2, 1.3, 7.38);
    root.add(curtain);
    root.updateMatrixWorld(true);
    // Shut, it reaches 0.3 m across. Then it's narrowed to its edge, still in its own place.
    doors.during([{ door: diner, share: 1e-6, way: 1 }], () => expect(drawnWith(root, cloth).max.x).toBeCloseTo(3.8, 2));
    doors.during([{ door: diner, share: 1, way: 1 }], () => {
      const box = drawnWith(root, cloth);
      expect(box.max.x).toBeLessThan(3.52);
      expect(box.min.x).toBeCloseTo(2.6, 4);
      expect([box.min.z, box.max.z]).toEqual([expect.closeTo(7.38, 4), expect.closeTo(7.38, 4)]);
    });
  });

  test('a wreath put up or taken down later is noticed, and trouble while drawing leaves no hole', () => {
    const { root, layer, wall, wreath, leaves, doors } = town();
    const open = [{ door: diner, share: 1, way: 1 }] as const;
    doors.during(open, () => undefined);
    layer.remove(wreath);
    doors.during(open, () => expect(drawnWith(root, leaves).isEmpty()).toBe(true));
    layer.add(wreath);
    doors.during(open, () => expect(drawnWith(root, leaves).min.x).toBeGreaterThan(4.2));
    const whole = wall.geometry;
    expect(() => doors.during(open, () => { throw new Error('no'); })).toThrow('no');
    expect(wall.geometry).toBe(whole);
  });
});
