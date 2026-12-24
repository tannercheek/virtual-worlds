import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Mesh,
  Object3D,
  ShaderMaterial,
  Vector3,
  type Material,
} from 'three';
import { describe, expect, test } from 'vitest';
import { batchStatic, BATCH_CELL } from '../../src/engine/batch';
import { box } from '../../src/world/kit';

/** Stands in for a PSX material: batching only reads its identity, `transparent` and `uSway`. */
const material = (sway = 0, transparent = false): ShaderMaterial =>
  new ShaderMaterial({ uniforms: { uSway: { value: sway } }, transparent });

const meshes = (zone: Object3D): Mesh[] => {
  const found: Mesh[] = [];
  zone.traverse((o) => o instanceof Mesh && found.push(o));
  return found;
};

const triangles = (mesh: Mesh): number =>
  (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3;

const totalTriangles = (zone: Object3D): number =>
  meshes(zone).reduce((sum, mesh) => sum + triangles(mesh), 0);

/** The box around every vertex of a mesh, as placed in the world. */
function worldBounds(mesh: Mesh): Box3 {
  mesh.updateWorldMatrix(true, false);
  return new Box3().setFromObject(mesh, true);
}

function zoneOf(...objects: Object3D[]): Group {
  const zone = new Group();
  zone.add(...objects);
  return zone;
}

describe('batchStatic', () => {
  test('merges boxes that share a material into one mesh, keeping every triangle', () => {
    const brick = material();
    const zone = zoneOf(box(0, 0, 0, 4, 3, 4, brick), box(10, 0, 0, 4, 3, 4, brick), box(20, 1, 5, 2, 2, 2, brick));
    const before = totalTriangles(zone);
    const report = batchStatic(zone);
    expect(meshes(zone)).toHaveLength(1);
    expect(report).toEqual({ merged: 3, made: 1, kept: 0 });
    expect(totalTriangles(zone)).toBe(before);
  });

  test('a single-material box keeps all six faces', () => {
    // BoxGeometry numbers its groups 0–5, but with one material they all draw with it.
    const zone = zoneOf(box(0, 0, 0, 1, 1, 1, material()));
    batchStatic(zone);
    expect(totalTriangles(zone)).toBe(12);
  });

  test('bakes each mesh into world space, including turns and parents', () => {
    const concrete = material();
    const turned = box(5, 0, 5, 2, 1, 6, concrete, { ry: Math.PI / 2 });
    const parent = new Group();
    parent.position.set(30, 2, 10);
    parent.add(box(1, 0, 1, 2, 2, 2, concrete));
    const zone = zoneOf(turned, parent);
    const expected = new Box3();
    for (const mesh of meshes(zone)) expected.union(worldBounds(mesh));
    batchStatic(zone);
    const [merged] = meshes(zone);
    expect(merged && worldBounds(merged).min.distanceTo(expected.min)).toBeLessThan(1e-4);
    expect(merged && worldBounds(merged).max.distanceTo(expected.max)).toBeLessThan(1e-4);
  });

  test('normals follow the turn and stay unit length', () => {
    const zone = zoneOf(box(0, 0, 0, 2, 2, 2, material(), { ry: Math.PI / 2 }));
    batchStatic(zone);
    const [merged] = meshes(zone);
    const normals = merged?.geometry.getAttribute('normal');
    if (!normals) throw new Error('The merged mesh has no normals.');
    const seen = new Set<string>();
    for (let i = 0; i < normals.count; i++) {
      const n = new Vector3().fromBufferAttribute(normals, i);
      expect(n.length()).toBeCloseTo(1, 5);
      seen.add(n.toArray().map((v) => Math.round(v)).join());
    }
    // Still the six axis directions, just assigned to different faces.
    expect(seen.size).toBe(6);
  });

  test('splits a box with a material for each face and merges each part with its own kind', () => {
    const wall = material();
    const roof = material();
    const faces = [wall, wall, roof, wall, wall, wall] as const;
    const zone = zoneOf(box(0, 0, 0, 2, 2, 2, faces), box(5, 0, 0, 2, 2, 2, faces));
    const before = totalTriangles(zone);
    batchStatic(zone);
    const merged = meshes(zone);
    expect(merged).toHaveLength(2);
    expect(totalTriangles(zone)).toBe(before);
    expect(new Set(merged.map((mesh) => mesh.material))).toEqual(new Set<Material>([wall, roof]));
    // The roof is one face on each box, split into 2 × 2 squares for lighting: 8 triangles each.
    expect(triangles(merged.find((mesh) => mesh.material === roof) as Mesh)).toBe(16);
  });

  test('keeps different materials apart', () => {
    const zone = zoneOf(box(0, 0, 0, 1, 1, 1, material()), box(3, 0, 0, 1, 1, 1, material()));
    batchStatic(zone);
    expect(meshes(zone)).toHaveLength(2);
  });

  test('keeps far-apart meshes in separate cells, so the ones out of view can be skipped', () => {
    const brick = material();
    const zone = zoneOf(box(0, 0, 0, 1, 1, 1, brick), box(BATCH_CELL * 3, 0, 0, 1, 1, 1, brick));
    batchStatic(zone);
    expect(meshes(zone)).toHaveLength(2);
  });

  test('leaves see-through, ordered, opted-out, oversized and non-mesh objects where they are', () => {
    const glass = material(0, true);
    const pane = box(1, 0, 2, 1, 1, 1, glass);
    const late = box(3, 0, 2, 1, 1, 1, material());
    late.renderOrder = 2;
    const moving = box(5, 0, 2, 1, 1, 1, material());
    moving.userData.static = false;
    const huge = box(0, 0, 0, BATCH_CELL + 1, 1, 4, material(), { seg: 40, max: 4 });
    const wires = new LineSegments(new BufferGeometry());
    wires.position.set(7, 8, 9);
    const holder = new Group();
    holder.position.set(40, 0, 40);
    holder.add(pane);
    const zone = zoneOf(holder, late, moving, huge, wires);

    const worldBefore = [pane, late, moving, huge, wires].map((o) => worldBounds(o as Mesh).min.toArray());
    const report = batchStatic(zone);
    expect(report.merged).toBe(0);
    expect(report.kept).toBe(5);
    expect(zone.children).toHaveLength(5);
    const kept = [pane, late, moving, huge, wires];
    expect(kept.every((o) => o.parent === zone)).toBe(true);
    // Moving them out of their group must not move them in the world.
    kept.forEach((object, i) => {
      const after = object instanceof Mesh ? worldBounds(object).min.toArray() : [];
      if (object instanceof Mesh) expect(after).toEqual(worldBefore[i]);
    });
    expect(pane.getWorldPosition(new Vector3()).toArray()).toEqual([41, 0.5, 42]);
  });

  test('leaves meshes with extra attributes alone', () => {
    const windows = new Mesh(new BoxGeometry(1, 1, 1), material());
    windows.geometry.setAttribute('aWin', new Float32BufferAttribute(new Array(24 * 4).fill(0), 4));
    const zone = zoneOf(windows);
    expect(batchStatic(zone)).toEqual({ merged: 0, made: 0, kept: 1 });
  });

  describe('swaying leaves', () => {
    // The wind bends a leaf by its height above its object's origin, so that mustn't change.
    const heightOf = (mesh: Mesh) => mesh.geometry.getAttribute('position').getY(0);

    test('merge within the object they hang from, and stay relative to it', () => {
      const leaves = material(1);
      const tree = new Group();
      tree.position.set(50, 0, 20);
      tree.scale.setScalar(2);
      tree.rotation.y = 1;
      const [a, b] = [0, 1].map((k) => {
        const card = new Mesh(new BoxGeometry(2, 3, 0.1).translate(0, 4, 0), leaves);
        card.rotation.y = k;
        return card;
      });
      tree.add(a as Mesh, b as Mesh);
      const zone = zoneOf(tree);
      const before = totalTriangles(zone);
      const originals = meshes(zone).map(worldBounds);
      batchStatic(zone);

      const merged = meshes(zone);
      expect(merged).toHaveLength(1);
      expect(totalTriangles(zone)).toBe(before);
      // Still measured from the tree's origin: the card spans 2.5 to 5.5 up.
      const mesh = merged[0] as Mesh;
      mesh.geometry.computeBoundingBox();
      expect(mesh.geometry.boundingBox?.min.y).toBeCloseTo(2.5, 5);
      expect(heightOf(mesh)).toBeGreaterThan(2);
      // And in the same place in the world.
      const union = new Box3();
      for (const box3 of originals) union.union(box3);
      expect(worldBounds(mesh).min.distanceTo(union.min)).toBeLessThan(1e-4);
    });

    test('stay as they are when they hang straight from the zone', () => {
      const lone = new Mesh(new BoxGeometry(1, 1, 1), material(1));
      lone.position.y = 3;
      const zone = zoneOf(lone);
      expect(batchStatic(zone)).toEqual({ merged: 0, made: 0, kept: 1 });
      expect(lone.parent).toBe(zone);
    });

    test('stay as they are when their own placement changes their height', () => {
      const tree = new Group();
      const leaf = new Mesh(new BoxGeometry(1, 1, 1), material(1));
      leaf.position.y = 2;
      tree.add(leaf);
      const zone = zoneOf(tree);
      expect(batchStatic(zone)).toEqual({ merged: 0, made: 0, kept: 1 });
    });
  });

  test('is repeatable: the same zone batches to the same geometry', () => {
    const build = () => {
      const brick = material();
      return zoneOf(box(1, 0, 1, 2, 2, 2, brick), box(8, 0, 3, 3, 2, 2, brick));
    };
    const [a, b] = [build(), build()];
    batchStatic(a);
    batchStatic(b);
    const positions = (zone: Group) => Array.from(meshes(zone)[0]?.geometry.getAttribute('position').array ?? []);
    expect(positions(a)).toEqual(positions(b));
  });
});
