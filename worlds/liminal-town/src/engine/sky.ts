import {
  BackSide,
  Color,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  type Camera,
  type IUniform,
} from 'three';
import fragmentShader from './shaders/sky.frag.glsl?raw';
import vertexShader from './shaders/sky.vert.glsl?raw';

export interface Sky {
  mesh: Mesh;
  color: Color;
  /** Keeps the sky centred on the camera, so the camera can never reach its edge. */
  follow: (camera: Camera) => void;
}

/** `fogColor` is shared rather than copied, so the horizon always matches the fog. */
export function createSky(fogColor: IUniform<Color>): Sky {
  const color = new Color();
  const material = new ShaderMaterial({
    uniforms: { uFogColor: fogColor, uSky: { value: color } },
    vertexShader,
    fragmentShader,
    side: BackSide,
    depthWrite: false,
  });
  const mesh = new Mesh(new SphereGeometry(300, 16, 8), material);
  // Drawn first and without depth, so everything else lands on top of it.
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;

  return { mesh, color, follow: (camera) => mesh.position.copy(camera.position) };
}
