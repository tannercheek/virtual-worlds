/** Runs in the page, served by Vite. Records what the town hands its shaders. */
import { Color, Matrix4, Mesh, ShaderMaterial, Vector2, Vector3, Vector4, type Object3D } from 'three';
import { readPixels } from './pixels';

function town() {
  const found = window.__town;
  if (!found) throw new Error('The app has no test hooks.');
  return found;
}

function plain(value: unknown): unknown {
  if (typeof value === 'number' || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (value instanceof Color || value instanceof Vector2 || value instanceof Vector3) {
    return value.toArray();
  }
  if (value instanceof Vector4 || value instanceof Matrix4) return value.toArray();
  if (Array.isArray(value)) return value.map(plain);
  // Textures never change with a setting.
  return null;
}

/** Every shader value in the scene once, plus what's shown and how much of it is drawn. */
function shaderState(root: Object3D): unknown[] {
  const seen = new Set<unknown>();
  const state: unknown[] = [];
  root.traverse((object) => {
    const material = (object as Mesh).material;
    if (!(material instanceof ShaderMaterial)) return;
    state.push(object.visible, (object as Mesh).geometry?.drawRange.count ?? null);
    for (const [name, uniform] of Object.entries(material.uniforms)) {
      if (seen.has(uniform)) continue;
      seen.add(uniform);
      state.push(name, plain(uniform.value));
    }
  });
  return state;
}

function fingerprint(text: string | Uint8Array): string {
  // FNV-1a: enough to tell two states apart.
  let hash = 0x811c9dc5;
  const bytes = typeof text === 'string' ? new TextEncoder().encode(text) : text;
  for (const byte of bytes) hash = Math.imul(hash ^ byte, 0x01000193);
  return (hash >>> 0).toString(16);
}

const PLACES = [0, 0.13, 0.29, 0.41, 0.58, 0.77, 0.9];

/**
 * Short codes for the shaders' values at several places in the loop, so flicker shows,
 * then for the picture at one of them, so the post pass shows. Only the picture needs
 * drawing, which is slow without a graphics card.
 */
export function probe(): string[] {
  const { scene, renderer, drawAt, fly } = town();
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!canvas) throw new Error('The app has no canvas.');
  const values = PLACES.map((t01) => {
    renderer.prepare(t01, 0);
    return fingerprint(JSON.stringify([shaderState(scene), fly.camera.fov, canvas.width]));
  });
  drawAt(0.29);
  return [...values, fingerprint(readPixels(canvas))];
}
