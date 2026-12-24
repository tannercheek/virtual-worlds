import { CylinderGeometry, Mesh, type Material } from 'three';

/** An upright cylinder, standing on `y`, with few sides, as on the PS1. */
export function cyl(
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  material: Material,
  sides = 6,
): Mesh {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, height, sides, 1), material);
  mesh.position.set(x, y + height / 2, z);
  return mesh;
}
