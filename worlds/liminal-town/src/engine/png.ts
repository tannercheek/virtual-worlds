/**
 * Writes the exported PNGs (SPEC §3): 8-bit RGB, sRGB, no alpha, enlarged by a whole number
 * with nearest neighbour. The enlarging happens while writing, from the small picture itself,
 * so every picture pixel is an exact square in every browser. Drawing onto a big canvas
 * instead would leave that to the browser, and Safari and Chrome write their PNGs differently.
 */
import { crc32 } from './crc32';

/** A picture as WebGL reads it back: RGBA bytes, bottom row first. */
export interface Picture {
  width: number;
  height: number;
  pixels: Uint8Array;
}

const SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const COLOUR_RGB = 2;
// libpng's usual piece size. Any reader copes with one big piece, but some prefer these.
const IDAT_PIECE = 65_536;

// PNG's per-row filters. Each row of an enlarged pixel repeats the one above, so "Up" turns
// it into zeros. Across a row, "Sub" turns each run of repeats into zeros too.
const FILTER_SUB = 1;
const FILTER_UP = 2;

function chunk(type: string, data: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(12 + data.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) bytes[4 + i] = type.charCodeAt(i);
  bytes.set(data, 8);
  view.setUint32(8 + data.length, crc32(bytes.subarray(4, 8 + data.length)));
  return bytes;
}

function header(width: number, height: number): Uint8Array {
  const data = new Uint8Array(13);
  const view = new DataView(data.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  data[8] = 8;
  data[9] = COLOUR_RGB;
  // Compression, filter method and interlace are all 0, the only standard choices.
  return chunk('IHDR', data);
}

/**
 * The filtered rows PNG compresses, one picture row at a time: its first enlarged row, then
 * the repeats, which are all zeros once filtered, so they share one buffer.
 */
function filteredRows(picture: Picture, scale: number): ReadableStream<Uint8Array<ArrayBuffer>> {
  const { width, height, pixels } = picture;
  const rowLength = 1 + width * scale * 3;
  const repeats = new Uint8Array(rowLength * (scale - 1));
  for (let row = 0; row < scale - 1; row++) repeats[row * rowLength] = FILTER_UP;

  let y = 0;
  return new ReadableStream<Uint8Array<ArrayBuffer>>({
    pull(controller) {
      if (y === height) {
        controller.close();
        return;
      }
      const row = new Uint8Array(rowLength);
      row[0] = FILTER_SUB;
      let from = (height - 1 - y) * width * 4;
      let leftR = 0;
      let leftG = 0;
      let leftB = 0;
      // Only each pixel's first copy differs from its left neighbour. The rest stay 0.
      // Uint8Array keeps the low 8 bits of a negative difference, as PNG wants.
      for (let x = 0, at = 1; x < width; x++, at += scale * 3, from += 4) {
        const r = pixels[from];
        const g = pixels[from + 1];
        const b = pixels[from + 2];
        row[at] = r - leftR;
        row[at + 1] = g - leftG;
        row[at + 2] = b - leftB;
        leftR = r;
        leftG = g;
        leftB = b;
      }
      controller.enqueue(row);
      if (scale > 1) controller.enqueue(repeats);
      y++;
    },
  });
}

/** The picture enlarged `scale` times with nearest neighbour, as PNG file bytes. */
export async function encodePng(picture: Picture, scale: number): Promise<Uint8Array<ArrayBuffer>> {
  const { width, height, pixels } = picture;
  if (!Number.isInteger(scale) || scale < 1) {
    throw new RangeError(`Pictures can only be enlarged a whole number of times, not ${scale}.`);
  }
  if (pixels.length !== width * height * 4) throw new RangeError("The picture's size is wrong.");

  // The browser's own deflate, which is what PNG compresses with.
  const compressed = filteredRows(picture, scale).pipeThrough(new CompressionStream('deflate'));
  const deflated = new Uint8Array(await new Response(compressed).arrayBuffer());

  const pieces: Uint8Array[] = [SIGNATURE, header(width * scale, height * scale)];
  // Says the colours are sRGB, so apps show them unchanged (0 is the usual "perceptual").
  pieces.push(chunk('sRGB', new Uint8Array([0])));
  for (let at = 0; at < deflated.length; at += IDAT_PIECE) {
    pieces.push(chunk('IDAT', deflated.subarray(at, at + IDAT_PIECE)));
  }
  pieces.push(chunk('IEND', new Uint8Array(0)));

  const file = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of pieces) {
    file.set(piece, at);
    at += piece.length;
  }
  return file;
}
