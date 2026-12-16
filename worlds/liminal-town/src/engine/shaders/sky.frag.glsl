uniform vec3 uFogColor;
uniform vec3 uSky;
varying vec3 vDirection;

void main() {
  float height = clamp(vDirection.y, 0., 1.);
  gl_FragColor = vec4(mix(uFogColor, uSky, smoothstep(0.02, 0.5, height)), 1.);
}
