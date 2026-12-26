import { OrthographicCamera } from 'three';
import { BEYOND_REACH_LAYER } from './reach';

/** A stretch of ground, from its west edge to its east and its north edge to its south. */
export interface MapArea {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/**
 * A camera that looks straight down on `area` with no perspective, north at the top: for the
 * town map (step 7.4) and the tests' plans of each area. The preview and exports never use it.
 */
export function topDownCamera(area: MapArea, height = 600): OrthographicCamera {
  const halfWidth = (area.x1 - area.x0) / 2;
  const halfDepth = (area.z1 - area.z0) / 2;
  const camera = new OrthographicCamera(-halfWidth, halfWidth, halfDepth, -halfDepth, 1, height + 50);
  const [x, z] = [(area.x0 + area.x1) / 2, (area.z0 + area.z1) / 2];
  camera.position.set(x, height, z);
  // North (−z) at the top of the picture.
  camera.up.set(0, 0, -1);
  camera.lookAt(x, 0, z);
  // The map has no fog, so it shows what the town's camera leaves out as too far off.
  camera.layers.enable(BEYOND_REACH_LAYER);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
}
