uniform vec3 uColor;
varying float vFog;
varying vec3 vWorld;

void main() {
  gl_FragColor = vec4(mix(uColor, fogTarget(vWorld, vFog, 0.), vFog), 1.);
}
