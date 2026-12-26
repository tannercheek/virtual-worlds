import type { Vec3 } from './shot-store';

/**
 * The one person the owner can place (DESIGN §11, step 7.5): who, in which pose, where and
 * facing which way. Plain data, so a shot, copied settings and an export all hold the same.
 */
export const PEOPLE = [
  { who: 'hoodie', label: 'Man in a hoodie' },
  { who: 'suit', label: 'Man in a suit' },
] as const;
export type Who = (typeof PEOPLE)[number]['who'];

export const PERSON_POSES = [
  { pose: 'standing', label: 'Standing' },
  { pose: 'pockets', label: 'Hands in pockets' },
  { pose: 'looking-up', label: 'Looking up' },
  { pose: 'sitting', label: 'Sitting' },
] as const;
export type PersonPose = (typeof PERSON_POSES)[number]['pose'];

/** How he rests (step 7.5b). His feet stay where they are. */
export const RESTS = [
  { rest: 'still', label: 'Still' },
  { rest: 'breathing', label: 'Breathing' },
  { rest: 'shifting', label: 'Shifting his weight' },
] as const;
export type Rest = (typeof RESTS)[number]['rest'];

/** How far from the middle of the map he can be, and how high: past every area and roof. */
export const PLACE_LIMIT = 1000;

export interface ShotPerson {
  who: Who;
  pose: PersonPose;
  /** What he stands on, under his middle. Sitting, it's the seat. */
  p: Vec3;
  /** Whole degrees. 0 faces south (+z), 90 east. */
  facing: number;
  /** Left out, he's still: views saved before step 7.5b stay as they were. */
  resting?: Rest;
}

/** Any turn as whole degrees from 0 to 359. */
export const wholeDegrees = (degrees: number): number => ((Math.round(degrees) % 360) + 360) % 360;

export function isShotPerson(value: unknown): value is ShotPerson {
  if (typeof value !== 'object' || value === null) return false;
  const { who, pose, p, facing, resting } = value as Record<string, unknown>;
  return (
    PEOPLE.some((person) => person.who === who) &&
    PERSON_POSES.some((known) => known.pose === pose) &&
    Array.isArray(p) &&
    p.length === 3 &&
    p.every((n) => typeof n === 'number' && Math.abs(n) <= PLACE_LIMIT) &&
    typeof facing === 'number' &&
    facing === wholeDegrees(facing) &&
    (resting === undefined || RESTS.some(({ rest }) => rest === resting))
  );
}
