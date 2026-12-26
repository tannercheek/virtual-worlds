import { BoxGeometry, DataTexture, Group, Mesh, PlaneGeometry, type Material, type Object3D } from 'three';
import { describe, expect, test } from 'vitest';
import type { Vec3 } from '../../src/engine/io';
import { psxMaterial } from '../../src/engine/psx-material';
import { DOORWAYS } from '../../src/world/doorways';
import { HEAD } from '../../src/world/footing';
import { EYE_HEIGHT } from '../../src/world/landing';
import { GROUND_Y } from '../../src/world/layout';
import { BODY, JUMP, Walker } from '../../src/world/walking';

/** Jumping (step 7.10b), in a small made-up yard on flat ground, away from every building. */

const wire = new DataTexture(new Uint8Array(4), 1, 1);
const stone = psxMaterial();
const water = psxMaterial();

const [X, Z] = [110, 0];
const FRAME = 1 / 60;
const [WALK, RUN] = [2.6, 6];

function box(x: number, z: number, [w, h, d]: readonly [number, number, number], y = 0): Mesh {
  const mesh = new Mesh(new BoxGeometry(w, h, d), stone);
  mesh.position.set(X + x, GROUND_Y + y + h / 2, Z + z);
  return mesh;
}

function yard(things: readonly Object3D[], loose: readonly Object3D[] = []): Walker {
  const root = new Group();
  const [land, layer] = [new Group(), new Group()];
  if (loose.length > 0) layer.add(...loose);
  root.add(land, layer, ...things);
  root.updateMatrixWorld(true);
  return new Walker({ root, land, loose: [layer], fenceWire: wire, water: water as Material });
}

const START: Vec3 = [X, GROUND_Y + EYE_HEIGHT, Z];
/** The same place, but for rounding. */
const expectAt = (p: Vec3, there: Vec3): void => p.forEach((value, i) => expect(value).toBeCloseTo(there[i] ?? NaN, 6));
const feet = (p: Vec3): number => p[1] - EYE_HEIGHT - GROUND_Y;
const east = (p: Vec3): number => p[0] - X;
const south = (p: Vec3): number => p[2] - Z;

interface Way {
  /** Metres a second. */
  x?: number;
  z?: number;
  seconds?: number;
  frame?: number;
  /** Jumps at every one of these seconds, or at every frame. */
  jumps?: readonly number[] | 'always';
}

/** Where the eye was after each frame. */
function go(walker: Walker, from: Vec3, { x = 0, z = 0, seconds = 1.2, frame = FRAME, jumps = [] }: Way): Vec3[] {
  let p = walker.walk(from, 0, 0, false, frame);
  const seen: Vec3[] = [];
  const waiting = jumps === 'always' ? [] : [...jumps];
  for (let i = 0; i < Math.round(seconds / frame); i++) {
    if (jumps === 'always') walker.jump();
    else if (waiting[0] !== undefined && i * frame >= waiting[0] - 1e-9) {
      waiting.shift();
      walker.jump();
    }
    p = walker.walk(p, x * frame, z * frame, Math.hypot(x, z) > 3, frame);
    seen.push(p);
  }
  return seen;
}

const last = (seen: readonly Vec3[]): Vec3 => seen.at(-1) ?? START;
const highest = (seen: readonly Vec3[]): number => Math.max(...seen.map(feet));
/** The biggest change of height, or sideways, in one frame. */
const jolt = (seen: readonly Vec3[]): number =>
  Math.max(...seen.slice(1).map((p, i) => Math.max(Math.abs(p[1] - (seen[i]?.[1] ?? 0)), Math.hypot(p[0] - (seen[i]?.[0] ?? 0), p[2] - (seen[i]?.[2] ?? 0)))));

/** Stands on the ground beside things, then sets off. */
function ready(walker: Walker, x = 0, z = 0): Vec3 {
  return walker.stand({ p: [X + x, START[1], Z + z], yaw: 0, pitch: 0 }).p;
}

