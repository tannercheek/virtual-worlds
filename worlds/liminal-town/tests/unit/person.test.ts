import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Vector2, Vector3, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { isShot, type Shot } from '../../src/engine/io';
import { PEOPLE, PERSON_POSES, RESTS, isShotPerson, wholeDegrees, type ShotPerson } from '../../src/engine/person';
import { NOT_IN_MOODS, readPasted, snapshot } from '../../src/state/moods';
import { SCHEMA, defaultParams, entryFor, isShown } from '../../src/state/params';
import { AT_THE_LAKE, personFrom, personOf, personParams } from '../../src/state/person';
import { MODELS, PACKS } from '../../src/world/assets/manifest';
import { PERSON_FILES } from '../../src/world/assets/people-files';
import { changePose, placeAt } from '../../src/world/place-person';
import { seatAt, sittingSpot, standingSpot } from '../../src/world/placing';
import { breathAt, weightAt } from '../../src/world/resting';
import { figureShape } from '../../src/world/props/figure';
import { keepAnimation } from '../../tools/keep-animation';
import { addressOf } from '../../tools/model-files';

const MAN: ShotPerson = { who: 'suit', pose: 'pockets', p: [12.34, 0.15, -56.78], facing: 215, resting: 'shifting' };
const SHOT = { id: 'view-1', name: 'View 1', area: 'downtown', p: [0, 1.6, 0], yaw: 0, pitch: 0, fov: 55 };

describe('a shot’s person', () => {
  test('is kept whole, and anything else is refused', () => {
    expect(isShot({ ...SHOT, person: MAN })).toBe(true);
    for (const bad of [
      { ...MAN, who: 'horse' },
      { ...MAN, pose: 'dancing' },
      { ...MAN, p: [1, 2] },
      { ...MAN, p: [1, Number.NaN, 2] },
      { ...MAN, p: [1, 0, 5000] },
      { ...MAN, facing: 360 },
      { ...MAN, facing: 1.5 },
      { ...MAN, resting: 'dancing' },
      'yes',
      null,
    ]) {
      expect(isShotPerson(bad)).toBe(false);
      expect(isShot({ ...SHOT, person: bad })).toBe(false);
    }
  });

  test('goes into the settings and comes back the same, for everyone in every pose, however he rests', () => {
    for (const { who } of PEOPLE) {
      for (const [i, { pose }] of PERSON_POSES.entries()) {
        const person = { ...MAN, who, pose, resting: RESTS[i % RESTS.length]?.rest ?? 'still' };
        expect(personFrom({ ...defaultParams(), ...personParams(person) })).toEqual(person);
      }
    }
    expect(personFrom({ ...defaultParams(), ...personParams(undefined) })).toBeUndefined();
  });

  test('someone new breathes, and a view saved before he could stays still', () => {
    expect(defaultParams().personResting).toBe('breathing');
    expect(personParams(undefined).personResting).toBe('breathing');
    const { resting: _, ...before } = MAN;
    expect(isShotPerson(before)).toBe(true);
    expect(personParams(before).personResting).toBe('still');
    expect(personParams(personOf({ figure: true })).personResting).toBe('still');
  });

  test('a view saved with the old lakeside figure still shows someone at the wall', () => {
    expect(isShot({ ...SHOT, figure: true })).toBe(true);
    expect(personOf({ figure: true })).toEqual(AT_THE_LAKE);
    expect(personOf({ figure: false })).toBeUndefined();
    expect(personOf({ figure: true, person: MAN })).toEqual(MAN);
    expect(isShotPerson(AT_THE_LAKE)).toBe(true);
  });

  test('no built-in shot has one (DESIGN §11: empty by default)', () => {
    for (const shot of builtinShots as Shot[]) expect(personOf(shot)).toBeUndefined();
  });

  test('any turn becomes whole degrees from 0 to 359', () => {
    expect([-5, 0, 359.6, 360, 725, -360].map(wholeDegrees)).toEqual([355, 0, 0, 0, 5, 0]);
  });
});

