uniform sampler2D uMap;
uniform vec3 uColor, uEmissive;
uniform float uInterior;
uniform float uAffine, uAlphaTest, uWet, uWetable, uSnowCover;

varying vec2 vUv;
varying vec3 vAff;
varying vec3 vLight, vSpec;
varying float vFog, vUp;
varying vec3 vWorld;

#ifdef WINDOWS
varying vec3 vEm;
#endif

#ifdef USE_COLOR
varying vec3 vTint;
#endif

const vec3 SNOW = vec3(0.86, 0.88, 0.92);
const vec3 DARK_GLASS = vec3(0.05, 0.055, 0.07);

void main() {
  vec2 uv = mix(vUv, vAff.xy / vAff.z, uAffine);
  vec4 texel = texture2D(uMap, uv);
  if (texel.a < uAlphaTest) discard;

  vec3 base = texel.rgb * uColor;
  #ifdef USE_COLOR
  base *= vTint;
  #endif
  base *= 1. - 0.45 * uWet * uWetable;
  base = mix(base, SNOW, uSnowCover * smoothstep(0.55, 0.9, vUp));

  #ifdef WINDOWS
  // In window textures, half-transparent pixels are glass and solid ones are the frame.
  float isGlass = step(texel.a, 0.75);
  vec3 glass = (DARK_GLASS + uFogColor * 0.18) * (vLight * 0.6 + 0.4) + texel.rgb * vEm;
  vec3 color = mix(base * vLight, glass, isGlass);
  #else
  vec3 color = base * vLight + vSpec + texel.rgb * uEmissive;
  #endif

  gl_FragColor = vec4(mix(color, fogTarget(vWorld, vFog, uInterior), vFog), 1.);
}
