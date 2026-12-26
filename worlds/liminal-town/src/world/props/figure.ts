import type { BufferGeometry, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { psxMaterial } from '../../engine/psx-material';
import { box } from '../kit';

/** How tall the stand-in is, shoes to crown. */
const HEIGHT = 1.78;

/**
 * The person's stand-in when his models aren't there (step 7.5): the town's first lone figure
 * (step 4.9), a man in a long coat, hands in his pockets, head a little bowed. Blocky, with no
 * face or detail. He has this one pose, facing +z, his feet on y = 0.
 */
export function figureShape(): BufferGeometry {
  // Only the shape is kept. Its material is the caller's.
  const material = psxMaterial();
  const parts: Mesh[] = [];
  const part = (x: number, y: number, z: number, w: number, h: number, d: number, tilt: [number, number] = [0, 0]) => {
    const piece = box(x, y, z, w, h, d, material, { seg: 10 });
    piece.rotation.set(tilt[0], 0, tilt[1]);
    parts.push(piece);
  };
  // Legs and shoes, feet a little apart.
  for (const side of [-1, 1]) {
    part(side * 0.1, 0, 0, 0.14, 0.84, 0.17, [0, side * -0.03]);
    part(side * 0.11, 0, 0.04, 0.13, 0.08, 0.27);
  }
  // The coat, flaring a little below the waist, and the shoulders.
  part(0, 0.56, 0, 0.46, 0.4, 0.29);
  part(0, 0.94, 0, 0.44, 0.48, 0.27);
  part(0, 1.38, -0.01, 0.52, 0.08, 0.28);
  // Arms down, hands in the pockets.
  for (const side of [-1, 1]) part(side * 0.27, 0.8, 0.01, 0.11, 0.64, 0.14, [0, side * 0.07]);
  // Neck and head, bowed a touch.
  part(0, 1.45, 0, 0.11, 0.08, 0.11);
  part(0, 1.53, 0.02, 0.19, HEIGHT - 1.53, 0.21, [0.12, 0]);
  const geometries = parts.map((piece) => {
    piece.updateMatrix();
    return piece.geometry.clone().applyMatrix4(piece.matrix);
  });
  const merged = mergeGeometries(geometries);
  if (!merged) throw new Error('The stand-in figure could not be built.');
  return merged;
}