describe('the jump', () => {
  test('goes up half a metre and down again, whatever the frame rate', () => {
    for (const frame of [1 / 144, 1 / 60, 1 / 24, 1 / 10]) {
      const walker = yard([]);
      const seen = go(walker, ready(walker), { jumps: [0], frame });
      expect(highest(seen), `${frame}`).toBeLessThanOrEqual(JUMP + 1e-6);
      expect(highest(seen), `${frame}`).toBeGreaterThan(JUMP - 0.02);
      expectAt(last(seen), START);
      const inTheAir = seen.filter((p) => feet(p) > 0.001).length * frame;
      expect(inTheAir, `${frame}`).toBeGreaterThan(0.5);
      expect(inTheAir, `${frame}`).toBeLessThan(0.75);
    }
  });

  test('carries you along at the pace you were going, and you can turn in the air', () => {
    const walker = yard([]);
    const seen = go(walker, ready(walker), { x: WALK, seconds: 0.6, jumps: [0] });
    expect(feet(last(seen))).toBeGreaterThan(0);
    expect(east(last(seen))).toBeCloseTo(WALK * 0.6, 5);
    const back = go(walker, last(seen), { z: WALK, seconds: 0.5 });
    expect(south(last(back))).toBeCloseTo(WALK * 0.5, 5);
    expect(feet(last(back))).toBeCloseTo(0, 6);
  });

  test('one press is one jump, and none from the air, but a moment early counts', () => {
    const count = (jumps: readonly number[]): number => {
      const walker = yard([]);
      const seen = go(walker, ready(walker), { seconds: 2.5, jumps });
      return seen.filter((p, i) => feet(p) > 1e-6 && feet(seen[i - 1] ?? START) <= 1e-6).length;
    };
    expect(count([0])).toBe(1);
    expect(count([0, 0.3])).toBe(1);
    expect(count([0, 0.58])).toBe(2);
    expect(count([0, 1])).toBe(2);
  });

  test('only the picture dips on landing, a little, and it comes back', () => {
    const walker = yard([]);
    let p = ready(walker);
    walker.jump();
    let [lowest, dips] = [0, 0];
    for (let i = 0; i < 120; i++) {
      p = walker.walk(p, 0, 0, false, FRAME);
      if (p[1] > START[1] + 1e-6) expect(walker.bob).toBeCloseTo(0, 9);
      lowest = Math.min(lowest, walker.bob);
      if (walker.bob < 0) dips++;
    }
    expect(lowest).toBeLessThan(-0.03);
    expect(lowest).toBeGreaterThan(-0.08);
    expect(dips * FRAME).toBeLessThan(0.7);
    expect(walker.bob).toBe(0);
    expectAt(p, START);
  });

  test('gets you up from a shot, but a shot opened in mid-air stays as it was framed', () => {
    const walker = yard([]);
    const low: Vec3 = [X + 5, GROUND_Y + 0.9, Z];
    const up = go(walker, low, { jumps: [0.1] });
    expect(up[3]).toEqual(low);
    expect(highest(up)).toBeGreaterThan(0.3);
    expect(jolt(up)).toBeLessThan(0.2);
    expect(feet(last(up))).toBeCloseTo(0, 6);

    const half = go(walker, last(up), { seconds: 0.3, jumps: [0] });
    expect(feet(last(half))).toBeGreaterThan(0.4);
    expect(last(go(walker, low, {}))).toEqual(low);
    // And the jump isn't finished later.
    expect(highest(go(walker, low, { x: WALK }))).toBeCloseTo(0, 2);
  });
});

