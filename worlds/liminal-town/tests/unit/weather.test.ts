import { Box3, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { LOOP_SECONDS } from '../../src/engine/clock';
import {
  MAX_DRY,
  Weather,
  glassWater,
  rainFalls,
  selectNearestDry,
  snowFall,
  snowSways,
  type DryVolume,
} from '../../src/engine/weather';

const loopLengths: number[] = [];
for (let seconds = LOOP_SECONDS.min; seconds <= LOOP_SECONDS.max; seconds += LOOP_SECONDS.step) {
  loopLengths.push(seconds);
}

function volume(id: number, min: [number, number, number], max: [number, number, number]): DryVolume {
  return { id, box: new Box3(new Vector3(...min), new Vector3(...max)) };
}

describe('dry volume selection', () => {
  test('picks the boxes nearest the camera, nearest first', () => {
    const volumes = [0, 30, 10, 20].map((x, id) => volume(id, [x, 0, 0], [x + 2, 3, 2]));
    const picked = selectNearestDry(volumes, new Vector3(-5, 1, 1), 3);
    expect(picked.map((v) => v.id)).toEqual([0, 2, 3]);
  });

  test('a box the camera is inside comes first', () => {
    const big = volume(0, [-50, 0, -50], [50, 3, 50]);
    const near = volume(1, [10, 0, 0], [12, 3, 2]);
    const picked = selectNearestDry([near, big], new Vector3(11, 1, 30), 2);
    expect(picked.map((v) => v.id)).toEqual([0, 1]);
  });

  test('equally near boxes go by id, whatever order they were given in', () => {
    const left = volume(4, [-12, 0, 0], [-10, 3, 2]);
    const right = volume(2, [10, 0, 0], [12, 3, 2]);
    const camera = new Vector3(0, 1, 1);
    expect(selectNearestDry([left, right], camera, 1)[0]?.id).toBe(2);
    expect(selectNearestDry([right, left], camera, 1)[0]?.id).toBe(2);
  });

  test('the same camera always gets the same boxes', () => {
    const volumes = Array.from({ length: 20 }, (_, id) =>
      volume(id, [id * 7 - 70, 0, (id % 3) * 9], [id * 7 - 66, 4, (id % 3) * 9 + 5]),
    );
    const camera = new Vector3(3, 1.6, 4);
    const first = selectNearestDry(volumes, camera, MAX_DRY).map((v) => v.id);
    const second = selectNearestDry([...volumes].reverse(), camera, MAX_DRY).map((v) => v.id);
    expect(first).toHaveLength(MAX_DRY);
    expect(second).toEqual(first);
  });
});

describe('loop safety', () => {
  test.each(loopLengths)('a %s s loop has whole numbers of falls and sways', (seconds) => {
    for (const count of [rainFalls(seconds), snowSways(seconds)]) {
      expect(Number.isInteger(count)).toBe(true);
      expect(count).toBeGreaterThanOrEqual(1);
    }
  });

  test('rain falls at about real speed, and snow at about 1 m/s', () => {
    for (const seconds of loopLengths) {
      // The slower drops fall the 16 m box `rainFalls` times per loop.
      const rainSpeed = (rainFalls(seconds) * 16) / seconds;
      expect(rainSpeed).toBeGreaterThan(6);
      expect(rainSpeed).toBeLessThan(14);
    }
    expect(snowFall(6) / 6).toBeCloseTo(1.1);
    expect(snowFall(20)).toBe(11);
  });
});

describe('drops on the glass', () => {
  const base = { loop: 6, rain: 0, snow: 0, wind: 0, drops: 0.6 };

  test('none when it is dry, or with drops turned off', () => {
    expect(glassWater(base)).toBe(0);
    expect(glassWater({ ...base, rain: 1, drops: 0 })).toBe(0);
  });

  test('snow leaves less than rain, and the amount never passes 1', () => {
    expect(glassWater({ ...base, snow: 1 })).toBeLessThan(glassWater({ ...base, rain: 1 }));
    expect(glassWater({ ...base, rain: 1, drops: 1 })).toBe(1);
  });
});

test('every launch scatters the drops and flakes the same way', () => {
  const seeds = (weather: Weather) => [
    weather.rain.geometry.getAttribute('aSeed').array,
    weather.snow.geometry.getAttribute('aSeed').array,
  ];
  expect(seeds(new Weather())).toEqual(seeds(new Weather()));
});

test('the weather keeps out of every box it is told is dry', () => {
  const weather = new Weather();
  weather.addDryVolume([-6, -1, 7.05], [6, 4.7, 17]);
  const camera = new PerspectiveCamera();
  camera.position.set(0, 1.6, 9);
  weather.update(camera, { loop: 6, rain: 1, snow: 1, wind: 1, drops: 0.6 });
  const uniforms = weather.rain.material.uniforms;
  const [first, second] = uniforms.uDryMin?.value as Vector3[];
  expect(first?.toArray()).toEqual([-6, -1, 7.05]);
  // Unused slots hold no point at all.
  expect(second?.x).toBeGreaterThan((uniforms.uDryMax?.value as Vector3[])[1]?.x ?? 0);
  // Snow shares the same boxes.
  expect(weather.snow.material.uniforms.uDryMin?.value).toBe(uniforms.uDryMin?.value);
});
