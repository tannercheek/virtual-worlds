/** Runs in the page, served by Vite. */
import * as THREE from 'three';
import { psxGlobals, psxMaterial } from '../../../src/engine/psx-material';
import { loadTextures } from '../../../src/world/textures';
import type { PixelBuffer } from '../../../src/world/textures/pixel-buffer';
import {
  PIXEL_TEXTURES,
  SIGN_TEXTURES,
  drawPixels,
  drawSign,
  type SignTextureName,
} from '../../../src/world/textures/recipes';
import { createPlainRenderer, runPrototype } from './psx';

/** Every sign's pixels, by our name for it. */
export function signPixels(): Record<string, number[]> {
  return Object.fromEntries(SIGN_TEXTURES.map((name) => [name, [...drawSign(name).data]]));
}

/** The prototype's version of the same signs. `names` maps its names to ours. */
export function prototypeSignPixels(
  code: string,
  names: Readonly<Record<string, SignTextureName>>,
): Record<string, number[]> {
  const { TX } = runPrototype(code);
  return Object.fromEntries(
    Object.entries(names).map(([theirs, ours]) => [ours, [...(TX[theirs]?.image.data ?? [])]]),
  );
}

/** Loads a good replacement, a broken one and one that matches no texture. */
export async function tryOverrides() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const context = canvas.getContext('2d');
  if (!context) throw new Error("Couldn't make a test picture.");
  context.fillStyle = '#c81e0a';
  context.fillRect(0, 0, 16, 8);
  context.fillStyle = '#0a1ec8';
  context.fillRect(0, 8, 16, 8);

  const textures = await loadTextures({
    '/assets/textures/redBrick.png': canvas.toDataURL('image/png'),
    '/assets/textures/concrete.png': 'data:image/png;base64,AAAA',
    '/assets/textures/bricks.png': canvas.toDataURL('image/png'),
  });

  // Fills the view with the replacement, lit by nothing and with no fog.
  psxGlobals.uFogDensity.value = 0;
  psxGlobals.uAffine.value = 0;
  const material = psxMaterial({ map: textures.redBrick, unlit: true });
  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const pixels = createPlainRenderer()(scene, camera);

  const names = Object.keys(textures);
  return {
    count: names.length,
    replaced: Object.entries(textures)
      .filter(([, texture]) => !(texture instanceof THREE.DataTexture))
      .map(([name]) => name),
    allPixelated: Object.values(textures).every(
      (texture) =>
        texture.magFilter === THREE.NearestFilter &&
        texture.minFilter === THREE.NearestFilter &&
        !texture.generateMipmaps,
    ),
    hasUnknown: names.includes('bricks'),
    // The picture's first row is the bottom.
    bottom: [...pixels.slice(0, 3)],
    top: [...pixels.slice(-4, -1)],
  };
}

const CELL = 170;
const COLUMNS = 7;

/** Draws every texture on one labelled sheet. See-through parts show a purple background. */
export function textureSheet(): string {
  const all: [string, PixelBuffer][] = [
    ...PIXEL_TEXTURES.map((name): [string, PixelBuffer] => [name, drawPixels(name)]),
    ...SIGN_TEXTURES.map((name): [string, PixelBuffer] => [name, drawSign(name)]),
  ];
  const sheet = document.createElement('canvas');
  sheet.width = COLUMNS * CELL;
  sheet.height = Math.ceil(all.length / COLUMNS) * (CELL + 20);
  const context = sheet.getContext('2d');
  if (!context) throw new Error("Couldn't make the sheet.");
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#0b0c0d';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '14px sans-serif';

  all.forEach(([name, { width, height, data }], i) => {
    const x = (i % COLUMNS) * CELL + 5;
    const y = Math.floor(i / COLUMNS) * (CELL + 20) + 18;
    const picture = document.createElement('canvas');
    picture.width = width;
    picture.height = height;
    const flipped = new ImageData(width, height);
    for (let row = 0; row < height; row++) {
      const source = (height - 1 - row) * width * 4;
      flipped.data.set(data.subarray(source, source + width * 4), row * width * 4);
    }
    picture.getContext('2d')?.putImageData(flipped, 0, 0);

    const size = CELL - 10;
    const drawnHeight = (size * height) / width;
    context.fillStyle = '#d8d3c8';
    context.fillText(name, x, y - 4);
    context.fillStyle = '#4b4058';
    context.fillRect(x, y, size, drawnHeight);
    context.drawImage(picture, x, y, size, drawnHeight);
  });
  return sheet.toDataURL('image/png');
}
