import { personOf } from '../state/person';
import type { Mood, Settings, Shot } from '../engine/io';
import { encodePng, type Picture } from '../engine/png';
import { getThumbnail, keepThumbnailsOf, putThumbnail } from '../engine/thumbnail-store';

/**
 * Shot thumbnails (step 5.1). Each is the shot drawn in its own default mood (Sodium night
 * when it has none) at the start of the loop, with every other setting at its default, so
 * the grid doesn't change while the owner moves sliders. One is drawn again only when
 * something it was drawn from changes: the shot's view, its person, its mood's values,
 * or the town itself.
 */

/** Bump to redraw every thumbnail, if what they show changes in a way the key can't see. */
const THUMBNAIL_VERSION = 1;

/** Draws `shot` in `mood` and reads it back, leaving the preview exactly as it was. */
export type DrawThumbnail = (shot: Shot, mood: Mood | undefined) => Picture;

export interface ThumbnailTile {
  shot: Shot;
  image: HTMLImageElement;
}

/** A short, stable fingerprint of `text` (cyrb53: two 32-bit FNV-like passes). */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (n: number): string => (n >>> 0).toString(16).padStart(8, '0');
  return hex(h2) + hex(h1);
}

const sorted = (values: Settings): [string, number | string][] =>
  Object.entries(values).sort(([a], [b]) => a.localeCompare(b));

/**
 * Everything a thumbnail is drawn from. The name and the order aren't in it, so renaming or
 * moving a shot keeps its picture. `world` changes when the town does (main.ts).
 */
export function thumbnailKey(shot: Shot, mood: Mood | undefined, world: string): string {
  const view = [shot.p, shot.yaw, shot.pitch, shot.fov, personOf(shot) ?? false];
  return hash(JSON.stringify([THUMBNAIL_VERSION, world, view, mood?.id, mood && sorted(mood.values)]));
}

/** Half the size, each pixel the average of four, so the dither reads as tone, not noise. */
export function halve(picture: Picture): Picture {
  const width = Math.floor(picture.width / 2);
  const height = Math.floor(picture.height / 2);
  const pixels = new Uint8Array(width * height * 4);
  const from = picture.pixels;
  const stride = picture.width * 4;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const a = (y * 2 * picture.width + x * 2) * 4;
      const to = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        const sum = (from[a + c] ?? 0) + (from[a + 4 + c] ?? 0) + (from[a + stride + c] ?? 0) + (from[a + stride + 4 + c] ?? 0);
        pixels[to + c] = Math.round(sum / 4);
      }
    }
  }
  return { width, height, pixels };
}

/** The next moment the preview isn't using: after a frame, and never during an export. */
function quietMoment(busy: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    const wait = (): void => {
      if (busy()) {
        setTimeout(wait, 250);
        return;
      }
      requestAnimationFrame(() => setTimeout(resolve, 0));
    };
    wait();
  });
}

export interface Thumbnails {
  /** Fills these tiles' pictures, from the browser's store or by drawing the missing ones. */
  show(tiles: readonly ThumbnailTile[], moodOf: (shot: Shot) => Mood | undefined): void;
  /** Forgets the stored pictures of shots that are gone. */
  keepOnly(ids: readonly string[]): void;
}

export function createThumbnails(options: {
  draw: DrawThumbnail;
  /** Changes when the town changes, so every picture is drawn again. */
  world: string;
  /** True while something else is drawing, such as an export. */
  busy: () => boolean;
}): Thumbnails {
  // This visit's pictures, by shot id, so redrawing the grid doesn't read the store again.
  const pictures = new Map<string, { key: string; url: string }>();
  let showing = 0;

  function remember(id: string, key: string, png: Blob): string {
    const old = pictures.get(id);
    if (old) URL.revokeObjectURL(old.url);
    const url = URL.createObjectURL(png);
    pictures.set(id, { key, url });
    return url;
  }

  function put(image: HTMLImageElement, key: string, url: string): void {
    // The tile may have been redrawn for a changed shot since this picture was asked for.
    if (image.dataset.key !== key) return;
    image.src = url;
    image.dataset.drawn = key;
  }

  async function show(tiles: readonly ThumbnailTile[], moodOf: (shot: Shot) => Mood | undefined): Promise<void> {
    const mine = ++showing;
    const missing: { tile: ThumbnailTile; key: string; mood: Mood | undefined }[] = [];
    for (const tile of tiles) {
      const mood = moodOf(tile.shot);
      const key = thumbnailKey(tile.shot, mood, options.world);
      tile.image.dataset.key = key;
      const known = pictures.get(tile.shot.id);
      if (known?.key === key) put(tile.image, key, known.url);
      else missing.push({ tile, key, mood });
    }

    const toDraw: typeof missing = [];
    for (const wanted of missing) {
      // The store is only a cache: if it fails, the picture is simply drawn.
      const stored = await getThumbnail(wanted.tile.shot.id).catch(() => undefined);
      if (mine !== showing) return;
      if (stored?.key === wanted.key) put(wanted.tile.image, wanted.key, remember(wanted.tile.shot.id, wanted.key, stored.png));
      else toDraw.push(wanted);
    }

    for (const { tile, key, mood } of toDraw) {
      await quietMoment(options.busy);
      // The grid was redrawn meanwhile. Its own `show` carries on from here.
      if (mine !== showing) return;
      // An earlier `show`, cut short, may have finished this one after all.
      const known = pictures.get(tile.shot.id);
      if (known?.key === key) {
        put(tile.image, key, known.url);
        continue;
      }
      const picture = halve(options.draw(tile.shot, mood));
      const png = new Blob([await encodePng(picture, 1)], { type: 'image/png' });
      await putThumbnail(tile.shot.id, { key, png }).catch(() => undefined);
      put(tile.image, key, remember(tile.shot.id, key, png));
    }
  }

  return {
    show: (tiles, moodOf) => {
      // Never silent: a thumbnail that can't be drawn says why in the console.
      show(tiles, moodOf).catch((error: unknown) => console.error('A shot thumbnail could not be drawn:', error));
    },
    keepOnly: (ids) => {
      const wanted = new Set(ids);
      for (const [id, { url }] of pictures) {
        if (wanted.has(id)) continue;
        URL.revokeObjectURL(url);
        pictures.delete(id);
      }
      keepThumbnailsOf(ids).catch(() => undefined);
    },
  };
}
