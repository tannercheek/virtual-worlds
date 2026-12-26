import { Mesh, Triangle, Vector3 } from 'three';
import type { NearSurface } from '../engine/surface-index';
import { DOORWAYS, type Doorway } from './doorways';

/**
 * The doors opening for someone walking (step 7.10, D78): each swings away from them as they
 * come near, and shuts once they've gone. Only how far each one is open is kept here. `doors.ts`
 * draws them. Like the walk itself it's part of getting about: no shot, mood or setting holds it.
 */

/** From this far off, walking and running, so it's open before anyone gets to it. */
const OPENS_AT = { walking: 3, running: 4.4 } as const;
/** And it shuts behind them from here. */
const SHUTS_AT = 4.6;
/** Seconds from shut to open. Someone running throws it open. Back again takes as long as for walking. */
const SWING = { walking: 0.6, running: 0.4 } as const;
/** Just short of square to the wall, clear of the frame it folds back along. */
const OPEN = (88 / 180) * Math.PI;
/** Metres kept from an open leaf. It's thin, so less than from a wall. */
export const LEAF_CLEARANCE = 0.16;

/** Which way a door swings: towards higher `through` (+1), or lower (−1). */
export type Way = 1 | -1;

export interface Swing {
  readonly door: Doorway;
  /** How far open, from 0 to 1, and which way. */
  readonly share: number;
  readonly way: Way;
}

/** How far a door this open has turned, in radians: it starts and stops gently. */
export const angleOf = (share: number): number => OPEN * share * share * (3 - 2 * share);

/** One leaf, seen from above: what it hangs from, and which way along the wall it reaches when shut. */
export interface Hung {
  /** Its two edges along the wall. */
  readonly span: readonly [number, number];
  readonly hinge: number;
  readonly reach: 1 | -1;
  /** Where the hinge is through the wall: on the face that folds back against the frame. */
  readonly pivot: number;
}

/** How thick a door painted on a wall turns out to be. */
export const LEAF_THICKNESS = 0.045;

/** The leaves of a door as they hang for someone it swings away from. */
export function hungLeaves({ leaves: { along, pair, hinge, faces, painted } }: Doorway, way: Way): readonly Hung[] {
  const [low, high] = along;
  const pivot = painted ? (way > 0 ? painted[0] + LEAF_THICKNESS : painted[1] - LEAF_THICKNESS) : ((faces?.[0] ?? 0) + (faces?.[1] ?? 0)) / 2;
  const middle = (low + high) / 2;
  const fromLow = { span: [low, pair ? middle : high], hinge: low, reach: 1, pivot } as const;
  const fromHigh = { span: [pair ? middle : low, high], hinge: high, reach: -1, pivot } as const;
  if (pair) return [fromLow, fromHigh];
  return [hinge?.[way > 0 ? 0 : 1] === 0 ? fromLow : fromHigh];
}

interface State {
  door: Doorway;
  share: number;
  way: Way;
  /** Its leaves as things to walk into, once they stand open and nobody is in them. */
  solid: readonly NearSurface[];
}

export class DoorSwing {
  private readonly states: State[] = DOORWAYS.map((door) => ({ door, share: 0, way: 1, solid: [] }));

  /** Every door that isn't shut. */
  get ajar(): readonly Swing[] {
    return this.states.filter(({ share }) => share > 0);
  }

  /** The open leaves standing in the way. */
  get inTheWay(): readonly NearSurface[] {
    return this.states.flatMap(({ solid }) => solid);
  }

  /** Swings for `seconds` with someone standing here, or with nobody about. */
  step(at: { x: number; z: number; feet: number } | undefined, running: boolean, seconds: number): void {
    for (const state of this.states) {
      const { door } = state;
      const away = at && Math.abs(at.feet - door.floor) < 1 ? distanceTo(door, at.x, at.z) : Infinity;
      const isOpening = away < (state.share > 0 ? SHUTS_AT : running ? OPENS_AT.running : OPENS_AT.walking);
      if (state.share === 0) {
        if (!isOpening || !at) continue;
        const through = door.axis === 'z' ? at.z : at.x;
        state.way = through < (door.through[0] + door.through[1]) / 2 ? 1 : -1;
      }
      state.share = Math.max(0, Math.min(1, state.share + (isOpening ? seconds / (running ? SWING.running : SWING.walking) : -seconds / SWING.walking)));
      // Nobody can stand in a shut door.
      if (away === 0) state.share = 1;
      if (state.share < 1) state.solid = [];
      else if (state.solid.length === 0 && at) {
        const leaves = openLeaves(state);
        if (leaves.every(({ clearOf }) => clearOf(at.x, at.z) > LEAF_CLEARANCE)) state.solid = leaves.flatMap(({ surfaces }) => surfaces);
      }
    }
  }

  /** Every door shut at once, as when a shot is opened: it was framed with them shut. */
  shut(): void {
    for (const state of this.states) Object.assign(state, { share: 0, solid: [] });
  }
}

/** Metres from the door's way through, on the ground plan. */
function distanceTo({ axis, along, through }: Doorway, x: number, z: number): number {
  const [across, on] = axis === 'z' ? [x, z] : [z, x];
  const past = (value: number, [low, high]: readonly [number, number]): number => Math.max(low - value, 0, value - high);
  return Math.hypot(past(across, along), past(on, through));
}

const nothing = new Mesh();

function openLeaves({ door, way }: State): { surfaces: NearSurface[]; clearOf: (x: number, z: number) => number }[] {
  const { floor, axis, leaves } = door;
  return hungLeaves(door, way).map(({ span, hinge, pivot }) => {
    const tip = pivot + way * (span[1] - span[0]);
    const place = (through: number, y: number): Vector3 => (axis === 'z' ? new Vector3(hinge, y, through) : new Vector3(through, y, hinge));
    const [a, b, c, d] = [place(pivot, floor), place(tip, floor), place(tip, leaves.top), place(pivot, leaves.top)];
    const surfaces = [new Triangle(a, b, c), new Triangle(a, c, d)].map((triangle): NearSurface => {
      const middle = triangle.getMidpoint(new Vector3());
      return { mesh: nothing, triangle, middle, radius: Math.max(...[triangle.a, triangle.b, triangle.c].map((corner) => corner.distanceTo(middle))), y0: floor, y1: leaves.top };
    });
    const [low, high] = [Math.min(pivot, tip), Math.max(pivot, tip)];
    return {
      surfaces,
      clearOf: (x, z) => {
        const [across, on] = axis === 'z' ? [x, z] : [z, x];
        return Math.hypot(across - hinge, Math.max(low - on, 0, on - high));
      },
    };
  });
}
