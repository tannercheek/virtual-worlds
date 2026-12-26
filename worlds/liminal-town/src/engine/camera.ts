import { Euler, type PerspectiveCamera } from 'three';
import type { Vec3 } from './io';

/**
 * Free-fly controls (SPEC §6.9), with the prototype's speeds: drag to look, WASD to move,
 * Q/E for down/up, Shift for faster, arrow keys to turn, wheel to dolly.
 *
 * With `legs`, the same controls walk over the ground instead (step 7.10): Q, E and the way the
 * camera looks up or down no longer lift it, and the wheel walks.
 *
 * The camera's direction is two angles, as in the prototype: yaw turns left and right
 * (0 looks north, along −z) and pitch tilts up and down. There's never any roll.
 */

/** Where the camera is and how it looks. A shot stores exactly this. */
export interface CameraView {
  p: Vec3;
  yaw: number;
  pitch: number;
  fov: number;
}

/** What carries the camera when it's walked about rather than flown. */
export interface Legs {
  /**
   * Tries to go this far east (`x`) and south (`z`) from `eye`, and says where the eye ends up.
   * Called for every preview frame, standing still included.
   */
  walk(eye: Vec3, x: number, z: number, running: boolean, seconds: number): Vec3;
}

/** Radians of turn for each pixel the mouse is dragged. */
const LOOK_PER_PIXEL = 0.0035;
/** Just short of straight up or down, where yaw would stop meaning anything. */
export const PITCH_LIMIT = 1.5;
/** Metres per second, walking and with Shift held. */
const WALK = 2.6;
const RUN = 9;
/** On foot, Shift is a run rather than a dash across the town. */
const RUN_ON_FOOT = 6;
/** Radians per second for the arrow keys. */
const TURN = 1.2;
const TILT = 0.9;
/** Metres per pixel of wheel scroll. */
const DOLLY_PER_PIXEL = 0.004;
/** A wheel that scrolls by lines (some mice) counts each line as this many pixels. */
const PIXELS_PER_LINE = 16;

/** The yaw and pitch that look from `p` towards `target`. The prototype's `aim()`. */
export function aimAt(p: Vec3, target: Vec3): { yaw: number; pitch: number } {
  const dx = target[0] - p[0];
  const dy = target[1] - p[1];
  const dz = target[2] - p[2];
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

const clampPitch = (pitch: number): number => Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));

/** While a text field or menu has focus, keys belong to it. Sliders don't take letters. */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLInputElement) return target.type !== 'range';
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown',
]);

export class FlyCamera {
  readonly camera: PerspectiveCamera;
  /** Set to walk about, unset to fly. */
  legs: Legs | undefined;
  /** Metres the wheel has asked to be walked and that haven't been yet. */
  private rolled = 0;
  private yaw: number;
  private pitch: number;
  private readonly held = new Set<string>();
  private shift = false;
  private drag: { x: number; y: number } | undefined;
  private readonly stop = new AbortController();

  constructor(camera: PerspectiveCamera, view: HTMLElement) {
    this.camera = camera;
    // Starts from wherever the scene pointed the camera, without moving it at all.
    const angles = new Euler().setFromQuaternion(camera.quaternion, 'YXZ');
    this.yaw = angles.y;
    this.pitch = angles.x;
    this.listen(view);
  }

  /** The current view, ready to save as a shot. */
  getView(): CameraView {
    const { x, y, z } = this.camera.position;
    return { p: [x, y, z], yaw: this.yaw, pitch: this.pitch, fov: this.camera.fov };
  }

  /** Jumps to a view exactly, for example a shot. */
  setView(view: CameraView): void {
    this.camera.position.set(...view.p);
    this.yaw = view.yaw;
    this.pitch = clampPitch(view.pitch);
    if (this.camera.fov !== view.fov) {
      this.camera.fov = view.fov;
      this.camera.updateProjectionMatrix();
    }
    this.turn();
  }

  /**
   * Moves by whatever keys are held, for `seconds` of real time. main.ts passes the time,
   * so nothing here reads the clock. Returns whether the camera moved.
   */
  step(seconds: number): boolean {
    if (seconds <= 0) return false;
    if (this.legs) return this.stepOnFoot(this.legs, seconds);
    if (this.held.size === 0) return false;
    const has = (code: string): boolean => this.held.has(code);
    const distance = (this.shift ? RUN : WALK) * seconds;

    const { ahead, right } = this.wanted();
    const up = (has('KeyE') ? 1 : 0) - (has('KeyQ') ? 1 : 0);
    if (ahead !== 0) this.moveAhead(ahead * distance);
    if (right !== 0) {
      this.camera.position.x += Math.cos(this.yaw) * right * distance;
      this.camera.position.z -= Math.sin(this.yaw) * right * distance;
    }
    this.camera.position.y += up * distance;
    this.turnByKeys(seconds);
    return true;
  }

