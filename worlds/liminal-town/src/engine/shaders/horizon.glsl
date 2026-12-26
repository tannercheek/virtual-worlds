// The far land (SPEC §6.6): the warm glow low on the horizon, mountains to the north, a
// treeline all round, the water tower and the radio mast. The sky draws it, and anything in
// the world as far off as it is (the forest at the world's edge) fades into it instead of
// into flat fog, so the forest joins the treeline. Nothing here moves.
uniform vec3 uFogColor;
uniform float uFogDensity;
uniform vec3 uHorizon;
uniform float uGlow;
// The way the glow is strongest, as a flat direction (x east, y south), already normalised.
uniform vec2 uGlowDir;
uniform vec2 uTower;
uniform vec2 uMast;

// Lightning (lightning.ts): how bright it is now, its colour, and the way it lies.
uniform float uFlash;
uniform vec3 uFlashColor, uFlashDir;

const float TAU = 6.2831853;

float skyHash(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }

// A ridge of `cells` random heights joined by smooth slopes, all the way round the compass.
// Whole cells only, so the last one meets the first and there's no seam behind you.
float ridge(float turn, float cells, float seed) {
  float at = fract(turn) * cells;
  float cell = floor(at);
  float next = mod(cell + 1., cells);
  return mix(skyHash(cell + seed), skyHash(next + seed), smoothstep(0., 1., fract(at)));
}

// A row of pointed pine tops, one to a cell, each its own height. Whole cells, as above.
float pineTops(float turn, float cells, float seed) {
  float at = fract(turn) * cells;
  return skyHash(floor(at) + seed) * (1. - abs(fract(at) * 2. - 1.));
}

// Where this ray from `eye` crosses the upright plane through a far landmark, as sideways and
// upward metres from its foot. Seen from where the ray really starts, so it slides across the
// sky as you walk.
vec2 across(vec3 eye, vec3 dir, vec2 landmark, out float dist) {
  vec2 to = landmark - eye.xz;
  dist = length(to);
  vec2 ahead = to / dist;
  float along = dot(dir.xz, ahead);
  if (along < 0.02) return vec2(1e5);
  float k = dist / along;
  return vec2(dot(dir.xz, vec2(-ahead.y, ahead.x)) * k, eye.y + dir.y * k);
}

float inBox(vec2 p, vec2 low, vec2 high) {
  return step(low.x, p.x) * step(p.x, high.x) * step(low.y, p.y) * step(p.y, high.y);
}

// The water tower, drawn a little fatter than life so it survives at this resolution.
float towerShape(vec2 p) {
  float legs = inBox(vec2(abs(p.x), p.y), vec2(2.4, 0.), vec2(3.9, 20.2));
  float braces = inBox(p, vec2(-3.9, 9.6), vec2(3.9, 10.4));
  float tank = inBox(p, vec2(-4.1, 20.05), vec2(4.1, 25.05));
  float roof = step(abs(p.x), (26.65 - p.y) * 2.6) * step(25.05, p.y) * step(p.y, 26.65);
  return max(max(legs, braces), max(tank, roof));
}

// The radio mast: a thin tapering lattice, thicker than life for the same reason.
float mastShape(vec2 p) {
  float width = mix(5., 3.2, clamp(p.y / 70., 0., 1.));
  return step(abs(p.x), width * 0.5) * step(0., p.y) * step(p.y, 70.);
}

// The glow's strength in this direction: a low band, a little all round and most on its side.
// Never below the horizon, and nothing above about 23°, so the sky overhead is untouched.
float glowAmount(vec3 dir) {
  float up = clamp(dir.y, 0., 1.);
  vec2 heading = normalize(dir.xz + 1e-5);
  float towards = 0.5 + 0.5 * dot(heading, uGlowDir);
  float side = mix(0.3, 1., towards * towards);
  float band = exp(-up * up / (2. * 0.09 * 0.09)) * (1. - smoothstep(0.25, 0.4, up));
  return clamp(uGlow * side * band * step(0., dir.y), 0., 1.);
}

// How much of the far land the fog lets through: all of it at 0.03 (overcast, the clearest
// mood), none by 0.085 (white fog). Eased, so it thins slowly at first.
float farLandShade() {
  return 1. - smoothstep(0.03, 0.085, uFogDensity);
}

// Soft blotches between 0 and 1, for clouds.
float blotches(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = smoothstep(0., 1., p - cell);
  float at = cell.x + cell.y * 57.;
  return mix(mix(skyHash(at), skyHash(at + 1.), f.x), mix(skyHash(at + 57.), skyHash(at + 58.), f.x), f.y);
}

