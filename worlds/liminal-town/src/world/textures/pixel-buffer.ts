import { wrap, type Rng } from '../../engine/clock';

export type Rgb = readonly [red: number, green: number, blue: number];

/** A whole number from 0 up to, but not including, `size`. */
export function randomInt(rng: Rng, size: number): number {
  return Math.floor(rng() * size);
}

/** Makes a colour lighter, or darker if `amount` is negative. */
export function shade([red, green, blue]: Rgb, amount: number): Rgb {
  return [red + amount, green + amount, blue + amount];
}

// The middle of the random range, which adds no noise.
const NO_NOISE: Rng = () => 0.5;

/**
 * A small picture, drawn pixel by pixel. Row 0 is the bottom of the texture. Anything drawn
 * past an edge continues from the opposite edge, so textures repeat without a seam.
 */
export class PixelBuffer {
  readonly width: number;
  readonly height: number;
  /** Red, green, blue and alpha for each pixel. Starts fully transparent. */
  readonly data: Uint8Array<ArrayBuffer>;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  px(x: number, y: number, color: Rgb, alpha = 255): void {
    const i = this.index(x, y);
    this.data[i] = toByte(color[0]);
    this.data[i + 1] = toByte(color[1]);
    this.data[i + 2] = toByte(color[2]);
    this.data[i + 3] = alpha;
  }

  alphaAt(x: number, y: number): number {
    return this.data[this.index(x, y) + 3] ?? 0;
  }

  /** `noise` is the gap between the darkest and lightest pixel. It needs `rng` to work. */
  rect(
    x: number,
    y: number,
    width: number,
    height: number,
    color: Rgb,
    noise = 0,
    rng = NO_NOISE,
  ): void {
    for (let row = y; row < y + height; row++) {
      for (let column = x; column < x + width; column++) {
        this.px(column, row, shade(color, (rng() - 0.5) * noise));
      }
    }
  }

  fill(color: Rgb, noise: number, rng: Rng): void {
    this.rect(0, 0, this.width, this.height, color, noise, rng);
  }

  circle(centerX: number, centerY: number, radius: number, color: Rgb, alpha = 255): void {
    // The extra half radius rounds off small circles, which would otherwise be diamonds.
    const limit = radius * radius + radius * 0.5;
    for (let y = -radius; y <= radius; y++) {
      for (let x = -radius; x <= radius; x++) {
        if (x * x + y * y <= limit) this.px(centerX + x, centerY + y, color, alpha);
      }
    }
  }

  /** Scatters single pixels. */
  specks(count: number, color: Rgb, rng: Rng): void {
    for (let i = 0; i < count; i++) {
      this.px(randomInt(rng, this.width), randomInt(rng, this.height), color);
    }
  }

  /** Lines along the bottom and left edges. When the texture repeats, they form a grid. */
  joints(color: Rgb): void {
    this.rect(0, 0, this.width, 1, color);
    this.rect(0, 0, 1, this.height, color);
  }

  private index(x: number, y: number): number {
    return (wrap(y, this.height) * this.width + wrap(x, this.width)) * 4;
  }
}

function toByte(value: number): number {
  return Math.trunc(Math.min(255, Math.max(0, value)));
}
