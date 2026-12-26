import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Float32BufferAttribute,
  LineSegments,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';
import { cycles, mulberry32 } from './clock';
import { MAX_IN, MAX_OUT, psxGlobals } from './psx-material';
import type { GlassMaterial } from './special-materials';
import common from './shaders/common.glsl?raw';
import rainFragment from './shaders/rain.frag.glsl?raw';
import rainVertex from './shaders/rain.vert.glsl?raw';
import snowFragment from './shaders/snow.frag.glsl?raw';
import snowVertex from './shaders/snow.vert.glsl?raw';
import shared from './shaders/weather.glsl?raw';

/**
 * Rain, snow, and the drops on window glass (SPEC §6.5). Every drop and flake is placed by
 * the shaders from `t01` and its seed alone, falling a whole number of times per loop, so
 * the weather at the end of a loop is exactly the weather at its start.
 */

/** How many sheltered boxes the shaders check. Changing it recompiles the weather. */
export const MAX_DRY = 8;
export const MAX_RAIN = 9000;
export const MAX_SNOW = 7000;

/** The weather around the camera, in metres: across, up, along. As in the prototype. */
const RAIN_BOX = new Vector3(40, 16, 40);
const SNOW_BOX = new Vector3(34, 12, 34);

/** The weather settings, as the control panel names them. */
export interface WeatherSettings {
  loop: number;
  rain: number;
  snow: number;
  wind: number;
  drops: number;
}

/** Whole falls per loop for the slower drops, at about 9.5 m/s through the 16 m box. */
export function rainFalls(loopSeconds: number): number {
  return cycles(loopSeconds, 9.5 / RAIN_BOX.y);
}

/** How far a flake that falls once per loop falls: about 1.1 m/s, but never more than 11 m. */
export function snowFall(loopSeconds: number): number {
  return Math.min(11, 1.1 * loopSeconds);
}

/** Whole side-to-side sways per loop for snow, about one every three seconds. */
export function snowSways(loopSeconds: number): number {
  return cycles(loopSeconds, 0.3);
}

/** How much water sits on window glass, from 0 to 1. Snow leaves less than rain. */
export function glassWater({ rain, snow, drops }: WeatherSettings): number {
  return Math.min(1, Math.max(rain, snow * 0.3) * drops * 1.4);
}

/** A box where rain and snow never fall: an interior. */
export interface DryVolume {
  /** Order of registration. Breaks ties when two boxes are equally near. */
  readonly id: number;
  readonly box: Box3;
}

/**
 * The `count` sheltered boxes nearest the camera, nearest first. A box the camera is in is
 * 0 away. Equally near boxes go by id, so the choice never depends on the order of a sort.
 */
export function selectNearestDry(
  volumes: readonly DryVolume[],
  camera: Vector3,
  count: number,
): DryVolume[] {
  return volumes
    .map((volume) => ({ volume, key: volume.box.distanceToPoint(camera) }))
    .sort((a, b) => a.key - b.key || a.volume.id - b.volume.id)
    .slice(0, count)
    .map(({ volume }) => volume);
}

type Point = readonly [x: number, y: number, z: number];

// Inside out, so no point is ever in it.
const NOWHERE_MIN = new Vector3(1e9, 1e9, 1e9);
const NOWHERE_MAX = new Vector3(-1e9, -1e9, -1e9);

export class Weather {
  readonly rain: LineSegments<BufferGeometry, ShaderMaterial>;
  readonly snow: Points<BufferGeometry, ShaderMaterial>;
  private readonly volumes: DryVolume[] = [];
  private readonly glasses: GlassMaterial[] = [];
  // Rain and snow share these, so one upload shelters both.
  private readonly dryMin = Array.from({ length: MAX_DRY }, () => NOWHERE_MIN.clone());
  private readonly dryMax = Array.from({ length: MAX_DRY }, () => NOWHERE_MAX.clone());

  constructor() {
    const dry = { uDryMin: { value: this.dryMin }, uDryMax: { value: this.dryMax } };
    this.rain = rainStreaks(dry);
    this.snow = snowFlakes(dry);
  }

  /** Keeps rain and snow out of this box, from its low corner to its high one. */
  addDryVolume(min: Point, max: Point): DryVolume {
    const volume = {
      id: this.volumes.length,
      box: new Box3(new Vector3(...min), new Vector3(...max)),
    };
    this.volumes.push(volume);
    return volume;
  }

  /** Window glass that gathers drops when it rains or snows. */
  addGlass(material: GlassMaterial): void {
    this.glasses.push(material);
  }

