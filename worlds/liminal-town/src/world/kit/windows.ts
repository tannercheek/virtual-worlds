import { BufferGeometry, Float32BufferAttribute, Mesh, type Material } from 'three';
import type { Rng } from '../../engine/clock';
import { FACING_NORMAL, FACING_RIGHT, type Facing } from './quad';

/**
 * Lit-window colours, as multipliers of the blinds pattern: two warm incandescents, a TV blue
 * and a fluorescent green. Above 1 because the blinds texture is grey. They're the
 * prototype's, which step 1.7 copies (SPEC D14 is the same choice for walls).
 */
export type WindowTint = readonly [red: number, green: number, blue: number];

const LIT_TINTS: readonly WindowTint[] = [
  [1.15, 0.82, 0.5],
  [1.1, 0.9, 0.62],
  [0.55, 0.7, 1.1],
  [0.85, 1.05, 0.92],
];

/** A window that is never lit, whatever share of windows is: shop windows. */
const NEVER_LIT = 2;
/** Lit as soon as any window is: a room someone is in. */
const ALWAYS_LIT = 0.001;

/** Windows just off their wall, so the two surfaces don't flicker through each other. */
const OFF_WALL = 0.03;

/**
 * Collects every window in a zone into one mesh. Each window gets a tint and a random number
 * that decides when it lights up as the "Lit windows" share rises (SPEC §6.3).
 */
export class WindowBatch {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly uvs: number[] = [];
  private readonly lighting: number[] = [];
  private readonly indices: number[] = [];

  /**
   * `rng` decides tints and which windows are lit, in the order windows are added. `tints`
   * are the lit colours to choose from: the town's four by default.
   */
  constructor(
    private readonly rng: Rng,
    private readonly tints: readonly WindowTint[] = LIT_TINTS,
  ) {}

  /**
   * A window centred on `cx, cy` on the wall at `cz` (or `cx` for east and west walls).
   * `across` and `up` repeat the window texture, for a shop window of several panes.
   */
  add(
    cx: number,
    cy: number,
    cz: number,
    width: number,
    height: number,
    facing: Facing,
    across = 1,
    up = 1,
    canLight: boolean | 'always' = true,
  ): void {
    const normal = FACING_NORMAL[facing];
    const right = FACING_RIGHT[facing];
    const first = this.positions.length / 3;
    const tint = this.tints[Math.floor(this.rng() * this.tints.length)] ?? LIT_TINTS[0] ?? [1, 1, 1];
    const threshold = canLight === 'always' ? ALWAYS_LIT : canLight ? this.rng() : NEVER_LIT;
    const corners = [
      [-1, -1, 0, 0],
      [1, -1, across, 0],
      [1, 1, across, up],
      [-1, 1, 0, up],
    ] as const;
    for (const [sx, sy, u, v] of corners) {
      this.positions.push(
        cx + normal[0] * OFF_WALL + (right[0] * sx * width) / 2,
        cy + (sy * height) / 2,
        cz + normal[2] * OFF_WALL + (right[2] * sx * width) / 2,
      );
      this.normals.push(...normal);
      this.uvs.push(u, v);
      this.lighting.push(...tint, threshold);
    }
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  /** The material must be a PSX material made with `windows: true`. */
  build(material: Material): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    geometry.setAttribute('aWin', new Float32BufferAttribute(this.lighting, 4));
    geometry.setIndex(this.indices);
    return new Mesh(geometry, material);
  }
}
