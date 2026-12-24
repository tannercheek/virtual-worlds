import * as THREE from 'three';
import { Color, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { LOOP_SECONDS, mulberry32 } from '../../src/engine/clock';
import {
  LightRegistry,
  flicker,
  selectNearest,
  type LightOptions,
  type TownLight,
} from '../../src/engine/lights';
import { MAX_IN, MAX_OUT, psxGlobals, psxMaterial } from '../../src/engine/psx-material';
import { prototypeCode } from '../prototype';

const { min, max, step } = LOOP_SECONDS;
const LOOPS = Array.from({ length: (max - min) / step + 1 }, (_, i) => min + i * step);
const SAMPLES = Array.from({ length: 241 }, (_, i) => i / 240);

const WHITE = new Color(1, 1, 1);
const steady = (overrides: Partial<LightOptions> = {}): LightOptions => ({
  kind: 'streetlight',
  pos: [0, 0, 0],
  range: 10,
  color: () => WHITE,
  intensity: () => 1,
  ...overrides,
});

/** The slow, obvious way: every light's nearness, sorted, ties by id. */
function bruteForce(lights: readonly TownLight[], camera: Vector3, count: number): number[] {
  const scored = lights.map((light) => [light.pos.distanceTo(camera) - light.range, light.id]);
  scored.sort(([a = 0, idA = 0], [b = 0, idB = 0]) => (a === b ? idA - idB : a - b));
  return scored.slice(0, count).map(([, id]) => id ?? -1);
}

/** 300 lights scattered over a town-sized area, the same every run. */
function scatteredTown(): { registry: LightRegistry; rng: () => number } {
  const rng = mulberry32(64);
  const registry = new LightRegistry();
  for (let i = 0; i < 300; i++) {
    registry.add(
      steady({
        pos: [(rng() - 0.5) * 400, rng() * 8, (rng() - 0.5) * 400],
        range: 4 + rng() * 14,
        interior: rng() < 0.2,
      }),
    );
  }
  return { registry, rng };
}

describe('choosing the nearest lights', () => {
  test('picks the closest 16 by (distance − range), for many camera positions', () => {
    const { registry, rng } = scatteredTown();
    const outdoor = registry.lights.filter((light) => !light.interior);
    for (let i = 0; i < 200; i++) {
      const camera = new Vector3((rng() - 0.5) * 400, rng() * 20, (rng() - 0.5) * 400);
      const ids = selectNearest(outdoor, camera, MAX_OUT).map((light) => light.id);
      expect(ids).toEqual(bruteForce(outdoor, camera, MAX_OUT));
    }
  });

  test('a big light far away can beat a small one nearby', () => {
    const registry = new LightRegistry();
    const small = registry.add(steady({ pos: [5, 0, 0], range: 1 }));
    const big = registry.add(steady({ pos: [12, 0, 0], range: 10 }));
    // Sphere edges: the small one is 4 m off, the big one only 2 m.
    expect(selectNearest(registry.lights, new Vector3(), 2)).toEqual([big, small]);
  });

  test('equally near lights go by id, wherever the cut falls', () => {
    const registry = new LightRegistry();
    // Whole-number points exactly 5 m from the camera, so the distances are truly equal.
    const around: [number, number, number][] = [];
    for (const [a, b] of [[3, 4], [4, 3], [5, 0], [0, 5]] as const) {
      for (const sa of [1, -1]) for (const sb of [1, -1]) around.push([a * sa, 0, b * sb]);
    }
    around.push([0, 5, 0], [0, -5, 0], [0, 3, 4], [0, 4, -3]);
    expect(around.length).toBeGreaterThan(MAX_OUT);
    for (const pos of around.reverse()) registry.add(steady({ pos }));
    const ids = selectNearest(registry.lights, new Vector3(), MAX_OUT).map((light) => light.id);
    expect(ids).toEqual(Array.from({ length: MAX_OUT }, (_, i) => i));
  });

  test('the choice is stable: the same camera always gets the same lights', () => {
    const { registry, rng } = scatteredTown();
    const camera = new Vector3(12, 1.6, -30);
    const first = selectNearest(registry.lights, camera, MAX_OUT);
    for (let i = 0; i < 50; i++) {
      selectNearest(registry.lights, new Vector3(rng() * 100, 2, rng() * 100), MAX_OUT);
      expect(selectNearest(registry.lights, camera, MAX_OUT)).toEqual(first);
    }
  });

  test('with fewer lights than slots, all of them are chosen', () => {
    const registry = new LightRegistry();
    registry.add(steady());
    expect(selectNearest(registry.lights, new Vector3(), MAX_OUT)).toHaveLength(1);
  });
});

describe('handing lights to the shaders', () => {
  test('outdoor and interior lights fill their own slots, and empty slots are black', () => {
    const registry = new LightRegistry();
    const lamp = registry.add(
      steady({ pos: [1, 5, 2], range: 17, color: () => new Color(1, 0.5, 0.25) }),
    );
    const tube = registry.add(
      steady({ kind: 'tube', pos: [3, 2.5, 4], range: 8, interior: true, intensity: () => 0.5 }),
    );
    registry.update(0, new Vector3());

    expect(psxGlobals.uLPos.value[0]?.toArray()).toEqual(lamp.pos.toArray());
    expect(psxGlobals.uLCol.value[0]?.toArray()).toEqual([1, 0.5, 0.25]);
    expect(psxGlobals.uLRange.value[0]).toBe(17);
    expect(psxGlobals.uIPos.value[0]?.toArray()).toEqual(tube.pos.toArray());
    expect(psxGlobals.uICol.value[0]?.toArray()).toEqual([0.5, 0.5, 0.5]);
    expect(psxGlobals.uIRange.value[0]).toBe(8);

    const black = [0, 0, 0];
    for (let i = 1; i < MAX_OUT; i++) expect(psxGlobals.uLCol.value[i]?.toArray()).toEqual(black);
    for (let i = 1; i < MAX_IN; i++) expect(psxGlobals.uICol.value[i]?.toArray()).toEqual(black);
    expect(psxGlobals.uLRange.value.slice(1).every((range) => range > 0)).toBe(true);
  });

  test('only the nearest 16 and 4 are uploaded, nearest first', () => {
    const { registry } = scatteredTown();
    const camera = new Vector3(-20, 1.6, 15);
    registry.update(0, camera);
    const uploaded = (positions: Vector3[]) => positions.map((p) => p.toArray());
    const expected = (interior: boolean, count: number) =>
      selectNearest(
        registry.lights.filter((light) => !!light.interior === interior),
        camera,
        count,
      ).map((light) => light.pos.toArray());
    expect(uploaded(psxGlobals.uLPos.value)).toEqual(expected(false, MAX_OUT));
    expect(uploaded(psxGlobals.uIPos.value)).toEqual(expected(true, MAX_IN));
  });

  test('the slots shaders read are the very same objects the registry writes', () => {
    // A copy would compile fine and silently never change.
    const material = psxMaterial();
    expect(material.uniforms.uLCol).toBe(psxGlobals.uLCol);
    expect(material.uniforms.uIPos).toBe(psxGlobals.uIPos);
  });
});

describe('glowing surfaces', () => {
  const half = (t01: number) => (t01 < 0.5 ? 1 : 0.25);

  test('a linked surface glows with its light × strength × scale, even out of range', () => {
    const registry = new LightRegistry();
    const far = registry.add(
      steady({ pos: [900, 0, 0], color: () => new Color(1, 0.6, 0.2), intensity: half }),
    );
    // Sixteen nearer lights push the far one out of the shaders' slots.
    for (let i = 0; i < MAX_OUT; i++) registry.add(steady({ pos: [i, 0, 0] }));
    const lampHead = psxMaterial();
    registry.link(lampHead, far, { scale: 0.75 });

    registry.update(0.75, new Vector3());
    expect(psxGlobals.uLPos.value.some((p) => p.x === 900)).toBe(false);
    const glow = lampHead.uniforms.uEmissive?.value as Color;
    [0.1875, 0.1125, 0.0375].forEach((value, i) => expect(glow.toArray()[i]).toBeCloseTo(value, 12));
  });

  test('a surface can glow in its own colour while following its light', () => {
    const registry = new LightRegistry();
    const signal = registry.add(steady({ kind: 'signal', intensity: half }));
    const lens = psxMaterial();
    registry.link(lens, signal, { color: new Color(1, 0.72, 0.2), scale: 2 });
    registry.update(0.25, new Vector3());
    expect((lens.uniforms.uEmissive?.value as Color).toArray()).toEqual([2, 1.44, 0.4]);
  });

  test('a free glow runs its own function', () => {
    const registry = new LightRegistry();
    const redLens = psxMaterial();
    registry.glow(redLens, (t01, out) => out.setRGB(1 - half(t01), 0, 0));
    registry.update(0.75, new Vector3());
    expect((redLens.uniforms.uEmissive?.value as Color).r).toBe(0.75);
  });

  test('only PSX materials can glow', () => {
    const registry = new LightRegistry();
    const plain = new THREE.ShaderMaterial();
    expect(() => registry.glow(plain, () => {})).toThrow(/PSX/);
  });
});

/** The prototype's lamps and light registry, run with stand-ins for its building code. */
function prototypeLights(P: Record<string, number>) {
  const code = `
    ${prototypeCode('/* ---------------- deterministic helpers', '/* ---------------- textures')}
    const LIGHTS = [], ILIGHTS = [];
    const light = (list, x, y, z, range, colorFn, f) => list.push({ range, colorFn, f });
    const box = () => {}, B = () => {}, M = () => ({}), MAT = {}, DYN = { lampHeads: [] };
    const col = (k) => new THREE.Color(P[k]);
    const FL = [[0, 0], [0, 0]], CY = 3;
    ${prototypeCode('// street lamps (cobra heads)', '// power poles')}
    ${prototypeCode('// light registry', '/* ---------------- sky')}
    return { LIGHTS, neonF, blinkY, intFlick, bulbF };`;
  type Flicker = (t01: number) => number;
  return new Function('THREE', 'P', code)(THREE, P) as {
    LIGHTS: { f: Flicker }[];
    neonF: Flicker;
    blinkY: Flicker;
    intFlick: Flicker;
    bulbF: Flicker;
  };
}

describe('flicker', () => {
  test.each(LOOPS)("matches the prototype's lights in a %s s loop", (loop) => {
    const P = { loop, lamp: 1.3, lampFlicker: 0.8, interior: 0.9, interiorFlicker: 0.7, signs: 1.1 };
    const prototype = prototypeLights(P);
    const flickeringLamp = prototype.LIGHTS[4]?.f;
    if (!flickeringLamp) throw new Error('The prototype has no fifth lamp.');
    // The same sums, multiplied in a different order, so the last digit can differ.
    const same = (ours: number, theirs: number) => expect(ours).toBeCloseTo(theirs, 12);
    for (const t of SAMPLES) {
      same(2.1 * P.lamp * flicker.lampDropout(t, loop, P.lampFlicker), flickeringLamp(t));
      same(P.signs * flicker.neon(t, loop), prototype.neonF(t));
      expect(flicker.blink(t, loop)).toBe(prototype.blinkY(t));
      same(P.interior * flicker.tube(t, loop, P.interiorFlicker), prototype.intFlick(t));
      same(P.lamp * 0.75 * flicker.bulb(t, loop, P.lampFlicker), prototype.bulbF(t));
    }
  });

  const AT_FULL: [string, (t01: number, loop: number) => number][] = [
    ['lamp drop-out', (t, loop) => flicker.lampDropout(t, loop, 1)],
    ['neon', (t, loop) => flicker.neon(t, loop)],
    ['fluorescent tube', (t, loop) => flicker.tube(t, loop, 1)],
    ['blinking signal', (t, loop) => flicker.blink(t, loop)],
    ['bulb', (t, loop) => flicker.bulb(t, loop, 1)],
  ];

  test.each(AT_FULL)('%s at full flicker ends every loop exactly where it began', (_, f) => {
    for (const loop of LOOPS) expect(f(1, loop)).toBe(f(0, loop));
  });

  test.each(AT_FULL)('%s actually changes over a loop, and stays from 0 to 1', (_, f) => {
    for (const loop of LOOPS) {
      const values = SAMPLES.map((t) => f(t, loop));
      expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...values)).toBeLessThanOrEqual(1);
    }
    // Over every loop length together, each one must move.
    const all = LOOPS.flatMap((loop) => SAMPLES.map((t) => f(t, loop)));
    expect(Math.max(...all) - Math.min(...all)).toBeGreaterThan(0.2);
  });

  test('a flicker of 0 holds the light steady', () => {
    for (const t of SAMPLES) {
      expect(flicker.lampDropout(t, 6, 0)).toBe(1);
      expect(flicker.tube(t, 6, 0)).toBe(1);
      expect(flicker.bulb(t, 6, 0)).toBe(1);
    }
  });
});
