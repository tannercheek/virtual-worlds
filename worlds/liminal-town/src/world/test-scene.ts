import {
  BoxGeometry,
  Float32BufferAttribute,
  Mesh,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  type BufferGeometry,
  type Material,
} from 'three';
import { mulberry32 } from '../engine/clock';
import { psxGlobals, psxMaterial } from '../engine/psx-material';
import { createSky } from '../engine/sky';
import type { TextureSet } from './textures';

// Longer edges have too few corners to light smoothly.
const MAX_EDGE = 1.6;

// Incandescent, TV and fluorescent light from DESIGN §4.2, as fractions of full brightness.
const WINDOW_TINTS = [
  [1, 0.784, 0.565],
  [0.561, 0.69, 1],
  [0.847, 0.941, 0.878],
] as const;

export interface TestScene {
  scene: Scene;
  camera: PerspectiveCamera;
  update: () => void;
}

/**
 * Textured boxes on asphalt in the "Overcast day" mood, whose even light shows textures
 * clearly. That mood has no lit windows, but some are lit here to test them. This stands in
 * for the town until the real world is built in step 1.7.
 */
export function createTestScene(textures: TextureSet): TestScene {
  const scene = new Scene();

  psxGlobals.uFogColor.value.set('#8d9294');
  psxGlobals.uFogDensity.value = 0.028;
  psxGlobals.uAmbient.value.set('#a4a9ab').multiplyScalar(0.95);
  psxGlobals.uSunCol.value.set('#c8cbc9').multiplyScalar(0.35);
  const sky = createSky(psxGlobals.uFogColor);
  sky.color.set('#a9adae');
  scene.add(sky.mesh);

  const asphalt = psxMaterial({ map: textures.asphalt, tile: 3, wet: true });
  const concrete = psxMaterial({ map: textures.concrete, tile: 1.5, wet: true });
  const redBrick = psxMaterial({ map: textures.redBrick, tile: 2 });
  const brownBrick = psxMaterial({ map: textures.brownBrick, tile: 2 });
  const windowPane = psxMaterial({ map: textures.windowPane, windows: true });

  // Big enough for the fog to hide its edges.
  scene.add(square(240, asphalt));
  scene.add(cube(6, -4.5, -5, redBrick));
  scene.add(cube(5, 4.5, -11, brownBrick));
  scene.add(cube(2, 1.8, -1.6, concrete));

  const rng = mulberry32(13);
  for (const floor of [0, 1]) {
    for (const x of [-6.5, -4.5, -2.5]) {
      const pane = windowQuad(windowPane, rng(), Math.floor(rng() * WINDOW_TINTS.length));
      // Just off the wall, so the two surfaces don't flicker through each other.
      pane.position.set(x, 1.6 + floor * 2.8, -2 + 0.03);
      scene.add(pane);
    }
  }

  const camera = new PerspectiveCamera(55, 16 / 9, 0.1, 700);
  camera.position.set(1.4, 1.6, 7);
  camera.lookAt(-0.6, 2.3, -4);

  return { scene, camera, update: () => sky.follow(camera) };
}

/**
 * Changes UVs to metres, so textures keep their real size. A single `size` works only because
 * every shape here has square faces. The world kit (step 1.7) handles other shapes.
 */
function uvInMetres<T extends BufferGeometry>(geometry: T, size: number): T {
  const uv = geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size, uv.getY(i) * size);
  return geometry;
}

/** A flat square on the ground, centred on the origin. */
function square(size: number, material: Material): Mesh {
  const pieces = Math.ceil(size / MAX_EDGE);
  const geometry = uvInMetres(new PlaneGeometry(size, size, pieces, pieces), size);
  return new Mesh(geometry.rotateX(-Math.PI / 2), material);
}

/** Stands on the ground. `x` and `z` are its centre. */
function cube(size: number, x: number, z: number, material: Material): Mesh {
  const pieces = Math.ceil(size / MAX_EDGE);
  const geometry = uvInMetres(new BoxGeometry(size, size, size, pieces, pieces, pieces), size);
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, size / 2, z);
  return mesh;
}

/** A window facing +z. It's lit when `random` is no more than the share of lit windows. */
function windowQuad(material: Material, random: number, tintIndex: number): Mesh {
  const tint = WINDOW_TINTS[tintIndex] ?? WINDOW_TINTS[0];
  const geometry = new PlaneGeometry(1.1, 1.5);
  const corner = [...tint, random];
  const corners = [...corner, ...corner, ...corner, ...corner];
  geometry.setAttribute('aWin', new Float32BufferAttribute(corners, 4));
  return new Mesh(geometry, material);
}
