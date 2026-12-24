import { aimAt } from '../../engine/camera';

/**
 * The suburbs' built-in shots (DESIGN §14), each aimed at a point, with the views
 * presets/shots.json must hold. Heights and fields of view are DESIGN's.
 */

type Vec3 = [number, number, number];
const round = (value: number, places: number) => Number(value.toFixed(places)) + 0;
const view = (p: Vec3, target: Vec3, fov: number) => {
  const { yaw, pitch } = aimAt(p, target);
  return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov };
};

export const SUBURBS_SHOTS = [
  {
    id: 'suburbs-end-of-the-cul-de-sac',
    name: 'End of the cul-de-sac',
    // In the turning circle, looking to its far side: the one streetlight and its pool on the
    // kerb, the house beside it with its porch lamp and the TV's blue in a window, the circle's
    // kerb curving away to the right into the pines where the town stops.
    ...view([171.5, 1.6, 94.5], [183, 1.9, 104.5], 50),
  },
  {
    id: 'suburbs-front-yard-with-hoop',
    name: 'Front yard with hoop',
    // Low on the hoop house's lawn: the garage stuck half open with its light on, the hoop over
    // the drive, the bike in the grass, the porch lamp beyond.
    ...view([160.6, 1.0, 68.2], [155.4, 1.4, 74.6], 58),
  },
  {
    id: 'suburbs-main-st-houses-in-fog',
    name: 'Main St houses fading into fog',
    // In the road at the edge of the suburbs, looking east: the north side's houses and the
    // power line on the left, the lamps' pools stepping away down Main St into the fog.
    ...view([108.5, 1.7, 1.8], [160, 2.6, -9], 45),
  },
] as const;
