/**
 * Readers for the files the app exports, written straight from the PNG and zip standards and
 * using Node's own deflate and checksum. Independent of the app's writers, so a test that
 * reads a file back checks the writer instead of agreeing with it.
 */
import { crc32, inflateSync } from 'node:zlib';

const PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

export interface DecodedPng {
  header: { width: number; height: number; bitDepth: number; colour: number };
  /** Chunk types in file order. */
  chunks: string[];
  /** RGB bytes, top row first. */
  rgb: Uint8Array;
  /** Text stored in `iTXt` chunks, by keyword. */
  text: Record<string, string>;
}

const ascii = (bytes: Uint8Array): string => String.fromCharCode(...bytes);

/**
 * Reads an 8-bit RGB PNG, checking its signature and every chunk's checksum. With
 * `decode: false` it skips unpacking the pixels, which is slow for big pictures.
 */
export function readPng(file: Uint8Array, { decode = true } = {}): DecodedPng {
  if (!PNG_SIGNATURE.every((value, i) => file[i] === value)) throw new Error('Not a PNG.');
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const chunks: string[] = [];
  const idat: Uint8Array[] = [];
  const text: Record<string, string> = {};
  let header: DecodedPng['header'] | undefined;

  for (let at = 8; at < file.length; ) {
    const length = view.getUint32(at);
    const type = ascii(file.subarray(at + 4, at + 8));
    const data = file.subarray(at + 8, at + 8 + length);
    if (view.getUint32(at + 8 + length) !== crc32(file.subarray(at + 4, at + 8 + length))) {
      throw new Error(`The ${type} chunk's checksum is wrong.`);
    }
    chunks.push(type);
    if (type === 'IHDR') {
      const fields = new DataView(data.buffer, data.byteOffset, data.byteLength);
      header = {
        width: fields.getUint32(0),
        height: fields.getUint32(4),
        bitDepth: data[8]!,
        colour: data[9]!,
      };
    }
    if (type === 'IDAT') idat.push(data);
    if (type === 'iTXt') {
      const end = data.indexOf(0);
      let start = data.indexOf(0, end + 3) + 1;
      start = data.indexOf(0, start) + 1;
      text[ascii(data.subarray(0, end))] = new TextDecoder().decode(data.subarray(start));
    }
    at += 12 + length;
    if (type === 'IEND') break;
  }
  if (!header || header.bitDepth !== 8 || header.colour !== 2) {
    throw new Error('Only 8-bit RGB PNGs are read here.');
  }
  const rgb = decode ? unfilter(inflateSync(Buffer.concat(idat)), header) : new Uint8Array(0);
  return { header, chunks, rgb, text };
}

/** Undoes PNG's per-row filters (all five kinds), giving plain RGB rows. */
function unfilter(raw: Uint8Array, { width, height }: DecodedPng['header']): Uint8Array {
  const stride = width * 3;
  const rgb = new Uint8Array(stride * height);
  if (raw.length !== (stride + 1) * height) throw new Error("The PNG's data is the wrong size.");
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const value = raw[y * (stride + 1) + 1 + x]!;
      const left = x >= 3 ? rgb[y * stride + x - 3]! : 0;
      const up = y > 0 ? rgb[(y - 1) * stride + x]! : 0;
      const corner = x >= 3 && y > 0 ? rgb[(y - 1) * stride + x - 3]! : 0;
      let predicted = 0;
      if (filter === 1) predicted = left;
      else if (filter === 2) predicted = up;
      else if (filter === 3) predicted = Math.floor((left + up) / 2);
      else if (filter === 4) {
        const p = left + up - corner;
        const [pa, pb, pc] = [Math.abs(p - left), Math.abs(p - up), Math.abs(p - corner)];
        predicted = pa <= pb && pa <= pc ? left : pb <= pc ? up : corner;
      } else if (filter !== 0) throw new Error(`Unknown PNG filter ${filter}.`);
      rgb[y * stride + x] = (value + predicted) & 255;
    }
  }
  return rgb;
}

export interface ZipEntry {
  name: string;
  data: Uint8Array;
  modified: Date;
  /** The Unix permissions and kind, if the zip was made on Unix. */
  unixMode: number | undefined;
}

/**
 * Reads a zip of stored files the way unzip tools do: from the directory at its end. Checks
 * that each local header agrees with the directory, and every file's checksum.
 */
export function readZip(file: Uint8Array): ZipEntry[] {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const end = file.length - 22;
  if (view.getUint32(end, true) !== 0x06054b50) throw new Error('No zip directory at the end.');
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  if (at + view.getUint32(end + 12, true) !== end) throw new Error('The zip directory is misplaced.');

  const entries: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new Error('A directory entry is broken.');
    const method = view.getUint16(at + 10, true);
    const [time, day] = [view.getUint16(at + 12, true), view.getUint16(at + 14, true)];
    const crc = view.getUint32(at + 16, true);
    const size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true);
    const madeOn = view.getUint16(at + 4, true) >> 8;
    const attributes = view.getUint32(at + 38, true);
    const offset = view.getUint32(at + 42, true);
    const name = ascii(file.subarray(at + 46, at + 46 + nameLength));
    if (method !== 0 || view.getUint32(at + 24, true) !== size) throw new Error(`${name} isn't stored.`);

    if (view.getUint32(offset, true) !== 0x04034b50) throw new Error(`${name} has no local header.`);
    const localName = ascii(file.subarray(offset + 30, offset + 30 + view.getUint16(offset + 26, true)));
    if (localName !== name || view.getUint32(offset + 14, true) !== crc) {
      throw new Error(`${name}'s local header disagrees with the directory.`);
    }
    const start = offset + 30 + nameLength + view.getUint16(offset + 28, true);
    const data = file.subarray(start, start + size);
    if (crc32(data) !== crc) throw new Error(`${name}'s checksum is wrong.`);

    entries.push({
      name,
      data,
      modified: new Date(
        (day >> 9) + 1980,
        ((day >> 5) & 15) - 1,
        day & 31,
        time >> 11,
        (time >> 5) & 63,
        (time & 31) * 2,
      ),
      unixMode: madeOn === 3 ? attributes >>> 16 : undefined,
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return entries;
}
