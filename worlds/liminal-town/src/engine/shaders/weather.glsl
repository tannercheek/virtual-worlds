// Shared by rain and snow, after common.glsl. MAX_DRY comes from weather.ts.

// The box of weather around the camera: centre (on the ground) and size.
uniform vec3 uCenter, uBox;
// The sheltered boxes nearest the camera. Unused slots are inside out, so nothing is in them.
uniform vec3 uDryMin[MAX_DRY], uDryMax[MAX_DRY];
// How far the wind pushes things sideways.
uniform float uWindX;
uniform vec3 uFogColor;

// Beyond the far plane, so the graphics card drops it.
const vec4 HIDDEN = vec4(0., 0., 2., 1.);

bool isDry(vec3 point) {
  for (int i = 0; i < MAX_DRY; i++) {
    if (all(greaterThan(point, uDryMin[i])) && all(lessThan(point, uDryMax[i]))) return true;
  }
  return false;
}

// Places a seeded particle in the box around the camera. As the camera moves, particles that
// fall behind reappear ahead, so there's always weather however far it flies.
float wrapAround(float seed, float center, float size) {
  return center + mod(seed * size - center, size) - size * 0.5;
}

// How far through its fall a particle is, from 0 to 1. It falls a whole number of times per
// loop. Taking the fraction before adding the seed makes t01 = 1 land exactly on t01 = 0.
float fallPhase(float falls, float seed) {
  return fract(fract(uT * falls) + seed);
}
