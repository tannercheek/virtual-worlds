import { Vector3, type PerspectiveCamera } from 'three';
import type { CameraView } from './camera';
import { LONGEST_MOVE, movedView, type CameraMove } from './camera-move';
import { distanceToSurfaces, gatherSurfaces, type Surface, type Surroundings } from './surfaces';

/**
 * Keeps camera moves out of walls (step 7.2). A move that would take the camera into or
 * through something is made smaller until all of it fits. The answer depends only on the
 * still view, the move and the town as built, so it's the same for every frame of a loop.
 */

/** Metres kept free beyond the corners of the lens's near edge, where a wall would be cut open. */
const MARGIN = 0.05;
/** Closer than this to something already, there's no telling which side of it the camera is on. */
const TOUCHING = 0.02;
/** How far the camera can wander before the surfaces near it are gathered again. */
const WANDER = 2;
const GATHER = LONGEST_MOVE + WANDER + 0.5;
/** Halvings when looking for the largest move that fits: to within 1 % of the amount. */
const HALVINGS = 7;

/** From the eye to a corner of the near edge: nothing closer than this can be drawn whole. */
export function nearCorner({ near, fov, aspect }: Pick<PerspectiveCamera, 'near' | 'fov' | 'aspect'>): number {
  const half = Math.tan((fov * Math.PI) / 360);
  return near * Math.hypot(1, half, half * aspect);
}

export class CameraRoom {
  private gatheredAt: Vector3 | undefined;
  private surfaces: Surface[] = [];
  private lastKey = '';
  private lastAmount = 0;

  /** `surroundings` is what a move must keep clear of. */
  constructor(private readonly surroundings: Surroundings) {}

  /** The largest amount up to `move.amount` that keeps the whole move clear of everything. */
  fit(view: CameraView, move: CameraMove, corner: number): number {
    if (move.kind === 'off' || move.amount === 0) return move.amount;
    // `cycles` only changes how often the same path is followed.
    const key = [...view.p, view.yaw, view.pitch, corner, move.kind, move.amount].join();
    if (key !== this.lastKey) {
      this.lastAmount = this.find(view, { ...move, cycles: 1 }, corner);
      this.lastKey = key;
    }
    return this.lastAmount;
  }

  private find(view: CameraView, move: CameraMove, corner: number): number {
    const start = new Vector3(...view.p);
    this.gather(start);
    // A shot framed right beside something may stay that close to it, but get no closer.
    const wanted = corner + MARGIN;
    const now = distanceToSurfaces(this.surfaces, start, wanted);
    if (now < TOUCHING) return 0;
    const clearance = now < wanted ? now * 0.95 : wanted;

    const fits = (amount: number): boolean => this.isClear(view, { ...move, amount }, clearance);
    if (fits(move.amount)) return move.amount;
    let clear = 0;
    let blocked = move.amount;
    for (let i = 0; i < HALVINGS; i++) {
      const middle = (clear + blocked) / 2;
      if (fits(middle)) clear = middle;
      else blocked = middle;
    }
    return clear;
  }

  private isClear(view: CameraView, move: CameraMove, clearance: number): boolean {
    // Never more than a clearance between two looks, so nothing thin slips between them. The
    // fastest any move goes is 2π × its size per loop.
    const looks = Math.ceil((2 * Math.PI * LONGEST_MOVE * (move.amount / 3 + 0.05)) / clearance);
    const point = new Vector3();
    for (let i = 1; i < looks; i++) {
      point.set(...movedView(view, move, i / looks).p);
      if (distanceToSurfaces(this.surfaces, point, clearance) < clearance) return false;
    }
    return true;
  }

  /** Collects the triangles a move from anywhere near `centre` could reach. */
  private gather(centre: Vector3): void {
    if (this.gatheredAt && this.gatheredAt.distanceTo(centre) <= WANDER) return;
    this.gatheredAt = centre.clone();
    this.surfaces = gatherSurfaces(this.surroundings, centre, GATHER);
  }
}
