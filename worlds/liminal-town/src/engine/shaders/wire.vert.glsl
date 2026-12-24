// How much this point sags: 0 at a pole, 1 mid-span. Only sagging wire swings.
attribute float aSag;
varying float vFog;
varying vec3 vWorld;

void main() {
  vec3 p = position;
  p.z += sin(loopAngle(uWindK.x) + p.x * 0.08) * uWind * 0.18 * aSag;
  vec4 view = modelViewMatrix * vec4(p, 1.);
  vWorld = (modelMatrix * vec4(p, 1.)).xyz;
  vFog = fogAmount(length(view.xyz), 1., vWorld);
  gl_Position = psxSnap(projectionMatrix * view);
}
