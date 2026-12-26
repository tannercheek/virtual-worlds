import { PITCH_LIMIT, type CameraView } from './camera';
import { wrap } from './clock';

/**
 * Loop-safe camera moves (SPEC §6.9, step 7.2), after Neon Coast's `applyCamMove` but smaller,
 * to suit a quiet town. A move is an offset from the still view and depends only on the place
 * in the loop, so it ends exactly where it began. Every move also starts from the still view
 * itself, so a shot's thumbnail and its loop's first frame are the picture that was framed.
 */
export const CAMERA_MOVES = [
  { kind: 'off', label: 'Off (still camera)' },
  { kind: 'handheld', label: 'Handheld drift' },
  { kind: 'dolly', label: 'Dolly in and back' },
  { kind: 'truck', label: 'Truck side to side' },
  { kind: 'orbit', label: 'Orbit swing' },
  { kind: 'crane', label: 'Crane up and back' },
] as const;
export type CameraMoveKind = (typeof CAMERA_MOVES)[number]['kind'];

export const MOVE_AMOUNT = { min: 0, max: 3, step: 0.05, default: 1 } as const;
export const MOVE_CYCLES = { min: 1, max: 4, step: 1, default: 1 } as const;

export interface CameraMove {
  kind: CameraMoveKind;
  /** 1 is the quiet amount. Distances and angles grow in step with it. */
  amount: number;
  /** Whole moves in one loop. */
  cycles: number;
}

/** A move a shot keeps. A shot that keeps none has a still camera. */
export type ShotMove = CameraMove & { kind: Exclude<CameraMoveKind, 'off'> };

const isIn = (value: unknown, { min, max }: { min: number; max: number }): boolean =>
  typeof value === 'number' && value >= min && value <= max;

export function isShotMove(value: unknown): value is ShotMove {
  if (typeof value !== 'object' || value === null) return false;
  const { kind, amount, cycles } = value as Record<string, unknown>;
  return (
    kind !== 'off' &&
    CAMERA_MOVES.some((move) => move.kind === kind) &&
    isIn(amount, MOVE_AMOUNT) &&
    isIn(cycles, MOVE_CYCLES) &&
    Number.isInteger(cycles)
  );
}

export const sameMove = (a: ShotMove | undefined, b: ShotMove | undefined): boolean =>
  a?.kind === b?.kind && a?.amount === b?.amount && a?.cycles === b?.cycles;

/** Metres at amount 1. Truck and orbit go this far to each side. */
const DOLLY = 0.8;
const TRUCK = 0.5;
const CRANE = 0.6;
/** The crane tips down a little as it rises, to keep what it looks at in the picture. */
const CRANE_TILT = 0.03;
/** The orbit swings round a point this many metres ahead, by this many radians each way. */
const ORBIT_AHEAD = 8;
const ORBIT_SWING = 0.06;

/** Further than any move takes the camera at the largest amount, in metres. */
export const LONGEST_MOVE = DOLLY * MOVE_AMOUNT.max + 0.1;

/** Where the camera is at `t01`, for a move around the still view `view`. */
export function movedView(view: CameraView, move: CameraMove, t01: number): CameraView {
  const { kind, amount } = move;
  if (kind === 'off' || amount === 0) return view;
  // Wrapped first, so the end of the loop gives the very same numbers as its start.
  const a = 2 * Math.PI * wrap(t01 * Math.max(1, Math.round(move.cycles)), 1);
  const outAndBack = 0.5 - 0.5 * Math.cos(a);
  let ahead = 0;
  let level = 0;
  let right = 0;
  let up = 0;
  let yaw = 0;
  let pitch = 0;

  switch (kind) {
    case 'handheld':
      // At amount 1, within DESIGN §13's 0.02 m and 0.3°. Mixed speeds, so it reads as a hand
      // and not as a machine going round.
      right = 0.013 * (0.75 * Math.sin(a) + 0.25 * Math.sin(3 * a));
      up = 0.01 * (0.6 * Math.sin(2 * a) + 0.4 * Math.sin(3 * a));
      ahead = 0.008 * outAndBack;
      yaw = 0.004 * (0.6 * Math.sin(a) - 0.4 * Math.sin(2 * a));
      pitch = 0.003 * (0.3 * Math.sin(a) + 0.7 * Math.sin(2 * a));
      break;
    case 'dolly':
      ahead = DOLLY * outAndBack;
      break;
    case 'truck':
      right = TRUCK * Math.sin(a);
      break;
    case 'orbit': {
      // Scaled here, not below: a swing's offsets don't grow in a straight line with its angle.
      yaw = ORBIT_SWING * amount * Math.sin(a);
      right = (ORBIT_AHEAD * Math.sin(yaw)) / amount;
      level = (ORBIT_AHEAD * (1 - Math.cos(yaw))) / amount;
      yaw /= amount;
      break;
    }
    case 'crane':
      up = CRANE * outAndBack;
      pitch = -CRANE_TILT * outAndBack;
      break;
  }

  const sin = Math.sin(view.yaw);
  const cos = Math.cos(view.yaw);
  // Along the ground, and along the way the camera looks, up and down included.
  const forward = (level + ahead * Math.cos(view.pitch)) * amount;
  return {
    p: [
      view.p[0] - sin * forward + cos * right * amount,
      view.p[1] + (up + ahead * Math.sin(view.pitch)) * amount,
      view.p[2] - cos * forward - sin * right * amount,
    ],
    yaw: view.yaw + yaw * amount,
    pitch: Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, view.pitch + pitch * amount)),
    fov: view.fov,
  };
}