  /** Which way the held keys ask to go: −1, 0 or 1 ahead and to the right. */
  private wanted(): { ahead: number; right: number } {
    const key = (code: string): number => (this.held.has(code) ? 1 : 0);
    return { ahead: key('KeyW') - key('KeyS'), right: key('KeyD') - key('KeyA') };
  }

  private turnByKeys(seconds: number): void {
    const key = (code: string): number => (this.held.has(code) ? 1 : 0);
    const turn = key('ArrowLeft') - key('ArrowRight');
    const tilt = key('ArrowUp') - key('ArrowDown');
    if (turn === 0 && tilt === 0) return;
    this.yaw += turn * TURN * seconds;
    this.pitch = clampPitch(this.pitch + tilt * TILT * seconds);
    this.turn();
  }

  /** The same keys on the level, however far up or down the camera looks. */
  private stepOnFoot(legs: Legs, seconds: number): boolean {
    this.turnByKeys(seconds);
    const { position } = this.camera;
    const { ahead, right } = this.wanted();
    const speed = this.shift ? RUN_ON_FOOT : WALK;
    // Two keys at once go slantwise, no faster.
    const each = (speed * seconds) / Math.max(1, Math.hypot(ahead, right));
    // The wheel asks for metres all at once: they're walked off at a run.
    const most = RUN_ON_FOOT * seconds;
    const roll = Math.max(-most, Math.min(most, this.rolled));
    this.rolled -= roll;
    const forward = ahead * each + roll;
    const sideways = right * each;
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const from: Vec3 = [position.x, position.y, position.z];
    const to = legs.walk(from, cos * sideways - sin * forward, -sin * sideways - cos * forward, this.shift, seconds);
    position.set(...to);
    return to.some((value, i) => value !== from[i]);
  }

  /** Removes every listener. */
  dispose(): void {
    this.stop.abort();
    this.held.clear();
  }

  /** Along the way the camera looks, up and down included, as in the prototype. */
  private moveAhead(metres: number): void {
    const level = Math.cos(this.pitch);
    this.camera.position.x -= Math.sin(this.yaw) * level * metres;
    this.camera.position.y += Math.sin(this.pitch) * metres;
    this.camera.position.z -= Math.cos(this.yaw) * level * metres;
  }

  private turn(): void {
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private listen(view: HTMLElement): void {
    const options = { signal: this.stop.signal };

    view.addEventListener(
      'pointerdown',
      (event) => {
        if (event.button !== 0) return;
        this.drag = { x: event.clientX, y: event.clientY };
        view.setPointerCapture(event.pointerId);
      },
      options,
    );
    view.addEventListener(
      'pointermove',
      (event) => {
        if (!this.drag) return;
        const dx = event.clientX - this.drag.x;
        const dy = event.clientY - this.drag.y;
        this.drag = { x: event.clientX, y: event.clientY };
        this.yaw -= dx * LOOK_PER_PIXEL;
        this.pitch = clampPitch(this.pitch - dy * LOOK_PER_PIXEL);
        this.turn();
      },
      options,
    );
    const endDrag = (): void => {
      this.drag = undefined;
    };
    view.addEventListener('pointerup', endDrag, options);
    view.addEventListener('pointercancel', endDrag, options);

    view.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        const pixels = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? PIXELS_PER_LINE : 1;
        const metres = -event.deltaY * pixels * DOLLY_PER_PIXEL;
        if (this.legs) this.rolled += metres;
        else this.moveAhead(metres);
      },
      { ...options, passive: false },
    );

    addEventListener(
      'keydown',
      (event) => {
        this.shift = event.shiftKey;
        // Shortcuts such as Cmd+R belong to the browser. A Mac also never sends the key-up
        // for a key pressed while Cmd is held, so it would get stuck.
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (isTyping(event.target) || !MOVE_KEYS.has(event.code)) return;
        this.held.add(event.code);
        // Stops the arrow keys from scrolling the side panel too.
        event.preventDefault();
      },
      options,
    );
    addEventListener(
      'keyup',
      (event) => {
        this.shift = event.shiftKey;
        this.held.delete(event.code);
      },
      options,
    );
    // Keys let go while the window is in the background never send a key-up here.
    const release = (): void => {
      this.held.clear();
      this.rolled = 0;
      this.shift = false;
      this.drag = undefined;
    };
    addEventListener('blur', release, options);
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) release();
      },
      options,
    );
  }
}
