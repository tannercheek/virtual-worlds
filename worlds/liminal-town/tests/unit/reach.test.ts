import { BoxGeometry, BufferGeometry, Camera, Float32BufferAttribute, Group, LineSegments, Mesh, Points, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { psxMaterial } from '../../src/engine/psx-material';
import { BEYOND_REACH_LAYER, FOG_REACH, leaveOutBeyondReach } from '../../src/engine/reach';
import { topDownCamera } from '../../src/engine/map-camera';
import { SCHEMA } from '../../src/state/params';

/** A 2 m box standing with its middle at (x, 1, z). */
function boxAt(x: number, z: number, material = psxMaterial()): Mesh {
  const mesh = new Mesh(new BoxGeometry(2, 2, 2), material);
  mesh.position.set(x, 1, z);
  return mesh;
}

/** Whether the town's camera (layer 0 only) would draw it. */
const drawn = (object: Mesh | LineSegments | Points): boolean => object.layers.test(new Camera().layers);

const eye = new Vector3(0, 1.7, 0);

describe('leaving out what the fog has taken', () => {
  test('even the thinnest fog the slider allows leaves nothing to see at the reach', () => {
    const fog = SCHEMA.find((entry) => entry.key === 'fog');
    const thinnest = fog && 'min' in fog ? fog.min : 0;
    expect(thinnest).toBeGreaterThan(0);
    // What's left of a thing's own colour there, in levels out of 255.
    expect(Math.exp(-((thinnest * FOG_REACH) ** 2)) * 255).toBeLessThan(0.02);
    // And the far land, which the fog fades things into from 250 m (horizon.glsl), has taken over.
    expect(FOG_REACH).toBeGreaterThanOrEqual(250);
  });

  test('leaves out only outdoor things wholly beyond the reach', () => {
    const zone = new Group();
    const near = boxAt(0, -50);
    const justInside = boxAt(0, -(FOG_REACH + 0.5));
    const far = boxAt(0, -(FOG_REACH + 10));
    zone.add(near, justInside, far);
    leaveOutBeyondReach(zone, eye);
    expect(drawn(near)).toBe(true);
    // Its near face is inside the reach, though its middle isn't.
    expect(drawn(justInside)).toBe(true);
    expect(drawn(far)).toBe(false);
  });

  test('brings things back as the camera comes near, so a shot never depends on the last one', () => {
    const zone = new Group();
    const far = boxAt(400, 0);
    zone.add(far);
    leaveOutBeyondReach(zone, eye);
    expect(drawn(far)).toBe(false);
    leaveOutBeyondReach(zone, new Vector3(300, 1.7, 0));
    expect(drawn(far)).toBe(true);
  });

  test('goes by where things are in the world, inside their groups', () => {
    const zone = new Group();
    const area = new Group();
    area.position.set(0, 0, -500);
    const piece = boxAt(0, 0);
    area.add(piece);
    zone.add(area);
    leaveOutBeyondReach(zone, eye);
    expect(drawn(piece)).toBe(false);
  });

  test('goes by the whole of a big piece, not its middle', () => {
    const zone = new Group();
    // 400 m long, from 100 m to 500 m away: its middle is beyond the reach, its near end isn't.
    const road = new Mesh(new BoxGeometry(4, 0.1, 400), psxMaterial());
    road.position.set(0, 0, -300);
    zone.add(road);
    leaveOutBeyondReach(zone, eye);
    expect(drawn(road)).toBe(true);
  });

  test('keeps interiors, glass and what follows the camera, which the fog never fully takes', () => {
    const zone = new Group();
    const room = boxAt(0, -500, psxMaterial({ interior: true }));
    const glass = boxAt(0, -500);
    glass.material = psxMaterial();
    glass.material.transparent = true;
    const rain = new LineSegments(new BufferGeometry(), psxMaterial());
    rain.geometry.setAttribute('position', new Float32BufferAttribute([0, 0, -500, 0, 1, -500], 3));
    rain.frustumCulled = false;
    zone.add(room, glass, rain);
    leaveOutBeyondReach(zone, eye);
    expect([room, glass, rain].map(drawn)).toEqual([true, true, true]);
  });

  test('leaves out far lines too, such as power lines', () => {
    const zone = new Group();
    const wire = new LineSegments(new BufferGeometry(), psxMaterial());
    wire.geometry.setAttribute('position', new Float32BufferAttribute([0, 8, -500, 25, 8, -500], 3));
    zone.add(wire);
    leaveOutBeyondReach(zone, eye);
    expect(drawn(wire)).toBe(false);
  });

  test('a part that is hidden anyway is left alone, and sorted out when it shows again', () => {
    const zone = new Group();
    const area = new Group();
    const far = boxAt(0, -500);
    area.add(far);
    zone.add(area);
    area.visible = false;
    leaveOutBeyondReach(zone, eye);
    expect(drawn(far)).toBe(true);
    area.visible = true;
    leaveOutBeyondReach(zone, eye);
    expect(drawn(far)).toBe(false);
  });

  test('the debug map, which has no fog, still sees everything', () => {
    const zone = new Group();
    const far = boxAt(0, -500);
    zone.add(far);
    leaveOutBeyondReach(zone, eye);
    const map = topDownCamera({ x0: -460, x1: 460, z0: -720, z1: 460 });
    expect(far.layers.test(map.layers)).toBe(true);
    expect(far.layers.isEnabled(BEYOND_REACH_LAYER)).toBe(true);
  });
});
