// The sky (SPEC §6.6): a gradient from the fog at the horizon to the sky colour overhead, the
// far land in front of it (horizon.glsl), and the radio mast's blinking beacon. Everything is a
// function of the view direction and uT, so nothing can jump.
uniform vec3 uSky;
uniform float uT;
// Whole blinks per loop, so the beacon at the end of the loop is where it was at the start.
uniform float uBeaconCycles;
uniform vec3 uBeaconColor;
varying vec3 vDirection;

void main() {
  vec3 dir = normalize(vDirection);
  vec3 sky = mix(uFogColor, uSky, smoothstep(0.02, 0.5, clamp(dir.y, 0., 1.)));
  sky = lightningSky(dir, sky);
  vec2 onMast;
  vec3 colour = farLand(dir, sky, onMast);

  // The beacon: red, on for the first half of each blink, with a small halo. Only the sky has
  // it: anything in the town in front of it hides it.
  float blink = step(fract(uT * uBeaconCycles), 0.5);
  vec2 offBeacon = onMast - vec2(0., 71.);
  // It fades with the mast in thick fog, or it would blink on nothing.
  float beacon = blink * (step(length(offBeacon), 4.) + 0.35 * step(length(offBeacon), 7.)) * farLandShade();
  colour = mix(colour, uBeaconColor, clamp(beacon, 0., 1.));

  gl_FragColor = vec4(colour, 1.);
}
