uniform sampler2D uDrops;
// How much water is on the glass, from 0 (none) to 1.
uniform float uAmt;
uniform float uT;
// Whole times the running drops scroll down the glass per loop.
uniform float uK;
// The light behind the glass, which the drops catch.
uniform vec3 uGlassLight;
uniform vec3 uFogColor;
varying vec2 vUv;
varying float vFog;

const vec3 CLEAR_GLASS = vec3(0.5, 0.56, 0.6) * 0.25;

void main() {
  vec4 still = texture2D(uDrops, vUv * vec2(3., 1.5));
  vec4 running = texture2D(uDrops, vUv * vec2(2.2, 1.1) + vec2(0.37, fract(uT * uK)));
  float drops = clamp(still.a * 0.7 + running.a * 0.55, 0., 1.) * uAmt;
  float alpha = 0.06 + drops * 0.75;
  vec3 color = mix(CLEAR_GLASS, uGlassLight, drops);
  gl_FragColor = vec4(mix(color, uFogColor, vFog * 0.3), alpha);
}
