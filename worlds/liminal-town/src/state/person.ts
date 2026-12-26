import { wholeDegrees, type PersonPose, type Rest, type ShotPerson, type Who } from '../engine/person';
import type { Shot } from '../engine/io';
import { LAKE_WALL, PAD } from '../world/zones/lakeside-layout';
import type { Params } from './params';

/** The person as a shot keeps him and as the settings hold him (step 7.5). */

/** At the overlook's wall, looking out over the water: where the first lone figure stood. */
export const AT_THE_LAKE: ShotPerson = {
  who: 'hoodie',
  pose: 'standing',
  p: [LAKE_WALL.x, PAD.top, Math.round(LAKE_WALL.z * 100) / 100],
  facing: wholeDegrees((LAKE_WALL.turn * 180) / Math.PI),
};

/** A shot's person. Views saved before step 7.5 only said whether the lakeside figure showed. */
export function personOf(shot: Pick<Shot, 'person' | 'figure'>): ShotPerson | undefined {
  return shot.person ?? (shot.figure ? AT_THE_LAKE : undefined);
}

type PersonParams = Pick<Params, 'person' | 'personPose' | 'personResting' | 'personFacing' | 'personX' | 'personY' | 'personZ'>;

export function placeParams({
  pose,
  p: [x, y, z],
  facing,
}: Omit<ShotPerson, 'who' | 'resting'>): Omit<PersonParams, 'person' | 'personResting'> {
  return { personPose: pose, personFacing: facing, personX: x, personY: y, personZ: z };
}

/** The settings that show this person, or nobody. Someone new breathes (the owner's choice, D73). */
export function personParams(person: ShotPerson | undefined): Partial<PersonParams> {
  if (!person) return { person: 'off', personPose: 'standing', personResting: 'breathing' };
  return { person: person.who, personResting: person.resting ?? 'still', ...placeParams(person) };
}

/** The person the settings show, as a shot would keep him. */
export function personFrom(params: PersonParams): ShotPerson | undefined {
  if (params.person === 'off') return undefined;
  return {
    who: params.person as Who,
    pose: params.personPose as PersonPose,
    p: [params.personX, params.personY, params.personZ],
    facing: params.personFacing,
    resting: params.personResting as Rest,
  };
}
