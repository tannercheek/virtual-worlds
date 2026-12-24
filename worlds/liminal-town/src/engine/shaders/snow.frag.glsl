uniform vec3 uFogColor;
varying vec3 vColor;
varying float vFog, vAlpha;

void main() {
  gl_FragColor = vec4(mix(vColor, uFogColor, vFog), vAlpha * (1. - vFog * 0.5));
}