describe('the settings', () => {
  const keys = SCHEMA.filter(({ group }) => group === 'Person').map(({ key }) => key);

  test('start with nobody, and no mood changes them', () => {
    expect(defaultParams().person).toBe('off');
    expect(keys).toHaveLength(7);
    for (const key of keys) expect(NOT_IN_MOODS).toContain(key);
  });

  test('his place is set in the picture, so it has no sliders', () => {
    const shown = keys.filter((key) => isShown(entryFor(key) ?? SCHEMA[0]));
    expect(shown).toEqual(['person', 'personPose', 'personResting', 'personFacing']);
  });

  test('copied settings bring him back exactly, and old ones their lakeside figure', () => {
    const params = { ...defaultParams(), ...personParams(MAN) };
    const copied = JSON.stringify(snapshot(params, { p: [0, 1, 2], yaw: 0, pitch: 0, fov: 55 }));
    expect(personFrom({ ...defaultParams(), ...readPasted(copied).values })).toEqual(MAN);
    const old = readPasted(JSON.stringify({ settings: { fog: 0.05, figure: 1 } }));
    expect(old.ignored).toEqual([]);
    expect(personFrom({ ...defaultParams(), ...old.values })).toEqual({ ...AT_THE_LAKE, resting: 'still' });
    // Copied after he could be placed, but before he could breathe.
    const { personResting: _, ...settings } = { ...defaultParams(), ...personParams(MAN) };
    expect(readPasted(JSON.stringify({ settings })).values.personResting).toBe('still');
    expect(readPasted(JSON.stringify({ settings: { fog: 0.05 } })).values).toEqual({ fog: 0.05 });
    expect(readPasted(JSON.stringify({ settings: { fog: 0.05, figure: 0 } })).values.person).toBe('off');
  });
});

/* ---------------------------------------------------------------- resting */

describe.each([
  ['breathing', breathAt, 0],
  ['shifting his weight', weightAt, -1],
] as const)('%s', (_, moveAt, lowest) => {
  const LOOPS = [2, 3.5, 6, 11, 20];

  test('starts and ends every loop in his plain pose, and moves in between', () => {
    for (const loop of LOOPS) {
      expect(moveAt(0, loop)).toBeCloseTo(0, 10);
      expect(moveAt(1, loop)).toBeCloseTo(0, 10);
      const all = Array.from({ length: 480 }, (_, i) => moveAt(i / 480, loop));
      expect(Math.max(...all)).toBeGreaterThan(0.25);
      expect(Math.max(...all)).toBeLessThanOrEqual(1);
      expect(Math.min(...all)).toBeGreaterThanOrEqual(lowest);
    }
  });

  test('never jumps, the join included, and never hurries however short the loop', () => {
    for (const loop of LOOPS) {
      const frames = loop * 24;
      for (let i = 0; i <= frames; i++) {
        const step = moveAt(((i + 1) % frames) / frames, loop) - moveAt((i % frames) / frames, loop);
        // At most this share of the whole movement in one frame.
        expect(Math.abs(step)).toBeLessThan(0.06);
      }
    }
  });
});

/* ---------------------------------------------------------------- standing and sitting */

const solid = new MeshBasicMaterial();

/** A box with its middle at x and z and its bottom at y, as the kit's are. */
function block(x: number, y: number, z: number, w: number, h: number, d: number, material = solid): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), material);
  mesh.position.set(x, y + h / 2, z);
  return mesh;
}

function scene(...parts: Object3D[]): Group {
  const root = new Group().add(block(0, -1, 0, 60, 1, 60), ...parts);
  root.updateMatrixWorld(true);
  return root;
}

/** A camera at (0, 1.6, 6) looking at a point, and the middle of its picture. */
function lookAt(x: number, y: number, z: number): PerspectiveCamera {
  const camera = new PerspectiveCamera(50, 16 / 9, 0.1, 500);
  camera.position.set(0, 1.6, 6);
  camera.lookAt(x, y, z);
  return camera;
}
const MIDDLE = new Vector2(0, 0);

/** A park bench 1.8 m long, facing the camera (+z), with a back. */
const bench = () => [block(0, 0.4, 0, 1.8, 0.06, 0.45), block(0, 0.46, -0.24, 1.8, 0.45, 0.05)];

