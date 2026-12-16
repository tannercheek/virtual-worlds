/** Runs in the page, served by Vite. Draws a known picture through the app's real pipeline. */
import { Color, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial } from 'three';
import { DEFAULT_POST, type PostSettings } from '../../../src/engine/post';
import { TownRenderer } from '../../../src/engine/renderer';
import { readPixels } from './pixels';

export interface GradientPicture {
  /** Draws one frame and returns its RGBA pixels. */
  draw: (settings: Partial<PostSettings>, frame: number) => Uint8Array;
}

/** A left-to-right gradient between two colours. */
export function createGradient(left: string, right: string): GradientPicture {
  const canvas = document.createElement('canvas');
  const material = new ShaderMaterial({
    uniforms: { uLeft: { value: new Color(left) }, uRight: { value: new Color(right) } },
    vertexShader: `
      varying float vX;
      void main() { vX = uv.x; gl_Position = vec4(position.xy, 0., 1.); }
    `,
    fragmentShader: `
      uniform vec3 uLeft, uRight;
      varying float vX;
      void main() { gl_FragColor = vec4(mix(uLeft, uRight, vX), 1.); }
    `,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), material);
  quad.frustumCulled = false;
  const scene = new Scene();
  scene.add(quad);

  const renderer = new TownRenderer({
    canvas,
    view: document.createElement('div'),
    scene,
    camera: new PerspectiveCamera(),
    update: () => undefined,
  });

  return {
    draw(settings, frame) {
      renderer.post.apply({ ...DEFAULT_POST, ...settings });
      renderer.render(0, frame);
      return readPixels(canvas);
    },
  };
}
