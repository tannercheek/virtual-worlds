// Shared by the PSX shaders. MAX_OUT and MAX_IN come from psx-material.ts.

uniform vec2 uRes;
uniform float uSnap;

uniform float uFogDensity, uIntFog;
// Ground mist: how thick it is at the ground, and the height over which it thins out.
uniform float uMist, uMistHeight;

uniform vec3 uAmbient, uSunDir, uSunCol;
uniform vec3 uLPos[MAX_OUT], uLCol[MAX_OUT];
uniform float uLRange[MAX_OUT];
uniform vec3 uIPos[MAX_IN], uICol[MAX_IN];
uniform float uIRange[MAX_IN];

// Lightning: the light it throws on the town, and the way it comes from. Black between flashes.
uniform vec3 uFlashLight, uFlashDir;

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

// The same, plus ground mist (SPEC §6.7): thickest at the ground, thinning with height. It
// adds up the mist along the line from the camera to `point`, so a low, distant thing sinks
// into it while a high one doesn't. Same density per height for every surface, so a seam in
// the loop is impossible: nothing here moves.
float fogAmount(float dist, float densityScale, vec3 point) {
  float distant = fogAmount(dist, densityScale);
  if (uMist <= 0.) return distant;
  float low = max(cameraPosition.y, 0.);
  float high = max(point.y, 0.);
  float rise = high - low;
  // How much of the mist's full thickness the line passes through, on average.
  float share = abs(rise) < 1e-3
    ? exp(-low / uMistHeight)
    : uMistHeight * (exp(-low / uMistHeight) - exp(-high / uMistHeight)) / rise;
  float mist = 1. - exp(-uMist * 0.08 * densityScale * dist * share);
  return 1. - (1. - distant) * (1. - mist);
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

// All the outdoor light reaching a point, from every direction: for things too small to face
// anywhere, like raindrops and snowflakes.
vec3 outdoorLight(vec3 point) {
  vec3 light = vec3(0.);
  for (int i = 0; i < MAX_OUT; i++) light += uLCol[i] * falloff(length(uLPos[i] - point), uLRange[i]);
  return light;
}