describe('standing him where the picture was clicked', () => {
  test('on the ground, or on whatever flat thing was clicked', () => {
    expect(standingSpot(scene(), lookAt(1, 0, -3), MIDDLE)).toEqual([1, 0, -3]);
    expect(standingSpot(scene(block(1, 0, -3, 2, 0.15, 2)), lookAt(1, 0.15, -3), MIDDLE)).toEqual([1, 0.15, -3]);
  });

  test('at the foot of a wall, not in it', () => {
    const spot = standingSpot(scene(block(0, 0, -5, 10, 4, 1)), lookAt(0, 1.5, -4.5), MIDDLE);
    expect(spot).toEqual([0, 0, -4.1]);
  });

  test('nowhere in the sky', () => {
    expect(standingSpot(scene(), lookAt(0, 40, -3), MIDDLE)).toBeUndefined();
  });

  test('glass and hidden things are looked through', () => {
    const glass = new MeshBasicMaterial({ transparent: true, side: DoubleSide });
    const hidden = new Group().add(block(1, 0, 0, 4, 4, 0.1));
    hidden.visible = false;
    expect(standingSpot(scene(block(0, 0, 2, 10, 4, 0.02, glass), hidden), lookAt(1, 0, -3), MIDDLE)).toEqual([1, 0, -3]);
  });

  test('new, he faces the camera; moved, he keeps the way he faced', () => {
    const root = scene();
    expect(placeAt(root, lookAt(0, 0, -3), MIDDLE, { pose: 'standing', facing: undefined })).toEqual({ p: [0, 0, -3], facing: 0 });
    expect(placeAt(root, lookAt(0, 0, -3), MIDDLE, { pose: 'standing', facing: 77 })?.facing).toBe(77);
  });
});

describe('sitting him down', () => {
  test('on a bench’s edge, his back to its back, wherever on the seat was clicked', () => {
    for (const z of [0.15, 0, -0.1]) {
      const placed = placeAt(scene(...bench()), lookAt(0.3, 0.46, z), MIDDLE, { pose: 'sitting', facing: 123 });
      // Square with the bench, though the camera is off to one side.
      expect(Math.abs(((placed?.facing ?? 180) + 180) % 360 - 180)).toBeLessThanOrEqual(1);
      expect(placed?.p[1]).toBe(0.46);
      // His middle is a hand behind the front edge, at z = 0.225.
      expect(placed?.p[2]).toBeGreaterThan(-0.05);
      expect(placed?.p[2]).toBeLessThan(0.1);
    }
  });

  test('the gaps between a bench’s slats aren’t its edge', () => {
    const slats = [-0.15, 0, 0.15].map((z) => block(0, 0.42, z, 1.8, 0.04, 0.12));
    for (const z of [-0.15, 0, 0.15]) {
      const seat = seatAt(scene(...slats, block(0, 0.58, -0.26, 1.8, 0.24, 0.03)), new Vector3(0.2, 0.46, z), new Vector3(0, 1.6, 6));
      // The front slat ends at z = 0.21.
      expect(seat?.p[2]).toBeCloseTo(0.01, 1);
      expect(Math.cos(seat?.facing ?? Math.PI)).toBeGreaterThan(0.99);
    }
  });

  test('clicking the bench’s front counts as its seat', () => {
    const seat = sittingSpot(scene(block(0, 0, 0, 1.8, 0.45, 0.45)), lookAt(0, 0.3, 0.225), MIDDLE);
    expect(seat?.p[1]).toBe(0.45);
  });

  test('from behind the bench he still faces out of it, not into its back', () => {
    const seat = seatAt(scene(...bench()), new Vector3(0, 0.46, 0), new Vector3(0, 1.6, -6));
    expect(Math.cos(seat?.facing ?? Math.PI)).toBeGreaterThan(0.9);
  });

  test('on a low wall he faces the camera', () => {
    const seat = seatAt(scene(block(0, 0, 0, 20, 0.7, 0.4)), new Vector3(0, 0.7, 0), new Vector3(0, 1.6, 6));
    expect(Math.cos(seat?.facing ?? Math.PI)).toBeGreaterThan(0.9);
  });

  test('not on the ground, a kerb or a roof', () => {
    expect(sittingSpot(scene(), lookAt(0, 0, -3), MIDDLE)).toBeUndefined();
    expect(seatAt(scene(block(0, 0, 0, 5, 0.15, 1)), new Vector3(0, 0.15, 0), new Vector3(0, 1.6, 6))).toBeUndefined();
    expect(seatAt(scene(block(0, 0, 0, 5, 4, 1)), new Vector3(0, 4, 0), new Vector3(0, 6, 6))).toBeUndefined();
  });

  test('getting up, he steps down off the seat; sitting with no seat, he waits at a chair’s height', () => {
    const root = scene(...bench());
    const camera = lookAt(0, 0, 0);
    const up = changePose(root, camera, { p: [0, 0.46, 0.02], facing: 0 }, 'sitting', 'standing');
    expect(up.p).toEqual([0, 0, 0.52]);
    const down = changePose(root, camera, { p: [5, 0, 5], facing: 30 }, 'standing', 'sitting');
    expect(down).toEqual({ p: [5, 0.45, 5], facing: 30, seated: false });
    expect(changePose(root, camera, { p: [5, 0, 5], facing: 30 }, 'standing', 'pockets').p).toEqual([5, 0, 5]);
  });
});