describe('what a jump gets onto', () => {
  /** Walks at something 4 m long, jumping from every distance in turn. The highest it ever stood. */
  function attempts(make: () => Mesh[], pace: number): { over: number; most: number; jolted: number } {
    let [over, most, jolted] = [0, 0, 0];
    for (let from = 0.35; from < 1.6; from += 0.05) {
      const walker = yard(make());
      const start = ready(walker, 2 - from - BODY);
      const seen = go(walker, start, { x: pace, seconds: 0.9, jumps: [0] });
      const still = go(walker, last(seen), { seconds: 1 });
      most = Math.max(most, feet(last(still)));
      if (east(last(still)) > 2.1) over++;
      jolted = Math.max(jolted, jolt(seen));
    }
    return { over, most, jolted };
  }

  test('a bench and a picnic table, smoothly, walking and running', () => {
    for (const height of [0.45, 0.78]) {
      for (const pace of [WALK, RUN]) {
        const { most, jolted } = attempts(() => [box(4, 0, [4, height, 4])], pace);
        expect(most, `${height} at ${pace}`).toBeCloseTo(height, 3);
        expect(jolted, `${height} at ${pace}`).toBeLessThan(0.13);
      }
    }
  });

  test('not a fence, a car or a wall, from any distance', () => {
    for (const height of [0.95, 1.4, 3]) {
      for (const pace of [WALK, RUN]) {
        const { over, most } = attempts(() => [box(2.05, 0, [0.1, height, 6])], pace);
        expect(over, `${height} at ${pace}`).toBe(0);
        expect(most, `${height} at ${pace}`).toBeCloseTo(0, 6);
      }
    }
  });

  test('nor a picket fence from a kerb, though a low rail is no trouble', () => {
    const kerb = () => box(0, 0, [3.4, 0.2, 6]);
    for (const pace of [WALK, RUN]) {
      expect(attempts(() => [kerb(), box(2.05, 0, [0.03, 0.94, 6])], pace).over).toBe(0);
      expect(attempts(() => [box(2.05, 0, [0.03, 0.55, 6])], pace).over).toBeGreaterThan(3);
    }
    // Even hopping up and down against it.
    const walker = yard([kerb(), box(2.05, 0, [0.03, 0.94, 6])]);
    expect(Math.max(...go(walker, ready(walker), { x: WALK, seconds: 6, jumps: 'always' }).map(east))).toBeLessThan(2.05 - 0.25);
  });

  test('up against something the right height, holding W, the first jump does it', () => {
    const walker = yard([box(3, 0, [2, 0.78, 4])]);
    const there = last(go(walker, ready(walker), { x: WALK, seconds: 1.5 }));
    expect(east(there)).toBeCloseTo(2 - BODY, 2);
    expect(feet(last(go(walker, there, { x: WALK, seconds: 0.8, jumps: [0] })))).toBeCloseTo(0.78, 2);
  });

  test('clutter: a crate, but never a bottle', () => {
    const crate = yard([], [box(3, 0, [2, 0.6, 2])]);
    expect(highest(go(crate, ready(crate), { x: WALK, seconds: 2 }))).toBeCloseTo(0, 6);
    expect(feet(last(go(crate, ready(crate, 1.5), { x: WALK, seconds: 0.8, jumps: [0] })))).toBeCloseTo(0.6, 2);
    const bottle = yard([], [box(0, 0, [0.6, 0.3, 0.6])]);
    expectAt(last(go(bottle, ready(bottle), { jumps: [0] })), START);
  });

  test('not the water, but someone put down on it can jump there', () => {
    const pond = new Mesh(new PlaneGeometry(6, 6).rotateX(-Math.PI / 2), water);
    pond.position.set(X + 4, GROUND_Y + 0.05, Z);
    const shore = yard([pond]);
    const seen = go(shore, ready(shore), { x: RUN, seconds: 2, jumps: 'always' });
    expect(Math.max(...seen.map(east))).toBeLessThanOrEqual(1);
    const wet = yard([pond]);
    const on: Vec3 = [X + 4, GROUND_Y + 0.05 + EYE_HEIGHT, Z];
    const afloat = wet.stand({ p: on, yaw: 0, pitch: 0 }).p;
    const jumped = go(wet, afloat, { jumps: [0] });
    expect(highest(jumped)).toBeGreaterThan(JUMP - 0.02);
    expectAt(last(jumped), afloat);
  });
});

