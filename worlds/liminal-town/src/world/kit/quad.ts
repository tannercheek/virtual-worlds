import { Mesh, PlaneGeometry, type Material } from 'three';

/** Which way an upright surface faces: +z (south), −z (north), +x (east) or −x (west). */
export type Facing = 'pz' | 'nz' | 'px' | 'nx';

const TURN: Record<Facing, number> = { pz: 0, nz: Math.PI, px: Math.PI / 2, nx: -Math.PI / 2 };

/** The direction each facing points, and the direction that is "right" when looking at it. */
export const FACING_NORMAL: Record<Facing, readonly [number, number, number]> = {
  pz: [0, 0, 1],
  nz: [0, 0, -1],
  px: [1, 0, 0],
  nx: [-1, 0, 0],
};
export const FACING_RIGHT: Record<Facing, readonly [number, number, number]> = {
  pz: [1, 0, 0],
  nz: [-1, 0, 0],
  px: [0, 0, -1],
  nx: [0, 0, 1],
};

export interface QuadOptions {
  /** Pieces across and up, for lighting. */
  sx?: number;
  sy?: number;
  /** Measures the texture in metres. Otherwise it's stretched once across the whole quad. */
  meters?: boolean;
}

/** An upright rectangle centred on `cx, cy, cz`, such as a sign, door or shop window. */
export function quad(
  cx: number,
  cy: number,
  cz: number,
  width: number,
  height: number,
  facing: Facing,
  material: Material,
  options: QuadOptions = {},
): Mesh {
  const geometry = new PlaneGeometry(width, height, options.sx ?? 1, options.sy ?? 1);
  if (options.meters) {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width, uv.getY(i) * height);
  }
  const mesh = new Mesh(geometry, material);
  mesh.position.set(cx, cy, cz);
  mesh.rotation.y = TURN[facing];
  return mesh;
}
