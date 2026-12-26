import { psxMaterial } from '../../engine/psx-material';
import { glowing } from '../materials';
import { toTexture, type TextureSet } from '../textures';
import { LOCKER } from './school-hall-layout';
import { drawHallTexture, type HallTextureName } from './school-hall-textures';

/**
 * What the school's hallway is made of (step 7.9), beyond the town's own room materials. Kept
 * few: each is one more draw call from the car park and the field, which see in through the doors.
 */
export function createHallMaterials(t: TextureSet) {
  const texture = (name: HallTextureName) => toTexture(drawHallTexture(name));
  const room = (options: Parameters<typeof psxMaterial>[0]) => psxMaterial({ ...options, interior: true });
  return {
    floor: room({ map: texture('hallFloor'), tile: 2.4 }),
    wall: room({ map: texture('hallWall'), tile: [2, 2.8] }),
    /** Four lockers across. */
    lockers: room({ map: texture('lockers'), tile: [LOCKER.width * 4, LOCKER.height] }),
    /** Their sides and tops, and the pupils' chairs: the same blue paint. */
    blue: room({ color: '#54686f' }),
    /** Each door is a picture of one. */
    door: room({ map: texture('classroomDoor') }),
    blackboard: room({ map: texture('blackboard') }),
    trophyCase: room({ map: texture('trophyCase') }),
    pinBoard: room({ map: texture('pinBoard') }),
    wood: room({ map: t.wood, tile: 1 }),
    paper: room({ color: '#b0a890' }),
    /** A bag, a book, the fire extinguisher: the oldest car's faded red. */
    red: room({ color: '#7a3438' }),
    /** The tubes that still work, all steady, so they share one glow. */
    steadyTubes: glowing.ceilingTube(),
    /** The one that's going. */
    failingTube: glowing.ceilingTube(),
  };
}

export type HallMaterials = ReturnType<typeof createHallMaterials>;
