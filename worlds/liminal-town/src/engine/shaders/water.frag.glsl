// Still water (SPEC §6.8): a deep dark tone that mirrors the sky and the far land more and more
// towards the horizon, ripples that scroll a whole tile per loop, the lamps' streaks broken up
// by them, and rings where rain lands. Everything moving repeats a whole number of times per
// loop, and takes the fraction of uT × that number first, so the loop's end matches its start.
uniform float uT, uAffine;
uniform sampler2D uRipples;
uniform vec3 uSkyColor, uDeep;
// Whole tiles the ripples scroll per loop, and whole drops per loop on each spot of water.
uniform float uRippleK, uRingK;
uniform float uRain, uRough;
// The outdoor lights, for their mirror images.
uniform vec3 uLPos[MAX_OUT], uLCol[MAX_OUT];
uniform float uLRange[MAX_OUT];

varying vec3 vWorld;
varying vec2 vUv;
varying vec3 vAff;
varying vec3 vLight, vPool;
varying float vFog;

// Metres per tile for the two ripple layers, which cross at a right angle.
const float TILE_A = 3.2;
const float TILE_B = 5.12;
// Each spot of water this wide gets one raindrop at a time; the rings are drawn in squares
// this big, as if they were a texture.
const float RAIN_SPOT = 0.7;
const float RING_TEXEL = 0.05;

// Each lamp's mirror image, seen along `bounce` from `point`. A lamp is a small bright thing,
// so only rays that nearly meet it catch it, a little more readily up and down than across:
// with the ripples tilting each texel's ray, that draws the long broken streak a lamp leaves
// on water. Its image shows further off than its light reaches, but not across a whole lake.
vec3 lampImages(vec3 point, vec3 bounce) {
  vec3 side = normalize(vec3(-bounce.z, 0., bounce.x) + vec3(1e-5, 0., 0.));
  float width = 0.03 + 0.03 * uRough;
  float reach = 0.16 + 0.24 * uRough;
  vec3 images = vec3(0.);
  for (int i = 0; i < MAX_OUT; i++) {
    vec3 offset = uLPos[i] - point;
    float dist = length(offset);
    float seen = clamp(1. - dist / (uLRange[i] * 2.5), 0., 1.);
    if (seen <= 0.) continue;
    vec3 toLight = offset / max(dist, 1e-3);
    float across = dot(toLight, side);
    float along = toLight.y - bounce.y;
    float ahead = step(0., dot(toLight, bounce));
    // The fog between the water and the lamp dims its image, as it dims the lamp.
    float through = exp(-uFogDensity * uFogDensity * dist * dist);
    images += uLCol[i] * seen * seen * ahead * through *
      exp(-across * across / (width * width) - along * along / (reach * reach));
  }
  return images;
}

float waterHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

// The rain's rings: which way each one tilts the water (x, y), and how much ring there is (z).
// Two layers of spots, offset by half a spot, so the drops don't land on a grid.
vec3 rainRings(vec2 at) {
  vec3 total = vec3(0.);
  if (uRain <= 0.) return total;
  vec2 texel = (floor(at / RING_TEXEL) + 0.5) * RING_TEXEL;
  for (int layer = 0; layer < 2; layer++) {
    vec2 spot = texel / RAIN_SPOT + vec2(0.5) * float(layer);
    vec2 cell = floor(spot);
    vec2 seed = cell + vec2(31.7, 17.3) * float(layer);
    if (waterHash(seed) > uRain) continue;
    vec2 centre = 0.5 + (vec2(waterHash(seed + 1.3), waterHash(seed + 2.9)) - 0.5) * 0.36;
    float age = fract(fract(uT * (uRingK + float(layer))) + waterHash(seed + 4.1));
    // Each ring lasts most of its turn, then the spot is still until the next drop.
    float life = age / 0.75;
    if (life >= 1.) continue;
    vec2 offset = fract(spot) - centre;
    float dist = length(offset);
    float ring = (1. - smoothstep(0.03, 0.08, abs(dist - (0.04 + life * 0.28)))) * (1. - life);
    total += vec3(offset / max(dist, 1e-3) * ring, ring);
  }
  return total;
}

void main() {
  vec2 uv = mix(vUv, vAff.xy / vAff.z, uAffine);
  float drift = fract(uT * uRippleK);
  vec4 a = texture2D(uRipples, uv / TILE_A + vec2(drift, 0.));
  vec4 b = texture2D(uRipples, vec2(uv.y, -uv.x) / TILE_B + vec2(0., drift));
  vec2 tilt = (a.rg * 2. - 1.) + (b.gr * 2. - 1.) * 0.7;
  // Barely any slope: at the low angles water is seen from, a little goes a long way.
  tilt *= 0.012 + 0.03 * uRough;

  vec3 toPoint = vWorld - cameraPosition;
  float camDist = length(toPoint);
  toPoint /= max(camDist, 1e-3);
  // Rings are too small to see far off, where they'd only sparkle.
  vec3 rings = rainRings(uv) * (1. - smoothstep(10., 28., camDist));
  tilt += rings.xy * 0.08;

  vec3 normal = normalize(vec3(-tilt.x, 1., -tilt.y));
  vec3 bounce = reflect(toPoint, normal);
  // Ripples can't show what's under the horizon: it's the water itself.
  bounce = normalize(vec3(bounce.x, max(bounce.y, 0.002), bounce.z));
  vec3 sky = mix(uFogColor, uSkyColor, smoothstep(0.02, 0.5, bounce.y));
  // The clouds a flash shows are mirrored too, broken up by the ripples.
  sky = lightningSky(bounce, sky);
  vec2 mastAt;
  vec3 mirrored = farLandFrom(vWorld, bounce, sky, mastAt);

  // Water mirrors little when looked into and a lot when looked across.
  float facing = clamp(dot(-toPoint, normal), 0., 1.);
  float mirror = (0.02 + 0.98 * pow(1. - facing, 5.)) * 0.85;
  vec3 deep = uDeep * (vLight + vPool * 0.3);
  vec3 colour = mix(deep, mirrored * 0.8, mirror);

  // A lamp is far brighter than the sky, so its image shows even where the water mirrors
  // little. It never outshines the lamp itself.
  colour += min(lampImages(vWorld, bounce) * (0.45 + mirror), vec3(0.75));
  // Rings catch whatever light falls on them.
  colour += rings.z * 0.25 * (vPool * 0.5 + vLight * 0.3 + mirrored * 0.4);

  gl_FragColor = vec4(mix(colour, fogTarget(vWorld, vFog, 0.), vFog), 1.);
}