describe('coming down', () => {
  /** On a table 2 m wide with its near edge at 2 m. */
  function onATable(height = 0.78): { walker: Walker; p: Vec3 } {
    const walker = yard([box(3, 0, [2, height, 4])]);
    const p = last(go(walker, ready(walker, 1.7), { x: WALK, seconds: 0.5, jumps: [0] }));
    const settled = last(go(walker, p, { seconds: 1 }));
    expect(feet(settled)).toBeCloseTo(height, 6);
    return { walker, p: settled };
  }

  test('you walk off an edge and fall, not stop at it or float down', () => {
    const { walker, p } = onATable();
    const seen = go(walker, p, { x: WALK, seconds: 1.5 });
    expect(feet(last(seen))).toBeCloseTo(0, 6);
    expect(jolt(seen)).toBeLessThan(0.1);
    const falling = seen.filter((q) => feet(q) > 0.001 && feet(q) < 0.77).length * FRAME;
    expect(falling).toBeGreaterThan(0.25);
    expect(falling).toBeLessThan(0.5);
  });

  test('stopping half off an edge slides you clear of it, and you can go any way from there', () => {
    for (let past = 0.02; past < 0.3; past += 0.04) {
      const { walker, p } = onATable();
      const off = go(walker, p, { x: -(east(p) - 2 + past), seconds: 1 });
      const down = go(walker, last(off), { seconds: 1.5 });
      expect(feet(last(down)), `${past}`).toBeCloseTo(0, 6);
      expect(east(last(down)), `${past}`).toBeLessThan(2 - BODY + 0.01);
      expect(jolt([...off, ...down]), `${past}`).toBeLessThan(0.1);
      expect(east(last(go(walker, last(down), { x: -1, seconds: 1 })))).toBeCloseTo(east(last(down)) - 1, 3);
    }
  });

  test('a slope is slid down, not crept down', () => {
    const slope = box(3, 0, [3, 2, 4], -1);
    slope.rotation.z = -1;
    slope.updateMatrix();
    const walker = yard([slope]);
    const seen = go(walker, ready(walker), { x: WALK, seconds: 0.9, jumps: [0] });
    const down = go(walker, last(seen), { seconds: 2 });
    const settling = down.filter((p, i) => i > 0 && jolt([down[i - 1] ?? p, p]) > 1e-6).length * FRAME;
    expect(settling).toBeLessThan(1);
  });

  test('a gap too narrow to drop into holds you, and lets you out again', () => {
    const inTheGap = (): { walker: Walker; p: Vec3 } => {
      const walker = yard([box(2, 0, [2, 0.78, 6]), box(4.4, 0, [2, 0.78, 6])]);
      const on = last(go(walker, ready(walker, 0.6), { x: WALK, seconds: 0.5, jumps: [0] }));
      // To the middle of the 0.4 m between them.
      const between = last(go(walker, on, { x: 3.2 - east(on), seconds: 1 }));
      const p = last(go(walker, between, { seconds: 2 }));
      expect(feet(p)).toBeGreaterThan(0.4);
      // At rest, not rocking from one to the other.
      expect(jolt(go(walker, p, { seconds: 1 }))).toBe(0);
      return { walker, p };
    };
    for (const way of [-1, 1]) {
      const { walker, p } = inTheGap();
      expect(feet(last(go(walker, p, { x: way * WALK, seconds: 0.4 })))).toBeCloseTo(0.78, 1);
    }
    const { walker, p } = inTheGap();
    expect(highest(go(walker, p, { jumps: [0] }))).toBeGreaterThan(feet(p) + 0.4);
  });
});

describe('overhead', () => {
  test('a low ceiling stops your head, and you come straight down', () => {
    const walker = yard([box(0, 0, [6, 0.2, 6], HEAD + 0.2)]);
    const seen = go(walker, ready(walker), { jumps: [0] });
    expect(highest(seen)).toBeLessThanOrEqual(0.2);
    expect(highest(seen)).toBeGreaterThan(0.1);
    expectAt(last(seen), START);
  });

  test('a sill beside your head does not, even leaning on the wall', () => {
    for (const x of [0, WALK]) {
      const walker = yard([box(2.5, 0, [1, 4, 6]), box(1.97, 0, [0.06, 0.1, 6], 1.95)]);
      const start = last(go(walker, ready(walker), { x: WALK, seconds: 1.5 }));
      const seen = go(walker, start, { x, jumps: [0] });
      expect(highest(seen), `${x}`).toBeGreaterThan(JUMP - 0.1);
      expect(jolt(seen), `${x}`).toBeLessThan(0.13);
      expect(Math.max(...seen.map(east))).toBeLessThan(2 - BODY + 0.01);
    }
  });

  test('in every doorway your head stays under its top, and you get through', () => {
    for (const { id, along, through, axis, floor, leaves } of DOORWAYS) {
      const root = new Group();
      root.updateMatrixWorld(true);
      const walker = new Walker({ root, land: new Group(), loose: [], fenceWire: wire, water });
      const middle = (along[0] + along[1]) / 2;
      const [from, to] = [through[0] - 1.5, through[1] + 1.5];
      const at = (on: number): Vec3 => (axis === 'z' ? [middle, floor + EYE_HEIGHT, on] : [on, floor + EYE_HEIGHT, middle]);
      let p = walker.walk(walker.stand({ p: at(from), yaw: 0, pitch: 0 }).p, 0, 0, false, FRAME);
      for (let i = 0; i < 90; i++) {
        walker.jump();
        p = walker.walk(p, axis === 'x' ? 0.045 : 0, axis === 'z' ? 0.045 : 0, false, FRAME);
        const on = axis === 'z' ? p[2] : p[0];
        if (on > through[0] && on < through[1]) expect(p[1], id).toBeLessThan(leaves.top - 0.05);
      }
      expect(axis === 'z' ? p[2] : p[0], id).toBeGreaterThan(to);
    }
  });
});
