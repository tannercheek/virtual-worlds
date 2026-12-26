import { aimAt } from '../../engine/camera';

/**
 * The school's built-in shots (DESIGN §14), each aimed at a point, with the views
 * presets/shots.json must hold. Heights and fields of view are DESIGN's.
 */

type Vec3 = [number, number, number];
const round = (value: number, places: number) => Number(value.toFixed(places)) + 0;
const view = (p: Vec3, target: Vec3, fov: number) => {
  const { yaw, pitch } = aimAt(p, target);
  return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov };
};

export const SCHOOL_SHOTS = [
  {
    id: 'school-empty-lot-and-flagpole',
    name: 'Empty lot and flagpole',
    // From the middle of the empty lot: the bays leading to the school's front, the flagpole's
    // bare rope in the mercury lamp's pool, the one classroom left lit upstairs behind it, and
    // the entrance canopy's tube off to the right.
    ...view([-10, 1.6, 79], [6, 3.4, 66], 50),
  },
  {
    id: 'school-bleachers-and-field-in-fog',
    name: 'Bleachers and field in fog',
    // On the pitch near the touchline, looking east: the bleachers stepping away under the
    // field's one lamp, the touchline and the empty field going into the fog.
    ...view([-3, 1.6, 102], [14, 1.9, 98.5], 45),
  },
  {
    id: 'school-bus-shelter-on-elm',
    name: 'Bus shelter on Elm',
    // At the kerb on Elm St: the shelter's open front and its seat under the streetlight, the
    // sidewalk and the field's fence running on south into the fog.
    ...view([-36.4, 1.3, 97.8], [-30.4, 1.35, 104.6], 58),
  },
] as const;

/** Inside the school (step 7.9). Placed by eye, so these are the views themselves. */
export const HALL_SHOTS = [
  {
    id: 'school-hallway',
    name: 'Down the hallway',
    // From the window at the corridor's west end, all 45 m of it: the failing tube's pool, a dark
    // stretch, the lobby's light spilling in from the right, and one more tube before the end.
    p: [-12.9, 1.45, 55.8],
    yaw: -1.54,
    pitch: -0.01,
    fov: 50,
  },
  {
    id: 'school-front-doors',
    name: 'Front doors from the lobby',
    // Just inside, looking out: the canopy's tube, the plaza and the empty lot through the glass,
    // and the CLOSED card reading backwards.
    p: [9.1, 1.4, 58.5],
    yaw: 2.95,
    pitch: 0.03,
    fov: 58,
  },
  {
    id: 'school-locker-left-open',
    name: 'Locker left open',
    // Books and a coat still in it and the bag on the floor, the corridor's end window beyond.
    p: [-0.6, 1.25, 56.4],
    yaw: 0.95,
    pitch: -0.06,
    fov: 55,
  },
  {
    id: 'school-empty-classroom',
    name: 'Empty classroom',
    // Chairs up on every desk but one, the board half wiped, and the car park's light in the windows.
    p: [0.2, 1.55, 57.65],
    yaw: 2.45,
    pitch: -0.05,
    fov: 60,
  },
] as const;
