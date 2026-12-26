import { crc32 as nodeCrc32 } from 'node:zlib';
import { describe, expect, test } from 'vitest';
import { mulberry32 } from '../../src/engine/clock';
import { crc32 } from '../../src/engine/crc32';
import {
  exportLoop,
  fileStamp,
  loopName,
  loopProblem,
  scaleFor,
  secondsLabel,
  shotAt,
  stillName,
  type LoopRequest,
} from '../../src/engine/export';
import type { Shot, Snapshot } from '../../src/engine/io';
import { frameName, readme } from '../../src/engine/loop-file';
import { encodePng, type Picture } from '../../src/engine/png';
import { StoredZip } from '../../src/engine/zip';
import { readPng, readZip } from '../files';

/** A small picture with every pixel different, bottom row first as WebGL gives it. */
function testPicture(width: number, height: number): Picture {
  const pixels = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    pixels.set([(i * 37) & 255, (i * 101 + 7) & 255, (i * 13 + 200) & 255, 255], i * 4);
  }
  return { width, height, pixels };
}

describe('the checksum', () => {
  test('matches the standard one, in one piece or several', () => {
    const bytes = new TextEncoder().encode('Liminal Town, frame_00000.png');
    expect(crc32(bytes)).toBe(nodeCrc32(bytes));
    expect(crc32(bytes.subarray(10), crc32(bytes.subarray(0, 10)))).toBe(nodeCrc32(bytes));
    expect(crc32(new Uint8Array(0))).toBe(0);
  });
});

describe('the PNG writer', () => {
  test.each([1, 2, 4, 8])('enlarges %i times into exact squares, top row first', async (scale) => {
    const picture = testPicture(16, 9);
    const png = readPng(await encodePng(picture, scale));

    expect(png.header).toEqual({ width: 16 * scale, height: 9 * scale, bitDepth: 8, colour: 2 });
    expect(png.chunks).toContain('sRGB');
    expect(png.chunks).not.toContain('tRNS');
    for (let y = 0; y < 9 * scale; y++) {
      for (let x = 0; x < 16 * scale; x++) {
        // WebGL's rows run bottom up; a PNG's run top down.
        const from = ((8 - Math.floor(y / scale)) * 16 + Math.floor(x / scale)) * 4;
        const to = (y * 16 * scale + x) * 3;
        expect([...png.rgb.subarray(to, to + 3)]).toEqual([...picture.pixels.subarray(from, from + 3)]);
      }
    }
  });

  test('splits big pictures into pieces with correct checksums', async () => {
    // Seeded noise, like the grain, so it doesn't compress to almost nothing.
    const random = mulberry32(7);
    const noisy = testPicture(480, 270);
    noisy.pixels.forEach((_, i) => (noisy.pixels[i] = Math.floor(random() * 256)));
    const png = readPng(await encodePng(noisy, 4));
    expect(png.header.width).toBe(1920);
    expect(png.chunks.filter((type) => type === 'IDAT').length).toBeGreaterThan(1);
    // readPng checks every piece's checksum against Node's own.
  });

  test('refuses a scale that is not a whole number, or a wrong-sized picture', async () => {
    await expect(encodePng(testPicture(16, 9), 1.5)).rejects.toThrow('whole number');
    await expect(encodePng({ width: 16, height: 9, pixels: new Uint8Array(4) }, 2)).rejects.toThrow(
      'size',
    );
  });
});

describe('the zip writer', () => {
  test('stores a folder and its files so that they read back exactly', async () => {
    const date = new Date(2026, 11, 16, 14, 30, 6);
    const zip = new StoredZip(date);
    zip.addFolder('loop/');
    const frame = new Uint8Array([1, 2, 3, 250, 0]);
    await zip.addFile('loop/frame_00000.png', new Blob([frame]));
    await zip.addFile('loop/README.txt', new Blob(['hello\n']));

    const entries = readZip(new Uint8Array(await zip.toBlob().arrayBuffer()));
    expect(entries.map((entry) => entry.name)).toEqual([
      'loop/',
      'loop/frame_00000.png',
      'loop/README.txt',
    ]);
    expect([...entries[1]!.data]).toEqual([...frame]);
    expect(new TextDecoder().decode(entries[2]!.data)).toBe('hello\n');
    expect(entries[1]!.modified).toEqual(date);
    expect(entries[0]!.unixMode).toBe(0o040755);
    expect(entries[1]!.unixMode).toBe(0o100644);
  });

  test('refuses names that are not plain text, and folders without a slash', async () => {
    const zip = new StoredZip(new Date(2026, 0, 1));
    await expect(zip.addFile('café.png', new Blob([]))).rejects.toThrow("can't be a name");
    expect(() => zip.addFolder('loop')).toThrow('"/"');
  });
});

