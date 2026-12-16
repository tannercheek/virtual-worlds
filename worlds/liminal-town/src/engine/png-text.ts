/**
 * Stores text inside a PNG, so a still carries its own settings (SPEC §6.12) and there's
 * only one file to download. It's a standard `iTXt` chunk: image apps ignore it, and the
 * picture is untouched.
 */

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
// Signature, then the IHDR chunk: length, type, 13 bytes of data, CRC.
const AFTER_HEADER = 8 + 4 + 4 + 13 + 4;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of bytes) c = (CRC_TABLE[(c ^ byte) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function isPng(bytes: Uint8Array): boolean {
  return (
    bytes.length >= AFTER_HEADER &&
    SIGNATURE.every((value, i) => bytes[i] === value) &&
    new TextDecoder().decode(bytes.subarray(12, 16)) === 'IHDR'
  );
}

/** Keyword, then no compression, then empty language and translated keyword, then the text. */
function itxtData(keyword: string, text: string): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  return new Uint8Array([
    ...encoder.encode(keyword),
    0, 0, 0, 0, 0,
    ...encoder.encode(text),
  ]);
}

/** Returns a copy of `png` with `text` stored under `keyword`, just after the header. */
export async function addPngText(png: Blob, keyword: string, text: string): Promise<Blob> {
  const bytes = new Uint8Array(await png.arrayBuffer());
  if (!isPng(bytes)) throw new Error("The picture isn't a PNG.");

  const data = itxtData(keyword, text);
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  chunk.set(new TextEncoder().encode('iTXt'), 4);
  chunk.set(data, 8);
  view.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));

  return new Blob(
    [bytes.subarray(0, AFTER_HEADER), chunk, bytes.subarray(AFTER_HEADER)],
    { type: 'image/png' },
  );
}

/** The text stored under `keyword`, or undefined if the PNG has none. */
export async function readPngText(png: Blob, keyword: string): Promise<string | undefined> {
  const bytes = new Uint8Array(await png.arrayBuffer());
  if (!isPng(bytes)) return undefined;
  const view = new DataView(bytes.buffer);
  const decoder = new TextDecoder();

  for (let at = 8; at + 12 <= bytes.length; ) {
    const length = view.getUint32(at);
    const type = decoder.decode(bytes.subarray(at + 4, at + 8));
    const data = bytes.subarray(at + 8, at + 8 + length);
    if (type === 'iTXt') {
      const end = data.indexOf(0);
      if (decoder.decode(data.subarray(0, end)) === keyword) {
        // Skip the keyword's end, the compression flag and method, and the two empty fields.
        let start = end + 3;
        start = data.indexOf(0, start) + 1;
        start = data.indexOf(0, start) + 1;
        return decoder.decode(data.subarray(start));
      }
    }
    if (type === 'IEND') break;
    at += 12 + length;
  }
  return undefined;
}
