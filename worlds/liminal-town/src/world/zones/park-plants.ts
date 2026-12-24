import { BufferGeometry, Float32BufferAttribute, Mesh, PlaneGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry32 } from '../../engine/clock';
import { distanceToRect, type Vec2 } from '../layout';
import { POND_OUTLINE, REED_BEDS, WATER_Y, inPond, type ParkTree } from './park-layout';

/**
 * The park's broadleaves and reeds, each kind merged into one mesh whose every tree or clump
 * still sways from its own foot (the `aBase` attribute, as the forest's pines use). Built one
 * by one, the 30-odd broadleaves would each be a draw call of their own.
 */

/** The town's street tree (kit `tree`): three crossed leaf cards and a flat one on top. */
function broadleafCards({ x, z, size, turn }: ParkTree): BufferGeometry[] {
  const cards: BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const card = new PlaneGeometry(3.4, 3.8, 2, 3).translate(0, 3.9, 0);
    card.rotateY(turn * Math.PI + (k * Math.PI) / 3);
    cards.push(card);
  }
  cards.push(new PlaneGeometry(2.6, 2.6, 1, 1).rotateX(-Math.PI / 2).translate(0, 4.9, 0));
  for (const card of cards) card.scale(size, size, size).translate(x, 0, z);
  return cards;
}

/** Every broadleaf's leaves, as one mesh. Their trunks are built as ordinary boxes. */
export function broadleafCrowns(trees: readonly ParkTree[], material: Material): Mesh {
  return swayingMesh(trees.flatMap(broadleafCards), 0, material);
}

/** Shore points that fall in a reed bed, with the way into the water from each. */
export function reedSpots(): { x: number; z: number; inward: Vec2 }[] {
  const spots: { x: number; z: number; inward: Vec2 }[] = [];
  const n = POND_OUTLINE.length;
  POND_OUTLINE.forEach(([x, z], i) => {
    if (!REED_BEDS.some((bed) => distanceToRect(x, z, bed) === 0)) return;
    const [px, pz] = POND_OUTLINE[(i - 1 + n) % n] as Vec2;
    const [nx, nz] = POND_OUTLINE[(i + 1) % n] as Vec2;
    const length = Math.hypot(nx - px, nz - pz) || 1;
    let inward: Vec2 = [-(nz - pz) / length, (nx - px) / length];
    if (!inPond(x + inward[0] * 0.5, z + inward[1] * 0.5)) inward = [-inward[0], -inward[1]];
    spots.push({ x, z, inward });
  });
  return spots;
}

/** Clumps of two crossed cards standing in the shallows, just inside the edging stones. */
export function reedBeds(material: Material): Mesh {
  const rng = mulberry32(4507);
  const cards: BufferGeometry[] = [];
  for (const { x, z, inward } of reedSpots()) {
    const out = 0.45 + rng() * 0.5;
    const [cx, cz] = [x + inward[0] * out, z + inward[1] * out];
    const [width, height, turn] = [1.1 + rng() * 0.6, 1.0 + rng() * 0.6, rng() * Math.PI];
    for (const cross of [0, Math.PI / 2]) {
      const card = new PlaneGeometry(width, height, 1, 2).translate(0, height / 2 - 0.05, 0);
      card.rotateY(turn + cross).translate(cx, WATER_Y, cz);
      cards.push(card);
    }
  }
  return swayingMesh(cards, WATER_Y, material);
}

/** One mesh from many pieces, each swaying from `base`: so the wind bends them from their feet. */
function swayingMesh(pieces: BufferGeometry[], base: number, material: Material): Mesh {
  const geometry = mergeGeometries(pieces, false);
  if (!geometry) throw new Error('The park could not merge its plants.');
  for (const piece of pieces) piece.dispose();
  const count = geometry.getAttribute('position').count;
  geometry.setAttribute('aBase', new Float32BufferAttribute(new Float32Array(count).fill(base), 1));
  const mesh = new Mesh(geometry, material);
  // It sways, so batching must leave it alone. It's already one mesh.
  mesh.userData.static = false;
  return mesh;
}