describe('file names', () => {
  const date = new Date(2026, 0, 2, 3, 4, 5);
  const snapshot = {} as Snapshot;
  const request: LoopRequest = {
    shot: 'diner-booth',
    mood: 'rain-late',
    seconds: 6,
    fps: 24,
    animStep: 1,
    outHeight: 2160,
    snapshot,
  };

  test('stamp the local date and time', () => {
    expect(fileStamp(date)).toBe('2026-01-02_030405');
  });

  test('write half seconds with a dash (D13)', () => {
    expect(secondsLabel(6)).toBe('6s');
    expect(secondsLabel(2.5)).toBe('2-5s');
    expect(secondsLabel(19.5)).toBe('19-5s');
  });

  test('follow SPEC §6.12 for stills and loops', () => {
    expect(stillName(date, request)).toBe('2026-01-02_030405_diner-booth_rain-late');
    expect(loopName(date, request, 3840)).toBe(
      '2026-01-02_030405_diner-booth_rain-late_6s_24fps_3840x2160',
    );
    expect(loopName(date, { ...request, seconds: 2.5, fps: 30, outHeight: 1080 }, 1920)).toBe(
      '2026-01-02_030405_diner-booth_rain-late_2-5s_30fps_1920x1080',
    );
  });

  test('fall back to safe words when a mood or shot has no safe id', () => {
    expect(stillName(date, { shot: '../x', mood: '' })).toBe('2026-01-02_030405_view_custom');
  });

  test('number frames with five digits from zero', () => {
    expect(frameName(0)).toBe('frame_00000.png');
    expect(frameName(47)).toBe('frame_00047.png');
  });
});

describe('an animation step that does not fit the loop', () => {
  test('is refused in words, with a loop length that works', () => {
    expect(loopProblem({ seconds: 2.5, fps: 30, animStep: 2 })).toBe(
      "Animation step 2 doesn't fit a 2.5 s loop at 30 fps. Set Loop length to 3 s, or Animation step to Off.",
    );
    expect(loopProblem({ seconds: 2.5, fps: 30, animStep: 3 })).toBeUndefined();
    expect(loopProblem({ seconds: 2.5, fps: 24, animStep: 4 })).toBeUndefined();
  });

  test('stops the export before a single frame is drawn', async () => {
    let drawn = 0;
    const source = { draw: () => drawn++, read: () => testPicture(480, 270) };
    const request: LoopRequest = {
      shot: 'view',
      mood: 'rain-late',
      seconds: 3,
      fps: 30,
      animStep: 4,
      outHeight: 1080,
      snapshot: {} as Snapshot,
    };
    await expect(exportLoop(source, request)).rejects.toThrow('Set Loop length to 4 s');
    expect(drawn).toBe(0);
  });
});

describe('the shot in a name', () => {
  const shots: Shot[] = [
    { id: 'diner-booth', name: 'Diner booth', area: 'downtown', p: [1, 1.2, 3], yaw: 0.5, pitch: -0.1, fov: 50 },
    { id: 'view-1', name: 'View 1', area: 'downtown', p: [9, 2, 9], yaw: 0, pitch: 0, fov: 55 },
  ];

  test('is the shot the camera stands at, whatever the lens', () => {
    expect(shotAt({ p: [1, 1.2, 3], yaw: 0.5, pitch: -0.1, fov: 30 }, shots)).toBe('diner-booth');
    expect(shotAt({ p: [9, 2, 9], yaw: 0, pitch: 0, fov: 55 }, shots)).toBe('view-1');
  });

  test('is "view" once the camera has moved or turned', () => {
    expect(shotAt({ p: [1, 1.25, 3], yaw: 0.5, pitch: -0.1, fov: 50 }, shots)).toBe('view');
    expect(shotAt({ p: [1, 1.2, 3], yaw: 0.6, pitch: -0.1, fov: 50 }, shots)).toBe('view');
  });
});

describe('the enlargement', () => {
  test.each([
    [270, 1080, 4],
    [270, 2160, 8],
    [216, 1080, 5],
    [360, 2160, 6],
    [540, 1080, 2],
  ])('from %ip to %ip is %i times', (height, out, scale) => {
    expect(scaleFor({ width: (height * 16) / 9, height, pixels: new Uint8Array(0) }, out)).toBe(scale);
  });

  test('refuses anything that is not a whole number', () => {
    expect(() => scaleFor({ width: 800, height: 450, pixels: new Uint8Array(0) }, 1080)).toThrow();
  });
});

test("the README walks through Resolve with the loop's own size and frame rate", () => {
  const text = readme('a-loop', { frames: 144, fps: 24, seconds: 6, width: 3840, height: 2160 });
  expect(text).toContain('144 frames: 6 s at 24 fps, 3840x2160.');
  expect(text).toContain('timeline at 3840x2160 and 24 fps');
  expect(text).toContain('image sequences');
  expect(text).toContain('BT.709');
});
