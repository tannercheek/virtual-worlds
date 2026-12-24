import { aimAt } from '../../engine/camera';
import { PAD } from './lakeside-layout';

/**
 * The overlook's built-in shots (DESIGN §14), each aimed at a point, with the views
 * presets/shots.json must hold. Heights and fields of view are DESIGN's, above the ground
 * where the camera stands: the pad, or Lake Rd.
 */

type Vec3 = [number, number, number];
const round = (value: number, places: number) => Number(value.toFixed(places)) + 0;
const view = (p: Vec3, target: Vec3, fov: number) => {
  const { yaw, pitch } = aimAt(p, target);
  return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov };
};
const onPad = (x: number, eye: number, z: number): Vec3 => [x, round(PAD.top + eye, 2), z];

export const LAKESIDE_SHOTS = [
  {
    id: 'lakeside-overlook-with-car',
    name: 'Overlook with the old car',
    // Reference 2's framing: the wet pad in front, the wall running away to the right with the
    // old car parked along it under the lamp, then the water, the far pines and the mountains.
    ...view(onPad(49.4, 1.6, -314.6), [49.6, 0.75, -330], 55),
  },
  {
    id: 'lakeside-lake-and-mountains',
    name: 'Lake and mountains',
    // At the wall beside the viewer: its cap across the bottom, then nothing but the lake, the
    // treeline on the far shore and the mountains under the warm band.
    ...view(onPad(36.4, 1.6, -324.2), [40, 3.6, -420], 45),
  },
  {
    id: 'lakeside-lake-rd-through-pines',
    name: 'Lake Rd through the pines',
    // On Lake Rd's last straight, between the pines: the guardrail on the left, the lamp where the
    // road meets the pad, and the wall and the lake fading beyond.
    ...view([42.2, 1.62, -287.6], [36.6, 1.0, -314], 50),
  },
] as const;