// The sky with lightning behind its clouds. They're there only while it flashes: dark shapes
// against the light, spread flat overhead so they crowd together towards the horizon. Low down
// it leaves the sky as it was, which there is the fog, already lit.
vec3 lightningSky(vec3 dir, vec3 sky) {
  if (uFlash <= 0. || dir.y <= 0.) return sky;
  vec2 overhead = dir.xz / (dir.y + 0.18) * 1.6;
  float cover = blotches(overhead + 40.) * 0.55 + blotches(overhead * 2.3 + 90.) * 0.3 +
    blotches(overhead * 5.1 + 140.) * 0.15;
  float cloud = smoothstep(0.38, 0.62, cover);
  // Thick fog hides the clouds, as it hides the far land, and only glows.
  float gaps = mix(0.45, mix(1., 0.22, cloud), farLandShade());
  // Brightest low on the side the lightning is, and a little everywhere.
  float near = 0.5 + 0.5 * dot(dir, normalize(vec3(uFlashDir.x, 0.22, uFlashDir.z)));
  float light = (0.3 + 0.7 * near * near * near) * gaps * smoothstep(0.02, 0.2, dir.y);
  return mix(sky, uFlashColor, clamp(uFlash * light, 0., 1.));
}

// What lies far off along a ray from `eye`, over `behind` (the sky, or the fog). `mastAt`
// gives where the ray passes the mast, for its beacon. Water looks from its own surface, for
// the far land's mirror image.
vec3 farLandFrom(vec3 eye, vec3 dir, vec3 behind, out vec2 mastAt) {
  float glow = glowAmount(dir);
  vec3 colour = mix(behind, uHorizon, glow);
  mastAt = vec2(1e5);
  if (dir.y < 0.) return colour;

  // Only a little darker than the fog, and gone in thick fog: fog that hides a house 30 m off
  // hides the mountains too, and far pines lost in it would stand pale against them.
  float shade = farLandShade();
  vec3 dark = mix(uFogColor, vec3(0.), 0.2 * shade);
  vec3 haze = mix(uFogColor, vec3(0.), 0.09 * shade);
  // The nearest things out there (the treeline, the tower, the mast) are the darkest.
  vec3 darkest = mix(uFogColor, vec3(0.), 0.28 * shade);
  // The glow burns through their edges a little, as it does on a hazy evening.
  vec3 rim = uHorizon * glow * 0.3 * shade;

  float up = dir.y;
  float turn = atan(dir.x, -dir.z) / TAU;
  float north = pow(0.5 + 0.5 * cos(turn * TAU), 2.2);
  float farRange = 0.012 + 0.085 * north * (0.35 + 0.65 * ridge(turn, 24., 3.));
  float nearRange = 0.008 + 0.058 * north * (0.25 + 0.75 * ridge(turn, 37., 11.));
  // Two rows of pines of different spacing, so the tops never look stamped, on a rolling base.
  float trees = 0.006 + 0.01 * ridge(turn, 53., 41.) +
    0.022 * max(pineTops(turn, 300., 29.), 0.8 * pineTops(turn, 190., 61.));
  if (up < farRange) colour = haze + rim * 0.5;
  if (up < nearRange) colour = mix(haze, dark, 0.6) + rim * 0.7;
  // The treeline's foot stands in low haze, so only the pine tops are dark. Seen through a gap
  // between nearer trees the fog has taken (down a road out of town), it shows as far tree tops
  // rising out of the mist, not as a dark slab.
  if (up < trees) return mix(haze, darkest, smoothstep(0.004, 0.024, up)) + rim;

  // The tower and the mast stand in front of the haze but behind the trees, as in the world.
  float towerDist;
  vec2 onTower = across(eye, dir, uTower, towerDist);
  // Close up the real thing would be needed, so it fades away inside about 100 m.
  float tower = smoothstep(80., 140., towerDist) * towerShape(onTower);
  float mastDist;
  mastAt = across(eye, dir, uMast, mastDist);
  return mix(colour, darkest, max(tower, mastShape(mastAt)));
}

// The same, seen from the camera.
vec3 farLand(vec3 dir, vec3 behind, out vec2 mastAt) {
  return farLandFrom(cameraPosition, dir, behind, mastAt);
}

// What something at `world` fades into, given how much of it the fog takes. Only things as far
// off as the far land (from about 200 m; it stands at 250 m and beyond), and only once the fog
// has all but taken them (outdoors), fade into it, so the forest at the world's edge joins the
// treeline. Anything nearer keeps plain fog: a house in front of the mountains hides them,
// however thick the fog.
vec3 fogTarget(vec3 world, float fog, float interior) {
  vec3 offset = world - cameraPosition;
  float lost = smoothstep(0.9, 0.995, fog) * smoothstep(190., 250., length(offset)) * (1. - interior);
  if (lost <= 0.) return uFogColor;
  vec2 mastAt;
  return mix(uFogColor, farLand(normalize(offset), uFogColor, mastAt), lost);
}
