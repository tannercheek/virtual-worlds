import { Mesh, Vector3 } from 'three';
import type { PersonPose, Rest, Who } from '../engine/person';
import { psxGlobals, psxMaterial, withRoomFog } from '../engine/psx-material';
import { FOG_REACH } from '../engine/reach';
import type { Params } from '../state/params';
import type { PeopleModels } from './assets/people';
import { HOME_ROOM } from './zones/apartments-layout';
import type { Rect } from './layout';
import { roomFogShare, type RoomBuilding } from './room-fog';
import { DINER, DINER_ROOM } from './zones/diner';
import { STORE, STORE_ROOM } from './zones/gas-store';
import { LAUNDROMAT, LAUNDROMAT_ROOM } from './zones/laundromat';
import { ROOM_INSIDE, rooms } from './zones/motel-layout';
import { roomInside, roomOutside } from './zones/motel-room';
import { CLASSROOM, CORRIDOR, LOBBY, SCHOOL_WING } from './zones/school-hall-layout';
import { figureShape } from './props/figure';
import { breathAt, weightAt } from './resting';

/** The person's mesh is named this, so tests can find him. */
export const PERSON = 'person';

export interface Person {
  mesh: Mesh;
  /** Shows him as the settings say, at `t01` in the loop. `eye` is the shot's still view. */
  update: (t01: number, params: Params, eye: Vector3) => void;
}

interface Room extends Rect {
  y0?: number;
  y1?: number;
  /** The building it fades with, seen from outside (D76). */
  building?: RoomBuilding;
}

/** The rooms you can look into. In one, he takes its lamps and thinner fog, as its walls do. */
function walkInRooms(): Room[] {
  const motelRoom = rooms().find((room) => room.number === ROOM_INSIDE);
  return [
    { ...DINER_ROOM, building: DINER },
    { ...LAUNDROMAT_ROOM, building: LAUNDROMAT },
    { ...STORE_ROOM, building: STORE },
    ...[CORRIDOR, LOBBY, CLASSROOM].map((room) => ({ ...room, building: SCHOOL_WING })),
    HOME_ROOM,
    ...(motelRoom ? [{ ...roomInside(motelRoom), building: roomOutside(motelRoom) }] : []),
  ];
}

/** Sitting, there's no weight to shift, so he only breathes. */
const restOf = ({ personPose, personResting }: Params): Rest =>
  personPose === 'sitting' && personResting === 'shifting' ? 'breathing' : (personResting as Rest);

/** Ground-floor rooms don't give a height: no one stands on their roofs lit by the lamps below. */
const CEILING = 2.8;

/**
 * The one person (DESIGN §11, step 7.5). At most he breathes or shifts his weight (step 7.5b),
 * from `t01` alone, so a loop always joins. He isn't part of the town's own meshes: nothing merges with him, and camera moves and
 * the map don't treat him as a wall.
 */
export function createPerson(people: PeopleModels | undefined): Person {
  const resting = { value: new Vector3() };
  const roomFog = { value: psxGlobals.uIntFog.value };
  const clothes = {
    outdoors: psxMaterial({ vertexColors: true, wet: true, resting }),
    indoors: withRoomFog(psxMaterial({ vertexColors: true, interior: true, resting }), roomFog),
  };
  // Unlit, in a near-black close to the fog-shadowed ambient, as the first lone figure was.
  const standIn = { shape: figureShape(), material: psxMaterial({ color: '#17181b', unlit: true }) };
  const indoorSpots = walkInRooms();
  const mesh = new Mesh(standIn.shape, standIn.material);
  mesh.name = PERSON;
  mesh.visible = false;

  return {
    mesh,
    update: (t01, params, eye) => {
      const { person, personPose, personX: x, personY: y, personZ: z } = params;
      mesh.position.set(x, y, z);
      mesh.visible = person !== 'off' && mesh.position.distanceTo(eye) < FOG_REACH;
      if (!mesh.visible) return;
      const rest = restOf(params);
      const weight = rest === 'shifting' ? weightAt(t01, params.loop) : 0;
      resting.value.set(rest === 'breathing' ? breathAt(t01, params.loop) : 0, weight, weight ** 2);
      mesh.rotation.y = (params.personFacing * Math.PI) / 180;
      const shape = people?.shape(person as Who, personPose as PersonPose) ?? null;
      mesh.geometry = shape ?? standIn.shape;
      const room = indoorSpots.find(
        ({ x0, x1, z0, z1, y0 = 0, y1 = CEILING }) => x > x0 && x < x1 && z > z0 && z < z1 && y > y0 - 0.2 && y < y1,
      );
      // Seen from outside, he fades with the room he's in (D76).
      roomFog.value = room?.building ? roomFogShare(eye, room.building) : psxGlobals.uIntFog.value;
      mesh.material = shape ? (room ? clothes.indoors : clothes.outdoors) : standIn.material;
    },
  };
}
