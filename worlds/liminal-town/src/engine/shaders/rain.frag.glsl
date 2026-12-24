uniform vec3 uFogColor;
uniform float uAlpha;
varying vec3 vColor;
varying float vFog;

void main() {
  gl_FragColor = vec4(mix(vColor, uFogColor, vFog), uAlpha * (1. - vFog * 0.6));
}
