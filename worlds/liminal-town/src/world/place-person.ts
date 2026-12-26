import { Vector2, Vector3, type Camera, type Object3D } from 'three';
import { wholeDegrees, type ShotPerson } from '../engine/person';
import { seatAt, sittingSpot, standUp, standingSpot } from './placing';

const degrees = (radians: number): number => wholeDegrees((radians * 180) / Math.PI);
const radians = (whole: number): number => (whole * Math.PI) / 180;

/** Where the hips are over the floor when there's nothing under them yet. */
const SEAT_HEIGHT = 0.45;

export type Placed = Pick<ShotPerson, 'p' | 'facing'>;

/**
 * Where a click puts him. Newly placed, he faces the camera. Moved, he keeps facing the way he
 * was. Sitting, he faces out over the edge of what he sits on.
 */
export function placeAt(
  root: Object3D,
  camera: Camera,
  at: { x: number; y: number },
  { pose, facing }: { pose: ShotPerson['pose']; facing: number | undefined },
): Placed | undefined {
  const point = new Vector2(at.x, at.y);
  if (pose === 'sitting') {
    const seat = sittingSpot(root, camera, point);
    return seat && { p: seat.p, facing: degrees(seat.facing) };
  }
  const p = standingSpot(root, camera, point);
  if (!p) return undefined;
  const eye = camera.getWorldPosition(new Vector3());
  return { p, facing: facing ?? degrees(Math.atan2(eye.x - p[0], eye.z - p[2])) };
}

/**
 * The same person after his pose changes. Getting up, he steps forward off the seat. Sitting
 * down, he takes the edge of whatever he's standing on, or, with `seated` false, waits at the
 * height of a chair for the owner to click one.
 */
export function changePose(
  root: Object3D,
  camera: Camera,
  person: Placed,
  from: ShotPerson['pose'],
  to: ShotPerson['pose'],
): Placed & { seated: boolean } {
  if (from === 'sitting' && to !== 'sitting') {
    return { p: standUp(root, person.p, radians(person.facing)), facing: person.facing, seated: false };
  }
  if (to !== 'sitting' || from === 'sitting') return { ...person, seated: from === 'sitting' };
  const [x, y, z] = person.p;
  const seat = seatAt(root, new Vector3(x, y, z), camera.getWorldPosition(new Vector3()));
  if (seat) return { p: seat.p, facing: degrees(seat.facing), seated: true };
  return { p: [x, Math.round((y + SEAT_HEIGHT) * 100) / 100, z], facing: person.facing, seated: false };
}
