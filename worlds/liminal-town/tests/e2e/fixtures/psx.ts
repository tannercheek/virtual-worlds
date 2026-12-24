/** Runs in the page, served by Vite. Draws with our PSX material and the prototype's. */
import * as THREE from 'three';
import { mulberry32 } from '../../../src/engine/clock';
import {
  psxGlobals,
  psxMaterial,
  type PsxMaterialOptions,
} from '../../../src/engine/psx-material';
import { TownRenderer } from '../../../src/engine/renderer';
import { compare, readPixels, type Difference } from './pixels';

interface Prototype {
  G: Record<string, { value: unknown }>;
  M: (options: PsxMaterialOptions) => THREE.ShaderMaterial;
  TX: Record<string, THREE.DataTexture>;
}

/** `code` is the prototype's texture code, followed by its material code. */
export function runPrototype(code: string): Prototype {
  return new Function('THREE', `${code}\nreturn { G, M, TX };`)(THREE) as Prototype;
}

const WIDTH = 480;
const HEIGHT = 270;

/** Draws straight to pixels, without the post pass, which could hide small differences. */
export function createPlainRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  });
  return (scene: THREE.Scene, camera: THREE.Camera): Uint8Array => {
    const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
    return pixels;
  };
}

/** Gives both versions the same weather and lights, with every effect turned on. */
function applySettings(globals: Prototype['G'], t01: number): void {
  const value = <T>(name: string) => globals[name]?.value as T;
  const set = (name: string, number: number) => {
    const uniform = globals[name];
    if (!uniform) throw new Error(`There is no shared value called ${name}.`);
    uniform.value = number;
  };
  set('uT', t01);
  set('uSnap', 1);
  set('uAffine', 0.6);
  set('uFogDensity', 0.045);
  set('uWind', 1.6);
  set('uWet', 0.85);
  set('uSnowCover', 0.75);
  set('uLitFrac', 0.5);
  value<THREE.Vector2>('uRes').set(WIDTH, HEIGHT);
  value<THREE.Color>('uFogColor').set('#2d2620');
  value<THREE.Color>('uAmbient').set('#2a2c36');
  value<THREE.Color>('uSunCol').set('#6f7f9f').multiplyScalar(0.25);

  // Every slot starts black, so lights left over from the app's own town can't leak in.
  for (const slots of ['uL', 'uI']) {
    for (const color of value<THREE.Color[]>(`${slots}Col`)) color.setRGB(0, 0, 0);
  }
  const light = (slots: string, i: number, at: number[], color: string, range: number) => {
    value<THREE.Vector3[]>(`${slots}Pos`)[i]?.fromArray(at);
    value<THREE.Color[]>(`${slots}Col`)[i]?.set(color).multiplyScalar(2.1);
    value<number[]>(`${slots}Range`)[i] = range;
  };
  light('uL', 0, [-3, 5.4, 2], '#ff9a3c', 17);
  light('uL', 1, [4, 3, -2], '#b9f0c8', 10);
  light('uL', 15, [0, 2, 5], '#ff4a64', 6);
  light('uI', 0, [1, 3, 2], '#d8f0e0', 8);
  light('uI', 1, [-2, 2.5, -1], '#ffc890', 7);
}

/** A floor and a turned box. Every corner has window data, so any material can be used. */
function createShapes(): { scene: THREE.Scene; setMaterial: (material: THREE.Material) => void } {
  const rng = mulberry32(21);
  const floor = new THREE.PlaneGeometry(16, 16, 12, 12).rotateX(-Math.PI / 2);
  const box = new THREE.BoxGeometry(3, 3, 3, 3, 3, 3).translate(0, 1.5, 0);
  const scene = new THREE.Scene();
  const meshes = [floor, box].map((geometry) => {
    const count = geometry.getAttribute('position').count;
    const windows = Float32Array.from({ length: count * 4 }, rng);
    geometry.setAttribute('aWin', new THREE.BufferAttribute(windows, 4));
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry);
    scene.add(mesh);
    return mesh;
  });
  if (meshes[1]) meshes[1].rotation.y = 0.5;
  return {
    scene,
    setMaterial: (material) => {
      for (const mesh of meshes) mesh.material = material;
    },
  };
}

interface Case {
  name: string;
  /** The prototype's name for the texture. */
  map?: string;
  options: PsxMaterialOptions;
  t01?: number;
}

const CASES: Case[] = [
  { name: 'plain', map: 'brick', options: {} },
  { name: 'no texture', options: { color: '#7a3438' } },
  { name: 'tinted and tiled', map: 'brick', options: { color: '#d8d8d8', tile: [0.4, 0.7] } },
  { name: 'wet', map: 'brick', options: { wet: true } },
  { name: 'interior', map: 'brick', options: { interior: true } },
  { name: 'emissive', map: 'brick', options: { emissive: '#ff4a64' } },
  { name: 'unlit', map: 'brick', options: { unlit: true } },
  {
    name: 'two-sided cut-out',
    map: 'fence',
    options: { alphaTest: 0.5, tile: 0.5, twoSided: true, side: THREE.DoubleSide },
  },
  { name: 'windows', map: 'window', options: { windows: true } },
  { name: 'sway at the start', map: 'brick', options: { sway: 1 } },
  { name: 'sway partway', map: 'brick', options: { sway: 1 }, t01: 0.3 },
];

export interface CaseResult extends Difference {
  name: string;
  /** How many colours our picture has. A blank picture has one. */
  colors: number;
  /** How many pixels the options change, compared with the plain material. */
  changed: number;
}

export function compareWithPrototype(code: string): CaseResult[] {
  const { G, M, TX } = runPrototype(code);
  const draw = createPlainRenderer();
  const { scene, setMaterial } = createShapes();
  const camera = new THREE.PerspectiveCamera(55, WIDTH / HEIGHT, 0.1, 700);
  camera.position.set(4, 3, 6);
  camera.lookAt(0, 1, 0);

  let plain: Uint8Array | undefined;
  return CASES.map(({ name, map, options, t01 = 0 }) => {
    const all = { ...options, ...(map ? { map: TX[map] } : {}) };
    applySettings(G, t01);
    applySettings(psxGlobals, t01);
    setMaterial(M(all));
    const theirs = draw(scene, camera);
    setMaterial(psxMaterial(all));
    const ours = draw(scene, camera);
    plain ??= ours;
    return {
      name,
      ...compare(ours, theirs),
      colors: new Set(new Uint32Array(ours.buffer)).size,
      changed: compare(ours, plain).pixels,
    };
  });
}

/** Swaying leaves in the strongest wind, drawn through the app's real renderer. */
export function createSwayingLeaves(): (t01: number) => Uint8Array {
  const canvas = document.createElement('canvas');
  const leaves = new THREE.PlaneGeometry(4, 6, 8, 12).translate(0, 3, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(leaves, psxMaterial({ sway: 1, color: '#2c3824', unlit: true })));
  const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 700);
  camera.position.set(0, 3, 8);

  const renderer = new TownRenderer({
    canvas,
    view: document.createElement('div'),
    scene,
    camera,
    update: () => {
      psxGlobals.uWind.value = 1.6;
      psxGlobals.uFogDensity.value = 0.012;
      psxGlobals.uFogColor.value.set('#8d9294');
    },
  });
  return (t01) => {
    renderer.render(t01, 0);
    return readPixels(canvas);
  };
}
