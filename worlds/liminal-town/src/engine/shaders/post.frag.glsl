uniform sampler2D tD;
uniform float uBits, uDither, uGrain, uVig, uSat, uCon, uBri, uLift, uSeed;
varying vec2 vUv;

const float BAYER[16] = float[16](
  0., 8., 2., 10.,
  12., 4., 14., 6.,
  3., 11., 1., 9.,
  15., 7., 13., 5.
);

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec3 c = texture2D(tD, vUv).rgb;
  c = (c - 0.5) * uCon + 0.5 + uBri;
  float luma = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(luma), c, uSat);

  // Contrast can push dark pixels below zero, so they are clamped before being lifted. With no
  // lift the clamp must be skipped: it would change how grain lands on those pixels.
  if (uLift > 0.) c = uLift + max(c, 0.) * (1. - uLift);

  vec2 d = vUv - 0.5;
  c *= 1. - uVig * dot(d, d) * 1.8;
  c += (hash(floor(gl_FragCoord.xy) + uSeed * 13.17) - 0.5) * uGrain;

  float levels = pow(2., uBits) - 1.;
  ivec2 cell = ivec2(mod(gl_FragCoord.xy, 4.));
  float bayer = (BAYER[cell.y * 4 + cell.x] / 16. - 0.47) * uDither;
  c = floor(clamp(c, 0., 1.) * levels + 0.5 + bayer) / levels;
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}
