import { Sphere, type BufferGeometry, type Material, type Object3D, type Vector3 } from 'three';

/**
 * How far off anything outdoors can still be told apart from the far land behind it. At the
 * thinnest fog the slider allows (0.012), something 260 m away keeps e^−(0.012 × 260)² ≈ 1/17,000
 * of its own colour, and from 250 m the fog fades it into the far land the sky paints
 * (horizon.glsl, D39) rather than into flat fog. So leaving it out shows the same thing behind
 * it, and saves its triangles and draw calls (D49, D56).
 */
export const FOG_REACH = 260;

/**
 * What's beyond the fog's reach moves to this layer, which the town's camera doesn't draw.
 * A debug camera that looks without fog (the map) turns it on to see everything.
 */
export const BEYOND_REACH_LAYER = 1;

/** A mesh or a line: something three.js draws and culls by its bounds. */
interface Drawn extends Object3D {
  geometry: BufferGeometry;
  material: Material | Material[];
  /** Set by kinds whose bounds aren't their geometry's, such as instanced meshes. */
  boundingSphere?: Sphere | null;
}

/** Interiors get a fifth of the fog (SPEC §6.3), so the fog's reach says nothing about them. */
function isInterior(material: Material): boolean {
  const uniforms = (material as { uniforms?: Record<string, { value: unknown } | undefined> }).uniforms;
  const interior = uniforms?.uInterior?.value;
  return typeof interior === 'number' && interior > 0.5;
}

/**
 * Only what the fog can hide: solid outdoor meshes and lines, among those three.js would cull.
 * Glass is see-through and barely fogged. Rain, snow and the sky follow the camera, and
 * three.js is told never to cull them.
 */
function fogHides(object: Object3D): object is Drawn {
  const kind = object as Partial<{ isMesh: boolean; isLine: boolean }>;
  if (!(kind.isMesh || kind.isLine) || !object.frustumCulled) return false;
  const { material } = object as Drawn;
  const materials = Array.isArray(material) ? material : [material];
  return materials.every((one) => !one.transparent && !isInterior(one));
}

const bounds = new Sphere();

/** The object's bounds in the world, found the way three.js finds them to cull it. */
function worldBounds(object: Drawn): Sphere {
  if (object.boundingSphere) return bounds.copy(object.boundingSphere).applyMatrix4(object.matrixWorld);
  const { geometry } = object;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  if (!geometry.boundingSphere) return bounds.makeEmpty();
  return bounds.copy(geometry.boundingSphere).applyMatrix4(object.matrixWorld);
}

/**
 * Leaves out everything under `root` that lies wholly beyond the fog's reach of `eye`, and
 * brings back what has come within it. Call it once a frame, before drawing. Only the eye's
 * position decides, so every frame of a loop leaves out the same things.
 */
export function leaveOutBeyondReach(root: Object3D, eye: Vector3, reach = FOG_REACH): void {
  // Anything rebuilt this frame (the clutter, when its slider moves) has no place in the world yet.
  root.updateMatrixWorld();
  root.traverseVisible((object) => {
    if (!fogHides(object)) return;
    const { center, radius } = worldBounds(object);
    if (center.distanceTo(eye) - radius > reach) {
      object.layers.disable(0);
      object.layers.enable(BEYOND_REACH_LAYER);
    } else {
      object.layers.enable(0);
      object.layers.disable(BEYOND_REACH_LAYER);
    }
  });
}
