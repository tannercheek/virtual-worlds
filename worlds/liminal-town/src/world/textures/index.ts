import {
  DataTexture,
  NearestFilter,
  RepeatWrapping,
  TextureLoader,
  type Texture,
} from 'three';
import type { PixelBuffer } from './pixel-buffer';
import { PIXEL_TEXTURES, SIGN_TEXTURES, drawPixels, drawSign, type TextureName } from './recipes';

export type TextureSet = Record<TextureName, Texture>;

/** The PNGs in `assets/textures/`: each file's path, and the address to load it from. */
const OVERRIDE_FILES = import.meta.glob<string>('/assets/textures/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
});

/**
 * Draws every texture, then replaces any that has a PNG with the same name. Wait for this
 * before drawing the first frame, or a slow file could change the picture partway through.
 */
export async function loadTextures(
  overrideFiles: Readonly<Record<string, string>> = OVERRIDE_FILES,
): Promise<TextureSet> {
  const textures = drawTextures();
  const overrides = Object.entries(overrideFiles).map(async ([file, url]) => {
    const name = file.slice(file.lastIndexOf('/') + 1).replace(/\.png$/, '');
    if (!isTextureName(name, textures)) {
      console.warn(`Ignored ${file}, because no texture is called "${name}".`);
      return;
    }
    try {
      textures[name] = pixelated(await new TextureLoader().loadAsync(url));
    } catch {
      console.warn(`Couldn't open ${file}, so the built-in "${name}" texture is used instead.`);
    }
  });
  await Promise.all(overrides);
  return textures;
}

function isTextureName(name: string, textures: TextureSet): name is TextureName {
  return Object.hasOwn(textures, name);
}

function drawTextures(): TextureSet {
  return Object.fromEntries([
    ...PIXEL_TEXTURES.map((name) => [name, toTexture(drawPixels(name))]),
    ...SIGN_TEXTURES.map((name) => [name, toTexture(drawSign(name))]),
  ]) as TextureSet;
}

export function toTexture({ data, width, height }: PixelBuffer): Texture {
  return pixelated(new DataTexture(data, width, height));
}

/** Hard-edged pixels at any distance, as on the PS1, and repeating in both directions. */
export function pixelated(texture: Texture): Texture {
  texture.magFilter = NearestFilter;
  texture.minFilter = NearestFilter;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}
