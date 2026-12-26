uniform float uLeak, uInterior, uSway, uWetable, uTwoSided, uUnlit, uWet;
uniform vec2 uTile;

#ifdef SWAY_BASE
// Trees merged into one mesh stand on different ground: each corner carries the height of its
// own tree's foot, which the wind bends it from.
attribute float aBase;
#endif

#ifdef RESTING
// Where breathing in, and shifting weight, take each corner (step 7.5b).
attribute vec3 aBreath, aSwing, aSettle;
uniform vec3 uResting;
#endif

#ifdef WINDOWS
// The colour of the lit window, then a random number that decides when it's lit.
attribute vec4 aWin;
uniform float uLitFrac;
varying vec3 vEm;
#endif

#ifdef USE_COLOR
varying vec3 vTint;
#endif

varying vec2 vUv;
varying vec3 vAff;
varying vec3 vLight, vSpec;
varying float vFog, vUp;
varying vec3 vWorld;

// How directly a surface faces a light. Thin two-sided things, like leaves, are lit from both
// sides. Everything gets a little light, so shapes still read when they face away.
float facing(vec3 normal, vec3 toLight) {
  float amount = dot(normal, toLight);
  return uTwoSided > 0.5 ? abs(amount) * 0.75 + 0.25 : max(amount * 0.9 + 0.1, 0.);
}

// Bends more with height, so trunks stay planted. Position offsets the phase, so trees don't
// all move together.
vec3 sway(vec3 world, float height) {
  float phase = world.x * 0.37 + world.z * 0.23;
  float slow = loopAngle(uWindK.x);
  float fast = loopAngle(uWindK.y);
  float side = sin(slow + phase) * 0.65 + sin(fast + phase * 1.9) * 0.35;
  float depth = cos(slow + phase * 1.3);
  float reach = uWind * uSway * height * 0.045;
  return vec3(side * reach, -abs(side) * reach * 0.12, depth * reach * 0.5);
}

void main() {
  vec3 place = position;
  #ifdef RESTING
  place += aBreath * uResting.x + aSwing * uResting.y + aSettle * uResting.z;
  #endif
  vec4 world = modelMatrix * vec4(place, 1.);
  #ifdef SWAY_BASE
  float height = position.y - aBase;
  #else
  float height = position.y;
  #endif
  if (uSway > 0.) world.xyz += sway(world.xyz, max(height, 0.));

  vec3 worldNormal = normalize(mat3(modelMatrix) * normal);
  vec3 toCamera = normalize(cameraPosition - world.xyz);

  vLight = vec3(1.);
  vSpec = vec3(0.);
  if (uUnlit < 0.5) {
    vLight = uAmbient + uSunCol * facing(worldNormal, uSunDir);

    float shine = uWet * uWetable;
    float outdoorShare = mix(1., uLeak, uInterior);
    // Lightning comes from the whole sky, but most from its own side. Little gets indoors.
    vLight += uFlashLight * (0.35 + 0.65 * facing(worldNormal, uFlashDir)) * outdoorShare;
    for (int i = 0; i < MAX_OUT; i++) {
      vec3 offset = uLPos[i] - world.xyz;
      float dist = length(offset);
      float strength = falloff(dist, uLRange[i]);
      if (strength <= 0.) continue;
      vec3 toLight = offset / max(dist, 1e-3);
      vLight += uLCol[i] * strength * facing(worldNormal, toLight) * outdoorShare;
      if (shine > 0.) {
        vec3 halfway = normalize(toLight + toCamera);
        float highlight = pow(max(dot(worldNormal, halfway), 0.), 18.);
        vSpec += uLCol[i] * strength * highlight * shine * 1.6;
      }
    }

    if (uInterior > 0.5) {
      for (int i = 0; i < MAX_IN; i++) {
        vec3 offset = uIPos[i] - world.xyz;
        float dist = length(offset);
        float strength = falloff(dist, uIRange[i]);
        vLight += uICol[i] * strength * facing(worldNormal, offset / max(dist, 1e-3));
      }
    }
  }

  // How much a surface faces up, which is where snow settles. Never indoors.
  vUp = max(worldNormal.y, 0.) * (1. - uInterior);

  vWorld = world.xyz;
  vec4 view = viewMatrix * world;
  vFog = fogAmount(length(view.xyz), mix(1., uIntFog, uInterior), world.xyz);

  vec4 clip = psxSnap(projectionMatrix * view);
  vUv = uv / uTile;
  // Undoes the graphics card's perspective correction, for the PS1's warped textures.
  vAff = vec3(vUv * clip.w, clip.w);
  #ifdef WINDOWS
  vEm = aWin.rgb * step(aWin.w, uLitFrac);
  #endif
  #ifdef USE_COLOR
  vTint = color.rgb;
  #endif
  gl_Position = clip;
}
