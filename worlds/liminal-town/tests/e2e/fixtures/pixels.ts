/** Runs in the page, served by Vite. */

/** Read this straight after drawing, before the browser can draw anything else. */
export function readPixels(canvas: HTMLCanvasElement): Uint8Array {
  const gl = canvas.getContext('webgl2');
  if (!gl) throw new Error('This canvas has no WebGL.');
  const pixels = new Uint8Array(canvas.width * canvas.height * 4);
  gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  return pixels;
}

export interface Difference {
  /** How many pixels differ. */
  pixels: number;
  /** The biggest difference in any colour channel, out of 255. */
  biggest: number;
}

export function compare(a: Uint8Array, b: Uint8Array): Difference {
  if (a.length !== b.length) throw new Error('The pictures are different sizes.');
  let pixels = 0;
  let biggest = 0;
  for (let i = 0; i < a.length; i += 4) {
    let gap = 0;
    for (let channel = i; channel < i + 4; channel++) {
      gap = Math.max(gap, Math.abs((a[channel] ?? 0) - (b[channel] ?? 0)));
    }
    if (gap > 0) pixels++;
    biggest = Math.max(biggest, gap);
  }
  return { pixels, biggest };
}
