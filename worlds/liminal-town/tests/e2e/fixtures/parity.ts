/** Runs in the page, served by Vite. Compares the app's picture with a golden image. */

async function decode(dataUrl: string): Promise<ImageData> {
  const blob = await (await fetch(dataUrl)).blob();
  // No colour conversion, so the bytes come out exactly as they went in.
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height);
}

export interface Parity {
  /** Mean absolute difference per colour channel, out of 255. */
  mean: [red: number, green: number, blue: number];
  /** Golden, app and difference (×8, so small gaps show) side by side, as a PNG. */
  sheet: string;
}

/** `ours` and `golden` are PNGs. Both go through the same decoding, so only pixels differ. */
export async function compareWithGolden(ours: string, golden: string): Promise<Parity> {
  const [a, b] = await Promise.all([decode(golden), decode(ours)]);
  if (a.width !== b.width || a.height !== b.height) throw new Error('The sizes differ.');
  const { width, height } = a;
  const difference = new ImageData(width, height);
  const totals = [0, 0, 0];
  for (let i = 0; i < a.data.length; i += 4) {
    for (let channel = 0; channel < 3; channel++) {
      const gap = Math.abs((a.data[i + channel] ?? 0) - (b.data[i + channel] ?? 0));
      totals[channel] = (totals[channel] ?? 0) + gap;
      difference.data[i + channel] = Math.min(255, gap * 8);
    }
    difference.data[i + 3] = 255;
  }
  const pixels = width * height;

  const sheet = document.createElement('canvas');
  sheet.width = width * 3;
  sheet.height = height;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  [a, b, difference].forEach((image, i) => context.putImageData(image, width * i, 0));
  return {
    mean: totals.map((total) => total / pixels) as Parity['mean'],
    sheet: sheet.toDataURL('image/png'),
  };
}
