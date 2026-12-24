import type { Texture } from 'three';
import { toTexture } from '.';
import { drawn } from './signs';

/**
 * Words painted on a board, such as a street name, made on demand. Like the other signs they
 * use the computer's bold sans-serif at a tiny size, so the letters come out chunky (DESIGN §9).
 */
export interface LabelStyle {
  width: 32 | 64 | 128;
  height: 16 | 32;
  paint: string;
  ink: string;
  /** The biggest letters to try. Longer words get smaller ones, so they always fit. */
  size: number;
}

/** A dark-green street-name blade with off-white letters. */
export const BLADE: LabelStyle = { width: 64, height: 16, paint: '#3c5a48', ink: '#d2cec0', size: 10 };

const cache = new Map<string, Texture>();

/** The same words in the same style give the same texture, made once. */
export function labelTexture(text: string, style: LabelStyle): Texture {
  const key = `${text}|${JSON.stringify(style)}`;
  let texture = cache.get(key);
  if (!texture) cache.set(key, (texture = toTexture(drawLabel(text, style))));
  return texture;
}

function drawLabel(text: string, style: LabelStyle) {
  return drawn(style.width, style.height, (context) => paintLabel(context, text, style, 0));
}

/**
 * Several labels in one texture, stacked top to bottom, so boards that would each need their
 * own material can share one and be drawn together. `slot(i)` is label i's share of the
 * texture's height, bottom and top, as texture coordinates (they run up from the bottom).
 */
export interface LabelSheet {
  texture: Texture;
  slot: (index: number) => readonly [bottom: number, top: number];
}

export function labelSheet(texts: readonly string[], style: LabelStyle): LabelSheet {
  const count = texts.length;
  const buffer = drawn(style.width, style.height * count, (context) => {
    texts.forEach((text, i) => paintLabel(context, text, style, i * style.height));
  });
  return {
    texture: toTexture(buffer),
    slot: (i) => [1 - (i + 1) / count, 1 - i / count],
  };
}

/** Draws one label into the rows from `top` down. */
function paintLabel(
  context: CanvasRenderingContext2D,
  text: string,
  { width, height, paint, ink, size }: LabelStyle,
  top: number,
): void {
  context.fillStyle = paint;
  context.fillRect(0, top, width, height);
  context.fillStyle = ink;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  // Two lines if it's long and there's room, otherwise one line, shrunk until it fits.
  const lines = height >= 32 && text.length > 10 && text.includes(' ') ? splitInTwo(text) : [text];
  let fontSize = lines.length > 1 ? Math.min(size, 13) : size;
  const fits = () => lines.every((line) => context.measureText(line).width <= width - 6);
  for (context.font = font(fontSize); !fits() && fontSize > 6; context.font = font(fontSize)) {
    fontSize--;
  }
  const lineHeight = fontSize + 1;
  lines.forEach((line, i) => {
    context.fillText(line, width / 2, top + height / 2 + 1 + (i - (lines.length - 1) / 2) * lineHeight);
  });
}

function font(size: number): string {
  return `bold ${size}px sans-serif`;
}

/** At the space nearest the middle. */
function splitInTwo(text: string): [string, string] {
  const middle = text.length / 2;
  let best = text.indexOf(' ');
  for (let i = best; i >= 0; i = text.indexOf(' ', i + 1)) {
    if (Math.abs(i - middle) < Math.abs(best - middle)) best = i;
  }
  return [text.slice(0, best), text.slice(best + 1)];
}
