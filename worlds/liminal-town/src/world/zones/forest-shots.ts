import { aimAt } from '../../engine/camera';
import { landAt } from './forest-geometry';

/**
 * The forest's built-in shots (DESIGN §14), each aimed at a point, with the views
 * presets/shots.json must hold. Heights and fields of view are DESIGN's, above the land where
 * the camera stands: the trail climbs a ridge.
 */

type Vec3 = [number, number, number];
const round = (value: number, places: number) => Number(value.toFixed(places)) + 0;
/** `eye` metres above the land at `x, z`, aimed at a point `target[1]` above the land there. */
const view = ([x, eye, z]: Vec3, [tx, ty, tz]: Vec3, fov: number) => {
  const p: Vec3 = [x, round(landAt(x, z) + eye, 2), z];
  const { yaw, pitch } = aimAt(p, [tx, landAt(tx, tz) + ty, tz]);
  return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov };
};

export const FOREST_SHOTS = [
  {
    id: 'forest-trail-into-fog',
    name: 'Trail into fog',
    // Where the trail crosses the cut, the yard lamp just above the frame: the earth lit at the
    // crossing, then going on over the crest between the pines into the dark and the fog.
    ...view([53.4, 1.6, -186.4], [49.8, 1.0, -207], 50),
  },
  {
    id: 'forest-lone-bench',
    name: 'Lone bench among pines',
    // Under the yard lamp at the crossing: the rotting bench in the edge of its pool with the
    // pines close behind, and the trail beside it curving away north into the dark.
    ...view([52.4, 1.3, -193.9], [49.2, 0.5, -197.3], 55),
  },
  {
    id: 'forest-power-line-cut',
    name: 'Power-line cut',
    // On the track in the cut, looking east: the yard lamp's pole on the left, its pool across
    // the crossing, then the poles marching away over the swells between the pines into the fog.
    ...view([46, 1.6, -189.6], [100, 2.0, -196.5], 45),
  },
] as const;
