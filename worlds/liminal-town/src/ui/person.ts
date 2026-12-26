import type { Camera, Object3D } from 'three';
import type { Shot } from '../engine/io';
import { wholeDegrees, type PersonPose } from '../engine/person';
import type { Params } from '../state/params';
import { AT_THE_LAKE, personOf, personParams, placeParams } from '../state/person';
import { changePose, placeAt, type Placed } from '../world/place-person';
import type { Panel } from './panel';
import { mountPlacePerson, type PicturePoint } from './place-person';
import { toast } from './toast';

export interface PersonOptions {
  params: Params;
  panel: Panel;
  view: HTMLElement;
  screen: HTMLCanvasElement;
  /** What he can stand and sit on. */
  root: Object3D;
  camera: Camera;
  /** Runs this with the camera where the picture on screen was drawn from, camera move and all. */
  asDrawn: (look: () => void) => void;
  /** True during an export. */
  busy: () => boolean;
}

export interface PersonControls {
  /** Shows a shot's person, or nobody (DESIGN §11). */
  showOf: (shot: Shot) => void;
  /** After the panel's Person or Pose changed. */
  changed: (key: 'person' | 'personPose') => void;
  /** After pasted settings brought a person, with or without his place. */
  pasted: (hasPlace: boolean) => void;
}

const NO_SEAT = "There's nothing to sit on there. Click the seat of a bench or chair, or the top of a low wall.";
const NO_GROUND = "There's no ground there to stand on.";

/** Places tried when he's turned on without one, from a little below the picture's middle. */
const AHEAD = [-0.3, -0.5, -0.7, -0.15];

/** The panel's Person section (step 7.5): who he is, his pose, and where he stands. */
export function mountPerson({ params, panel, view, screen, root, camera, asDrawn, busy }: PersonOptions): PersonControls {
  /** Whether the settings hold a place for him that belongs to this shot. */
  let hasPlace = false;
  const pose = (): PersonPose => params.personPose as PersonPose;
  let lastPose = pose();

  function put({ p, facing }: Placed): void {
    Object.assign(params, placeParams({ pose: pose(), p, facing }));
    hasPlace = true;
    panel.sync();
  }

  /** Returns what's wrong, in words, or undefined once he's there. */
  function place(at: PicturePoint): string | undefined {
    const facing = hasPlace && params.person !== 'off' ? params.personFacing : undefined;
    const found: Placed[] = [];
    asDrawn(() => {
      const placed = placeAt(root, camera, at, { pose: pose(), facing });
      if (placed) found.push(placed);
    });
    const [placed] = found;
    if (!placed) return pose() === 'sitting' ? NO_SEAT : NO_GROUND;
    if (params.person === 'off') params.person = AT_THE_LAKE.who;
    put(placed);
    return undefined;
  }

  const placing = mountPlacePerson({
    section: panel.section('Person'),
    view,
    screen,
    place,
    turn: (degrees) => {
      params.personFacing = wholeDegrees(params.personFacing + degrees);
      panel.sync();
    },
    isThere: () => params.person !== 'off',
    busy,
  });

  function whoChanged(): void {
    if (params.person === 'off') placing.stop();
    else if (!hasPlace) {
      // A few steps ahead, ready to be moved, so choosing him always shows him.
      const shown = AHEAD.some((y) => place({ x: 0, y }) === undefined);
      if (!shown) params.person = 'off';
      panel.sync();
      placing.start();
    }
  }

  function poseChanged(): void {
    const [from, to] = [lastPose, pose()];
    lastPose = to;
    if (params.person === 'off' || !hasPlace || from === to) return;
    const now: Placed = { p: [params.personX, params.personY, params.personZ], facing: params.personFacing };
    const { seated, ...placed } = changePose(root, camera, now, from, to);
    put(placed);
    if (to === 'sitting' && !seated) {
      toast('Now click the seat of a bench or chair, or the top of a low wall.');
      placing.start();
    }
  }

  return {
    showOf: (shot) => {
      placing.stop();
      const person = personOf(shot);
      Object.assign(params, personParams(person));
      hasPlace = person !== undefined;
      // The overlook keeps a place for him at its wall, for when he's turned on.
      if (!person && shot.area === 'lakeside') {
        Object.assign(params, placeParams(AT_THE_LAKE));
        hasPlace = true;
      }
      lastPose = pose();
    },
    changed: (key) => (key === 'person' ? whoChanged() : poseChanged()),
    pasted: (withPlace) => {
      hasPlace = withPlace;
      lastPose = pose();
    },
  };
}
