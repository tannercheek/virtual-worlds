import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry, type Camera } from 'three';
import { cycles } from './clock';
import { psxGlobals } from './psx-material';
import horizon from './shaders/horizon.glsl?raw';
import skyFragment from './shaders/sky.frag.glsl?raw';
import vertexShader from './shaders/sky.vert.glsl?raw';

/** The beacon on the radio mast (DESIGN §4: signal red). */
const BEACON_COLOR = '#ff2a1a';
/** About 0.5 Hz (DESIGN §13). */
const BEACON_RATE = 0.5;

export interface Sky {
  mesh: Mesh;
  color: Color;
  /** How many blinks the beacon makes in a loop of this many seconds. */
  setLoop: (seconds: number) => void;
  /** Keeps the sky centred on the camera, so the camera can never reach its edge. */
  follow: (camera: Camera) => void;
}

/**
 * The fog, the glow, the landmarks and the place in the loop are the PSX materials' own
 * shared values, not copies: the horizon always matches the fog, the fog fades into the same
 * far land the sky draws, and the beacon blinks in step with everything else.
 */
export function createSky(): Sky {
  const g = psxGlobals;
  const color = new Color();
  const beaconCycles = { value: 1 };
  const material = new ShaderMaterial({
    uniforms: {
      uFogColor: g.uFogColor,
      uFogDensity: g.uFogDensity,
      uHorizon: g.uHorizon,
      uGlow: g.uGlow,
      uGlowDir: g.uGlowDir,
      uTower: g.uTower,
      uMast: g.uMast,
      uFlash: g.uFlash,
      uFlashColor: g.uFlashColor,
      uFlashDir: g.uFlashDir,
      uT: g.uT,
      uSky: { value: color },
      uBeaconCycles: beaconCycles,
      uBeaconColor: { value: new Color(BEACON_COLOR) },
    },
    vertexShader,
    fragmentShader: horizon + skyFragment,
    side: BackSide,
    depthWrite: false,
  });
  const mesh = new Mesh(new SphereGeometry(300, 16, 8), material);
  // Drawn first and without depth, so everything else lands on top of it.
  mesh.renderOrder = -1;
  mesh.frustumCulled = false;

  return {
    mesh,
    color,
    setLoop: (seconds) => void (beaconCycles.value = cycles(seconds, BEACON_RATE)),
    follow: (camera) => mesh.position.copy(camera.position),
  };
}
