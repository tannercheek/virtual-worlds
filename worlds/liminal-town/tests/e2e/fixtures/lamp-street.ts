/** Runs in the page, served by Vite. Three streetlights on their own, to measure their pools. */
import * as THREE from 'three';
import { LightRegistry } from '../../../src/engine/lights';
import { psxGlobals, psxMaterial } from '../../../src/engine/psx-material';
import { boxBetween, ground } from '../../../src/world/kit';

const WIDTH = 480;
const HEIGHT = 270;
/** The prototype's spacing between lamps on the same side of the street. */
const SPACING = 28;
const LIGHT = { y: 5.4, z: 3 } as const;
const PAVEMENT_TOP = 0.15;

/**
 * Lamps at x = −28, 0 and 28 over a concrete pavement, in the Sodium night colours without
 * fog, drawn straight to pixels. Returns the brightness (mean of red, green and blue, out of
 * 255) under the middle lamp and midway between it and the next one.
 */
export function measurePools(): { under: number; midway: number } {
  const scene = new THREE.Scene();
  const concrete = psxMaterial({ color: '#76746e' });
  scene.add(ground(-80, 80, -20, 20, 0, psxMaterial({ color: '#424244' })));
  scene.add(boxBetween(-80, 80, 0, PAVEMENT_TOP, 2.6, 7.6, concrete, { seg: 1.5, max: 200 }));

  const lights = new LightRegistry();
  const sodium = new THREE.Color('#ff9a3c');
  for (const x of [-SPACING, 0, SPACING]) {
    lights.add({ kind: 'streetlight', pos: [x, LIGHT.y, LIGHT.z], range: 17, color: () => sodium, intensity: () => 2.1 });
  }

  // Looking down the line between the two points from halfway, so both are equally far.
  const half = SPACING / 2;
  const camera = new THREE.PerspectiveCamera(70, WIDTH / HEIGHT, 0.1, 700);
  camera.position.set(half / 2, 9, LIGHT.z + 12);
  camera.lookAt(half / 2, 0, LIGHT.z);
  camera.updateMatrixWorld();

  const g = psxGlobals;
  g.uRes.value.set(WIDTH, HEIGHT);
  g.uSnap.value = 0;
  g.uFogDensity.value = 0;
  g.uAmbient.value.set('#2a2c36').multiplyScalar(0.55);
  g.uSunCol.value.set('#6f7f9f').multiplyScalar(0.25);
  lights.update(0, camera.position);

  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const target = new THREE.WebGLRenderTarget(WIDTH, HEIGHT);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = new Uint8Array(WIDTH * HEIGHT * 4);
  renderer.readRenderTargetPixels(target, 0, 0, WIDTH, HEIGHT, pixels);
  renderer.dispose();

  const at = (x: number) => {
    const onScreen = new THREE.Vector3(x, PAVEMENT_TOP, LIGHT.z + 0.5).project(camera);
    // The pixels start at the bottom row, like the screen's y.
    const cx = Math.round(((onScreen.x + 1) / 2) * WIDTH);
    const cy = Math.round(((onScreen.y + 1) / 2) * HEIGHT);
    let total = 0;
    for (let y = cy - 2; y <= cy + 2; y++) {
      for (let px = cx - 2; px <= cx + 2; px++) {
        const i = (y * WIDTH + px) * 4;
        total += ((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0)) / 3;
      }
    }
    return total / 25;
  };
  return { under: at(0), midway: at(half) };
}