  /**
   * Call every frame, before drawing. The shaders take `t01` from the shared values. `eye` is
   * the still view's place: a camera move must not drag the box of rain along (step 7.2).
   */
  update(eye: Vector3, settings: WeatherSettings): void {
    const { loop, rain, snow, wind } = settings;
    const { x, z } = eye;

    const nearest = selectNearestDry(this.volumes, eye, MAX_DRY);
    for (let i = 0; i < MAX_DRY; i++) {
      const box = nearest[i]?.box;
      this.dryMin[i]?.copy(box ? box.min : NOWHERE_MIN);
      this.dryMax[i]?.copy(box ? box.max : NOWHERE_MAX);
    }

    const rainUniforms = this.rain.material.uniforms;
    setValue(rainUniforms.uCenter, new Vector3(x, 0, z));
    setValue(rainUniforms.uN, rainFalls(loop));
    setValue(rainUniforms.uWindX, wind * 0.6);
    this.rain.visible = rain > 0.001;
    this.rain.geometry.setDrawRange(0, Math.round(rain * MAX_RAIN) * 2);

    const snowUniforms = this.snow.material.uniforms;
    setValue(snowUniforms.uCenter, new Vector3(x, 0, z));
    setValue(snowUniforms.uDist, snowFall(loop));
    setValue(snowUniforms.uK, snowSways(loop));
    setValue(snowUniforms.uWindX, wind);
    this.snow.visible = snow > 0.001;
    this.snow.geometry.setDrawRange(0, Math.round(snow * MAX_SNOW));

    const water = glassWater(settings);
    for (const glass of this.glasses) glass.uniforms.uAmt.value = water;
  }
}

function setValue<T>(uniform: { value: unknown } | undefined, value: T): void {
  if (!uniform) throw new Error('A weather shader is missing one of its settings.');
  if (value instanceof Vector3) (uniform.value as Vector3).copy(value);
  else uniform.value = value;
}

interface DryUniforms {
  uDryMin: { value: Vector3[] };
  uDryMax: { value: Vector3[] };
}

function weatherMaterial(
  dry: DryUniforms,
  box: Vector3,
  uniforms: Record<string, { value: unknown }>,
  vertexShader: string,
  fragmentShader: string,
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: {
      ...psxGlobals,
      ...dry,
      uCenter: { value: new Vector3() },
      uBox: { value: box.clone() },
      uWindX: { value: 0 },
      ...uniforms,
    },
    defines: { MAX_OUT, MAX_IN, MAX_DRY },
    vertexShader: common + shared + vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
  });
}

/** Particles go where the shader puts them, so three.js mustn't cull or sort them. */
function asParticles<T extends LineSegments | Points>(object: T): T {
  object.frustumCulled = false;
  // After everything solid and after glass, as in the prototype.
  object.renderOrder = 3;
  return object;
}

/** Each drop is a two-point line. Both points carry the drop's seeds; `aEnd` tells them apart. */
function rainStreaks(dry: DryUniforms): LineSegments<BufferGeometry, ShaderMaterial> {
  // The prototype's seed and draw order, so the drops fall in the same places.
  const random = mulberry32(55);
  const seeds = new Float32Array(MAX_RAIN * 2 * 4);
  const ends = new Float32Array(MAX_RAIN * 2);
  for (let drop = 0; drop < MAX_RAIN; drop++) {
    const seed = [random(), random(), random(), random() < 0.5 ? 0 : 1];
    for (let end = 0; end < 2; end++) {
      seeds.set(seed, (drop * 2 + end) * 4);
      ends[drop * 2 + end] = end;
    }
  }
  const geometry = new BufferGeometry();
  // Unused: the shader places every point. three.js still needs it to count them.
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(MAX_RAIN * 2 * 3), 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  geometry.setAttribute('aEnd', new BufferAttribute(ends, 1));
  const material = weatherMaterial(
    dry,
    RAIN_BOX,
    { uN: { value: 1 }, uLen: { value: 0.55 }, uAlpha: { value: 0.7 } },
    rainVertex,
    rainFragment,
  );
  return asParticles(new LineSegments(geometry, material));
}

function snowFlakes(dry: DryUniforms): Points<BufferGeometry, ShaderMaterial> {
  const random = mulberry32(66);
  const seeds = new Float32Array(MAX_SNOW * 4);
  for (let flake = 0; flake < MAX_SNOW; flake++) {
    seeds.set([random(), random(), random(), random()], flake * 4);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(MAX_SNOW * 3), 3));
  geometry.setAttribute('aSeed', new BufferAttribute(seeds, 4));
  const material = weatherMaterial(
    dry,
    SNOW_BOX,
    { uDist: { value: 6 }, uK: { value: 2 } },
    snowVertex,
    snowFragment,
  );
  return asParticles(new Points(geometry, material));
}
