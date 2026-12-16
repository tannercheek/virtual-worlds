import { expect, test } from 'vitest';
import { addPngText, readPngText } from '../../src/engine/png-text';

/** A 1×1 PNG's signature, header and end. Enough structure for the chunk code. */
function tinyPng(): Blob {
  // prettier-ignore
  const bytes = [
    137, 80, 78, 71, 13, 10, 26, 10,
    0, 0, 0, 13, 73, 72, 68, 82, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0, 144, 119, 83, 222,
    0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130,
  ];
  return new Blob([new Uint8Array(bytes)], { type: 'image/png' });
}

test('text stored in a PNG reads back exactly, including accents and quotes', async () => {
  const text = JSON.stringify({ name: 'Diner – "booth" café', fog: 0.045 });
  const stamped = await addPngText(tinyPng(), 'liminal-town', text);
  expect(await readPngText(stamped, 'liminal-town')).toBe(text);
  expect(await readPngText(stamped, 'something-else')).toBeUndefined();
});

test('the stored text goes after the header and leaves the rest of the PNG as it was', async () => {
  const original = new Uint8Array(await tinyPng().arrayBuffer());
  const stamped = new Uint8Array(await (await addPngText(tinyPng(), 'k', 'v')).arrayBuffer());
  expect([...stamped.subarray(0, 33)]).toEqual([...original.subarray(0, 33)]);
  expect([...stamped.subarray(-12)]).toEqual([...original.subarray(-12)]);
  expect(new TextDecoder().decode(stamped.subarray(37, 41))).toBe('iTXt');
});

test('the chunk carries a correct checksum, so image apps accept it', async () => {
  const stamped = new Uint8Array(await (await addPngText(tinyPng(), 'k', 'v')).arrayBuffer());
  // "iTXt" + "k" + five zero bytes + "v": checksum worked out independently with zlib.
  expect([...stamped.subarray(-12 - 4, -12)]).toEqual([0x21, 0xa6, 0x8f, 0x71]);
});

test("a file that isn't a PNG is refused, and has no text", async () => {
  const notPng = new Blob(['hello']);
  await expect(addPngText(notPng, 'k', 'v')).rejects.toThrow("The picture isn't a PNG.");
  expect(await readPngText(notPng, 'k')).toBeUndefined();
  expect(await readPngText(tinyPng(), 'k')).toBeUndefined();
});
