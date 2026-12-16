// Shared by the PSX shaders. MAX_OUT and MAX_IN come from psx-material.ts.

uniform vec2 uRes;
uniform float uSnap;

uniform float uFogDensity, uIntFog;

uniform vec3 uAmbient, uSunDir, uSunCol;
uniform vec3 uLPos[MAX_OUT], uLCol[MAX_OUT];
uniform float uLRange[MAX_OUT];
uniform vec3 uIPos[MAX_IN], uICol[MAX_IN];
uniform float uIRange[MAX_IN];

uniform float uT, uWind;
uniform vec2 uWindK;

// The PS1 wobble: moves each corner to the nearest point on a coarse screen grid.
vec4 psxSnap(vec4 clip) {
  if (uSnap > 0.) {
    vec2 grid = uRes * 0.5 / uSnap;
    clip.xy = floor(clip.xy / clip.w * grid + 0.5) / grid * clip.w;
  }
  return clip;
}

float fogAmount(float dist, float densityScale) {
  float density = uFogDensity * densityScale;
  return 1. - exp(-density * density * dist * dist);
}

// Fades a light out to nothing at its range.
float falloff(float dist, float range) {
  float amount = clamp(1. - dist / range, 0., 1.);
  return amount * amount;
}

// The angle of something that repeats `cycles` times per loop. With whole cycles, taking the
// fraction first makes the end of the loop exactly match the start, with no rounding error.
float loopAngle(float cycles) {
  return 6.2831853 * fract(uT * cycles);
}