/* ---------------------------------------------------------------- the files */

describe('his files', () => {
  test('come from a CC0 pack, and share no id with the town’s models', () => {
    const ids = PERSON_FILES.map(({ id }) => id);
    expect(new Set([...ids, ...MODELS.map(({ id }) => id)]).size).toBe(ids.length + MODELS.length);
    for (const { pack } of PERSON_FILES) expect(PACKS[pack].licence).toBe('CC0');
  });

  test('the stand-in is a person’s size, on the ground', () => {
    const shape = figureShape();
    shape.computeBoundingBox();
    expect(shape.boundingBox?.min.y).toBeCloseTo(0, 1);
    expect(shape.boundingBox?.max.y).toBeCloseTo(1.78, 1);
  });

  test('an @ in a folder’s name is left alone, since Vite can’t find it otherwise', () => {
    expect(addressOf('assets/models', 'quaternius/Pack by @Q/a b.gltf')).toBe('assets/models/quaternius/Pack%20by%20@Q/a%20b.gltf');
  });

  test('the site’s copy keeps the shape and one animation, and drops the rest', () => {
    const bytes = Buffer.from([1, 2, 3, 0, 9, 9, 9, 9, 4, 5, 6, 7]);
    const view = (byteOffset: number, byteLength: number) => ({ buffer: 0, byteOffset, byteLength });
    const text = JSON.stringify({
      buffers: [{ uri: `data:application/octet-stream;base64,${bytes.toString('base64')}`, byteLength: 12 }],
      bufferViews: [view(0, 3), view(4, 4), view(8, 4)],
      accessors: [{ bufferView: 0 }, { bufferView: 1 }, { bufferView: 2 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      animations: [
        { name: 'Run', samplers: [{ input: 1, output: 1 }] },
        { name: 'Rest', samplers: [{ input: 2, output: 2 }] },
      ],
    });
    const kept = JSON.parse(keepAnimation(text, 'Rest')) as {
      buffers: { uri: string; byteLength: number }[];
      bufferViews: { byteOffset: number; byteLength: number }[];
      accessors: { bufferView: number }[];
      animations: { name: string; samplers: { input: number }[] }[];
      meshes: { primitives: { attributes: { POSITION: number } }[] }[];
    };
    expect(kept.animations.map(({ name }) => name)).toEqual(['Rest']);
    expect(kept.accessors).toHaveLength(2);
    const data = Buffer.from(kept.buffers[0]?.uri.split(',')[1] ?? '', 'base64');
    const read = (accessor = -1) => {
      const at = kept.bufferViews[kept.accessors[accessor]?.bufferView ?? -1];
      return at && [...data.subarray(at.byteOffset, at.byteOffset + at.byteLength)];
    };
    expect(read(kept.meshes[0]?.primitives[0]?.attributes.POSITION)).toEqual([1, 2, 3]);
    expect(read(kept.animations[0]?.samplers[0]?.input)).toEqual([4, 5, 6, 7]);
    expect(data).toHaveLength(8);
  });
});
