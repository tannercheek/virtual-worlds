// Across and along the box, where in its fall the drop starts, and which of the two speeds.
attribute vec4 aSeed;
// 0 for the head of the streak, 1 for its tail.
attribute float aEnd;
// The whole number of falls per loop for the slower drops. The rest fall once more.
uniform float uN;
// The streak's length in metres.
uniform float uLen;
varying vec3 vColor;
varying float vFog;

void main() {
  float falls = uN + aSeed.w;
  float s = fallPhase(falls, aSeed.z);
  float x = wrapAround(aSeed.x, uCenter.x, uBox.x);
  float z = wrapAround(aSeed.y, uCenter.z, uBox.z);
  // The wind slants the whole fall. Starting half a slant upwind keeps the drops centred.
  vec3 fall = vec3(uWindX * uBox.y * 0.3, -uBox.y, 0.);
  vec3 head = vec3(x - fall.x * 0.5, uBox.y, z) + s * fall;
  vec3 tail = head - normalize(fall) * uLen;
  vec3 point = aEnd > 0.5 ? tail : head;

  // Nearly invisible in the dark, bright where it crosses a pool of light.
  vec3 light = uAmbient * 0.9 + uSunCol * 0.3 + uFlashLight * 0.9 + outdoorLight(point) * 1.6;
  vColor = vec3(0.6, 0.63, 0.68) * light + uFogColor * 0.35;
  vec4 view = viewMatrix * vec4(point, 1.);
  vFog = fogAmount(length(view.xyz), 1., point);
  // A drop touching shelter is hidden whole. Hiding one end alone would leave a streak
  // stretching off towards the middle of the screen.
  gl_Position = isDry(head) || isDry(tail) ? HIDDEN : psxSnap(projectionMatrix * view);
}
