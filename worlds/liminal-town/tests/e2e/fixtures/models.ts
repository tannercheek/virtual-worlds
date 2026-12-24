/** Runs in the page, served by Vite. Pictures of the model check area (step 2.3). */
import type { Shot } from '../../../src/engine/io';
import { modelCheckPairs, pairView, type CheckPair } from '../../../src/world/zones/model-check';

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

/** The camera that shows one pair, as a shot. */
export function pairShot(pair: CheckPair): Shot {
  return { id: `check-${pair.id}`, name: pair.id, area: 'model-check', ...pairView(pair) };
}

/** One pair from each group: the first car, the first piece of furniture, the first rock. */
export function sampleShots(): Shot[] {
  const pairs = modelCheckPairs();
  return (['cars', 'furniture', 'nature'] as const).flatMap((group) => {
    const pair = pairs.find((candidate) => candidate.group === group);
    return pair ? [pairShot(pair)] : [];
  });
}

const SCALE = 2;
const LABEL = 28;
const COLUMNS = 3;

/**
 * Every pair in the current settings (the default mood unless a test changed them), three
 * across, at twice the size with crisp pixels. Each label says which side is which.
 */
export function modelSheet(): string {
  const { town, canvas } = app();
  const pairs = modelCheckPairs();
  const cellWidth = canvas.width * SCALE;
  const cellHeight = canvas.height * SCALE;
  const sheet = document.createElement('canvas');
  sheet.width = cellWidth * COLUMNS;
  sheet.height = (cellHeight + LABEL) * Math.ceil(pairs.length / COLUMNS);
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '16px sans-serif';

  pairs.forEach((pair, i) => {
    town.fly.setView(pairShot(pair));
    town.renderer.post.apply(town.params);
    town.renderer.render(0.37, 53);
    const x = (i % COLUMNS) * cellWidth;
    const y = Math.floor(i / COLUMNS) * (cellHeight + LABEL);
    context.fillStyle = '#ddd';
    context.fillText(`${pair.id}: imported (left), procedural (right)`, x + 8, y + 19);
    context.drawImage(canvas, x, y + LABEL, cellWidth, cellHeight);
  });
  return sheet.toDataURL('image/png');
}

let alone: import('three').WebGLRenderer | undefined;

/**
 * One model on its own, in an empty scene, framed to fit: the share of the picture it covers.
 * `imported` uses the imported model, otherwise its procedural stand-in.
 */
export async function coverage(id: string, imported: boolean): Promise<number> {
  const THREE = await import('three');
  const { town } = app();
  const model = imported ? town.models.imported(id) : town.models.fallback(id);
  if (!model) return 0;
  const scene = new THREE.Scene();
  scene.add(model);
  const bounds = new THREE.Box3().setFromObject(model);
  const middle = bounds.getCenter(new THREE.Vector3());
  const reach = bounds.getSize(new THREE.Vector3()).length();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
  camera.position.copy(middle).add(new THREE.Vector3(0.6, 0.4, 1).normalize().multiplyScalar(reach * 1.2));
  camera.lookAt(middle);
  camera.updateMatrixWorld();

  const size = 64;
  // One renderer for every call: browsers allow only a few at once, and would drop the app's.
  alone ??= new THREE.WebGLRenderer({ antialias: false, alpha: true });
  alone.setClearColor(0x000000, 0);
  const target = new THREE.WebGLRenderTarget(size, size);
  alone.setRenderTarget(target);
  alone.render(scene, camera);
  const pixels = new Uint8Array(size * size * 4);
  alone.readRenderTargetPixels(target, 0, 0, size, size, pixels);
  target.dispose();
  let covered = 0;
  for (let i = 3; i < pixels.length; i += 4) if ((pixels[i] ?? 0) > 0) covered++;
  return covered / (size * size);
}

/**
 * A square of plain white PSX material whose corners are coloured green, drawn on its own
 * with no lights but full ambient. Returns the middle pixel's red, green and blue.
 */
export async function vertexColourPixel(vertexColors: boolean): Promise<[number, number, number]> {
  const THREE = await import('three');
  const { psxGlobals, psxMaterial } = await import('../../../src/engine/psx-material');
  const size = 32;
  const geometry = new THREE.PlaneGeometry(2, 2);
  const corners = new Float32Array(geometry.getAttribute('position').count * 3);
  for (let i = 0; i < corners.length; i += 3) corners.set([0.1, 0.8, 0.2], i);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(corners, 3));
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, psxMaterial({ vertexColors })));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.set(0, 0, 1);
  const g = psxGlobals;
  const saved = { fog: g.uFogDensity.value, ambient: g.uAmbient.value.clone(), sun: g.uSunCol.value.clone() };
  g.uFogDensity.value = 0;
  g.uAmbient.value.setRGB(1, 1, 1);
  g.uSunCol.value.setRGB(0, 0, 0);
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const target = new THREE.WebGLRenderTarget(size, size);
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  const pixels = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
  renderer.dispose();
  Object.assign(g.uFogDensity, { value: saved.fog });
  g.uAmbient.value.copy(saved.ambient);
  g.uSunCol.value.copy(saved.sun);
  const middle = ((size / 2) * size + size / 2) * 4;
  return [pixels[middle] ?? 0, pixels[middle + 1] ?? 0, pixels[middle + 2] ?? 0];
}
