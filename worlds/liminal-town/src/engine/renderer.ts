import {
  ColorManagement,
  LinearSRGBColorSpace,
  NearestFilter,
  WebGLRenderTarget,
  WebGLRenderer,
  type PerspectiveCamera,
  type Scene,
} from 'three';
import { topDownCamera, type MapArea } from './map-camera';
import type { Picture } from './png';
import { PostPass } from './post';
import { psxGlobals } from './psx-material';

// Colours are plain display values, as on the PS1. This has to be set before any colour is
// made, so main.ts imports this file first.
ColorManagement.enabled = false;

/** Each height, and its 16:9 width, scales up to 1080 and 2160 by a whole number. */
export const RENDER_HEIGHTS = [216, 270, 360, 540] as const;
export type RenderHeight = (typeof RENDER_HEIGHTS)[number];

export const DEFAULT_RENDER_HEIGHT: RenderHeight = 270;

export interface Size {
  width: number;
  height: number;
}

export function renderSize(height: RenderHeight): Size {
  return { width: (height * 16) / 9, height };
}

/**
 * Finds the CSS size that fits the picture inside `view`. It prefers a whole number of screen
 * pixels per picture pixel, unless that would make the picture much smaller. Screens can
 * have several real pixels per CSS pixel (`pixelRatio`), so it counts the real ones.
 */
export function fitSize(picture: Size, view: Size, pixelRatio: number): Size {
  let scale = Math.min(view.width / picture.width, view.height / picture.height) * pixelRatio;
  if (scale >= 2 && Math.floor(scale) / scale > 0.82) scale = Math.floor(scale);
  return {
    width: Math.floor(picture.width * scale) / pixelRatio,
    height: Math.floor(picture.height * scale) / pixelRatio,
  };
}

/** What the last picture cost the graphics card: the performance HUD and the tests read it. */
export interface DrawStats {
  /** Draw calls for the town alone. The post pass's one call isn't counted. */
  calls: number;
  triangles: number;
}

export interface TownRendererOptions {
  canvas: HTMLCanvasElement;
  /** The element the canvas is sized to fit inside. */
  view: HTMLElement;
  scene: Scene;
  camera: PerspectiveCamera;
  /** Sets up everything that changes over the loop, just before each frame is drawn. */
  update: (t01: number, frame: number) => void;
}

/** Draws the scene small, then runs the post pass onto a canvas of the same small size. */
export class TownRenderer {
  readonly post: PostPass;
  /** Updated by every `render`. */
  readonly stats: DrawStats = { calls: 0, triangles: 0 };
  private readonly options: TownRendererOptions;
  private readonly webgl: WebGLRenderer;
  private readonly target: WebGLRenderTarget;
  private size = renderSize(DEFAULT_RENDER_HEIGHT);
  /** Made the first time the town map opens. */
  private mapTarget: WebGLRenderTarget | undefined;

  constructor(options: TownRendererOptions) {
    this.options = options;
    this.webgl = new WebGLRenderer({
      canvas: options.canvas,
      antialias: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.webgl.setPixelRatio(1);
    this.webgl.outputColorSpace = LinearSRGBColorSpace;

    this.target = new WebGLRenderTarget(this.size.width, this.size.height, {
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: true,
    });
    this.post = new PostPass(this.target.texture);

    this.setRenderHeight(DEFAULT_RENDER_HEIGHT);
    watchSize(options.view, () => this.fit());
  }

  /** Resizing clears the canvas, so call `render` afterwards. */
  setRenderHeight(height: RenderHeight): void {
    this.size = renderSize(height);
    this.target.setSize(this.size.width, this.size.height);
    this.webgl.setSize(this.size.width, this.size.height, false);
    this.fit();
  }

  /** Sets everything for this point in the loop without drawing. `render` does this first. */
  prepare(t01: number, frame: number): void {
    psxGlobals.uRes.value.set(this.size.width, this.size.height);
    psxGlobals.uT.value = t01;
    this.options.update(t01, frame);
  }

  render(t01: number, frame: number): void {
    const { scene, camera } = this.options;
    this.prepare(t01, frame);
    this.webgl.setRenderTarget(this.target);
    this.webgl.render(scene, camera);
    // The post pass renders next, which would reset the counts to its own single call.
    const { render } = this.webgl.info;
    this.stats.calls = render.calls;
    this.stats.triangles = render.triangles;
    this.post.render(this.webgl, frame);
  }

  /** What the last `render` drew, as WebGL reads it. Call it straight after rendering. */
  read(): Picture {
    const { width, height } = this.size;
    const pixels = new Uint8Array(width * height * 4);
    const gl = this.webgl.getContext();
    this.webgl.setRenderTarget(null);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return { width, height, pixels };
  }

  /**
   * The town from straight above, for the map (step 7.4), to a picture of its own: the preview
   * on the canvas stays as it is. Call `prepare` first. There's no fog and nothing wobbles,
   * until the next `prepare` sets both again.
   */
  readFromAbove(area: MapArea, { width, height }: Size): Picture {
    this.mapTarget ??= new WebGLRenderTarget(width, height, { minFilter: NearestFilter, magFilter: NearestFilter });
    this.mapTarget.setSize(width, height);
    psxGlobals.uFogDensity.value = 0;
    psxGlobals.uSnap.value = 0;
    psxGlobals.uAffine.value = 0;
    psxGlobals.uRes.value.set(width, height);
    this.webgl.setRenderTarget(this.mapTarget);
    this.webgl.render(this.options.scene, topDownCamera(area));
    const pixels = new Uint8Array(width * height * 4);
    this.webgl.readRenderTargetPixels(this.mapTarget, 0, 0, width, height, pixels);
    this.webgl.setRenderTarget(null);
    return { width, height, pixels };
  }

  private fit(): void {
    const { canvas, view } = this.options;
    const available = { width: view.clientWidth, height: view.clientHeight };
    const fitted = fitSize(this.size, available, window.devicePixelRatio);
    canvas.style.width = `${fitted.width}px`;
    canvas.style.height = `${fitted.height}px`;
  }
}

/**
 * Calls `onChange` when the view's size changes or the window moves to a screen with a
 * different pixel ratio. Chrome can watch real screen pixels, which catches both at once.
 * Safari can't, and throws if asked, so there it watches the size and the ratio separately.
 */
function watchSize(view: HTMLElement, onChange: () => void): void {
  const observer = new ResizeObserver(onChange);
  try {
    observer.observe(view, { box: 'device-pixel-content-box' });
    return;
  } catch {
    observer.observe(view);
  }
  const watchRatio = (): void => {
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        onChange();
        watchRatio();
      },
      { once: true },
    );
  };
  watchRatio();
}
