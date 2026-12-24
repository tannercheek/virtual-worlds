import type { Grade } from './manifest';

/** Red, green and blue from 0 to 1, as display values. */
export type Rgb01 = [red: number, green: number, blue: number];

function hexToRgb(hex: string): Rgb01 {
  const value = Number.parseInt(hex.replace('#', ''), 16);
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255];
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Tones a colour down to the town's palette (DESIGN §7). Saturation and brightness are scaled
 * as in HSV, so the hue stays the same: each channel moves towards the brightest one, then
 * all three are scaled.
 */
export function gradeColor([red, green, blue]: Rgb01, grade: Grade): Rgb01 {
  const brightest = Math.max(red, green, blue);
  const [tr, tg, tb] = grade.tint ? hexToRgb(grade.tint) : [1, 1, 1];
  const toned = (channel: number, tint: number) =>
    clamp01((brightest - (brightest - channel) * grade.saturation) * grade.value * tint);
  return [toned(red, tr), toned(green, tg), toned(blue, tb)];
}

/** The same change to every pixel of an RGBA picture, in place. Alpha is left alone. */
export function gradePixels(data: Uint8Array | Uint8ClampedArray, grade: Grade): void {
  for (let i = 0; i < data.length; i += 4) {
    const graded = gradeColor(
      [(data[i] ?? 0) / 255, (data[i + 1] ?? 0) / 255, (data[i + 2] ?? 0) / 255],
      grade,
    );
    for (let c = 0; c < 3; c++) data[i + c] = Math.round((graded[c] ?? 0) * 255);
  }
}

/** The pack's grade with the model's own changes on top. */
export function gradeFor(packGrade: Grade, changes: Partial<Grade> = {}): Grade {
  return { ...packGrade, ...changes };
}
