import { isTyping } from '../engine/camera';
import { toast } from './toast';

/** A spot in the picture: −1 to 1 across and up, as three.js counts it. */
export interface PicturePoint {
  x: number;
  y: number;
}

export interface PlacePersonOptions {
  /** The panel's Person section. */
  section: HTMLElement;
  view: HTMLElement;
  screen: HTMLCanvasElement;
  /** Puts him where the picture was clicked. Returns what's wrong, in words, if it can't. */
  place: (at: PicturePoint) => string | undefined;
  /** Turns him by this many degrees. */
  turn: (degrees: number) => void;
  /** Whether anyone's there to turn. */
  isThere: () => boolean;
  /** True during an export, whose frames mustn't change partway. */
  busy: () => boolean;
}

export interface PlacePerson {
  start: () => void;
  stop: () => void;
}

const TURN_PER_PIXEL = 0.7;
const TURN_PER_PRESS = 5;

const HOW = 'Click where he should be. Hold and drag to turn him, or use ← →. WASD still moves the camera. Esc or Done finishes.';

/**
 * The "Place person" button (step 7.5). While it's on, a click in the picture puts him there
 * and a drag turns him, in place of looking around.
 */
export function mountPlacePerson({ section, view, screen, place, turn, isThere, busy }: PlacePersonOptions): PlacePerson {
  const row = document.createElement('div');
  row.className = 'btns';
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'placePerson';
  row.append(button);
  const note = document.createElement('p');
  note.className = 'note';
  note.id = 'personNote';
  note.setAttribute('role', 'status');
  section.append(row, note);

  let placing = false;
  let held: { pointer: number; x: number } | undefined;

  function show(on: boolean): void {
    placing = on;
    held = undefined;
    button.textContent = on ? 'Done' : 'Place person';
    button.setAttribute('aria-pressed', String(on));
    note.textContent = on ? HOW : '';
    view.classList.toggle('placing', on);
  }
  show(false);

  function start(): void {
    if (busy()) toast('Wait for the export to finish first.');
    else show(true);
  }
  const stop = (): void => show(false);
  button.addEventListener('click', () => (placing ? stop() : start()));

  /** Before the camera's own listeners, which would look around. */
  const first = { capture: true };
  view.addEventListener(
    'pointerdown',
    (event) => {
      if (!placing || event.button !== 0) return;
      event.stopImmediatePropagation();
      if (busy()) return;
      const { left, top, width, height } = screen.getBoundingClientRect();
      const at = { x: ((event.clientX - left) / width) * 2 - 1, y: 1 - ((event.clientY - top) / height) * 2 };
      if (Math.abs(at.x) > 1 || Math.abs(at.y) > 1) return;
      const problem = place(at);
      if (problem !== undefined) {
        toast(problem);
        return;
      }
      held = { pointer: event.pointerId, x: event.clientX };
      view.setPointerCapture(event.pointerId);
    },
    first,
  );
  view.addEventListener(
    'pointermove',
    (event) => {
      if (!placing) return;
      event.stopImmediatePropagation();
      if (held?.pointer !== event.pointerId || busy()) return;
      const degrees = Math.trunc((event.clientX - held.x) * TURN_PER_PIXEL);
      if (degrees === 0) return;
      // What's left over waits for the next move, so a slow drag turns him as far as a fast one.
      held.x += degrees / TURN_PER_PIXEL;
      turn(degrees);
    },
    first,
  );
  for (const name of ['pointerup', 'pointercancel'] as const) {
    view.addEventListener(name, () => (held = undefined), first);
  }

  addEventListener(
    'keydown',
    (event) => {
      if (!placing || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
      if (event.code === 'Escape') stop();
      else if ((event.code === 'ArrowLeft' || event.code === 'ArrowRight') && isThere() && !busy()) {
        // Not the camera's while he's being placed.
        event.preventDefault();
        event.stopImmediatePropagation();
        turn(event.code === 'ArrowRight' ? TURN_PER_PRESS : -TURN_PER_PRESS);
      }
    },
    first,
  );

  return { start, stop };
}
