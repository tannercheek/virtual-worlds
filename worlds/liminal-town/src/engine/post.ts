import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  type WebGLRenderer,
} from 'three';
import fragmentShader from './shaders/post.frag.glsl?raw';
import vertexShader from './shaders/post.vert.glsl?raw';

export interface PostSettings {
  bits: number;
  dither: number;
  grain: number;
  vignette: number;
  sat: number;
  contrast: number;
  bright: number;
  lift: number;
}

export const DEFAULT_POST: Readonly<PostSettings> = {
  bits: 5,
  dither: 0.8,
  grain: 0.05,
  vignette: 0.5,
  sat: 0.85,
  contrast: 1.05,
  bright: 0,
  lift: 0,
};

// Keeps the numbers going into the grain hash small. Past this, float precision shows patterns.
const GRAIN_SEEDS = 997;

/** Grades, dithers and quantises the low-res picture onto the canvas. */
export class PostPass {
  private readonly uniforms;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);

  constructor(source: Texture) {
    this.uniforms = {
      tD: { value: source },
      uBits: { value: 0 },
      uDither: { value: 0 },
      uGrain: { value: 0 },
      uVig: { value: 0 },
      uSat: { value: 0 },
      uCon: { value: 0 },
      uBri: { value: 0 },
      uLift: { value: 0 },
      uSeed: { value: 0 },
    };
    this.apply(DEFAULT_POST);

    const material = new ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader,
      fragmentShader,
    });
    this.scene.add(new Mesh(new PlaneGeometry(2, 2), material));
  }

  apply(settings: Readonly<PostSettings>): void {
    this.uniforms.uBits.value = settings.bits;
    this.uniforms.uDither.value = settings.dither;
    this.uniforms.uGrain.value = settings.grain;
    this.uniforms.uVig.value = settings.vignette;
    this.uniforms.uSat.value = settings.sat;
    this.uniforms.uCon.value = settings.contrast;
    this.uniforms.uBri.value = settings.bright;
    this.uniforms.uLift.value = settings.lift;
  }

  render(renderer: WebGLRenderer, frame: number): void {
    this.uniforms.uSeed.value = frame % GRAIN_SEEDS;
    renderer.setRenderTarget(null);
    renderer.render(this.scene, this.camera);
  }
}
