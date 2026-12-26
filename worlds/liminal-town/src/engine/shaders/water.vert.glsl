// Still water (SPEC §6.8). Light falling on the water stays per corner, as on every PSX
// surface. What the water mirrors (the sky, the far land, the lamps) is worked out per pixel
// in the fragment stage, from the ripples, as the sky itself is.

varying vec3 vWorld;
varying vec2 vUv;
varying vec3 vAff;
varying vec3 vLight, vPool;
varying float vFog;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  vLight = uAmbient + uSunCol * (max(uSunDir.y, 0.) * 0.9 + 0.1) + uFlashLight;
  vPool = vec3(0.);
  for (int i = 0; i < MAX_OUT; i++) {
    vec3 offset = uLPos[i] - world.xyz;
    float dist = length(offset);
    vPool += uLCol[i] * falloff(dist, uLRange[i]) * max(offset.y / max(dist, 1e-3), 0.);
  }

  vWorld = world.xyz;
  vec4 eye = viewMatrix * world;
  vFog = fogAmount(length(eye.xyz), 1., world.xyz);
  vec4 clip = psxSnap(projectionMatrix * eye);
  // Ripples are laid out in metres, east and south.
  vUv = world.xz;
  // Undoes the graphics card's perspective correction, for the PS1's warped textures.
  vAff = vec3(vUv * clip.w, clip.w);
  gl_Position = clip;
}
