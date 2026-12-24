varying vec2 vUv;
varying float vFog;

void main() {
  vUv = uv;
  vec4 view = modelViewMatrix * vec4(position, 1.);
  // Glass belongs to an interior, so it gets the interior's thinner fog.
  vFog = fogAmount(length(view.xyz), 0.22, (modelMatrix * vec4(position, 1.)).xyz);
  gl_Position = psxSnap(projectionMatrix * view);
}
