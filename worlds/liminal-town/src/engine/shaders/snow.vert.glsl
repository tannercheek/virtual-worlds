// Across and along the box, where in its fall the flake starts, then its speed and height.
attribute vec4 aSeed;
// How far a flake that falls once per loop falls.
uniform float uDist;
// Whole times per loop each flake sways from side to side.
uniform float uK;
varying vec3 vColor;
varying float vFog, vAlpha;

void main() {
  // Each flake lives one fall, once or twice per loop, so all flakes fall at the same speed.
  float falls = 1. + floor(aSeed.w * 2.);
  float s = fallPhase(falls, aSeed.z);
  float dist = uDist / falls;
  float top = mix(dist, uBox.y, fract(aSeed.w * 7.31));
  float swing = loopAngle(uK);
  float x = wrapAround(aSeed.x, uCenter.x, uBox.x) + sin(swing + aSeed.z * 6.2831) * 0.35
    + uWindX * s * dist * 0.6;
  float z = wrapAround(aSeed.y, uCenter.z, uBox.z) + cos(swing + aSeed.w * 6.2831) * 0.25;
  vec3 point = vec3(x, top - s * dist, z);
  // Fades in and out, so no flake pops into being or vanishes.
  vAlpha = smoothstep(0., 0.12, s) * smoothstep(1., 0.88, s);

  // Lit orange under sodium lamps.
  vec3 light = uAmbient * 1.1 + uSunCol * 0.4 + uFlashLight * 0.9 + outdoorLight(point) * 1.5;
  vColor = vec3(0.92, 0.94, 0.98) * light + uFogColor * 0.25;
  vec4 view = viewMatrix * vec4(point, 1.);
  vFog = fogAmount(length(view.xyz), 1., point);
  // Square flakes of 1 to 4 pixels, bigger near the camera.
  gl_PointSize = clamp(uRes.y * 0.012 / max(-view.z, 0.1), 1., 4.);
  gl_Position = isDry(point) ? HIDDEN : psxSnap(projectionMatrix * view);
}
