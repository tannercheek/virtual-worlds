import { aimAt } from '../../engine/camera';

/**
 * The park's built-in shots (DESIGN §14), each aimed at a point, with the views
 * presets/shots.json must hold. Heights and fields of view are DESIGN's.
 */

type Vec3 = [number, number, number];
const round = (value: number, places: number) => Number(value.toFixed(places)) + 0;
const view = (p: Vec3, target: Vec3, fov: number) => {
  const { yaw, pitch } = aimAt(p, target);
  return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov };
};

export const PARK_SHOTS = [
  {
    id: 'park-bench-by-the-pond',
    name: 'Bench by the pond',
    // Seated on the south bank of the west lobe, back from the edge (the water near the feet
    // mirrors a night sky that rounds to pure black), across the water to the hero: the globe lamp
    // beside its bench on the north shore, the lamp on the right third, its streak on the water.
    ...view([18.4, 1.25, -90.6], [18.1, 1.25, -103], 55),
  },
  {
    id: 'park-gazebo-in-fog',
    name: 'Gazebo in fog',
    // On the ring path south-west of it: the gazebo and its one bulb on the right third, the
    // spur path leading to it, the dead lamp and the pond's east end to the left.
    ...view([54.2, 1.6, -88.4], [63.3, 1.75, -97.8], 50),
  },
  {
    id: 'park-path-into-the-trees',
    name: 'Path into the trees',
    // At the foot of the north path, looking up it into the grove: the lit lamp on the right
    // third, the bench and the dead lamp beyond on the left, the pines closing in.
    ...view([43.9, 1.6, -110.4], [45.4, 1.55, -130.4], 45),
  },
] as const;
