import type { FlyCamera } from '../engine/camera';
import type { Walker } from '../world/walking';
import { toast } from './toast';

export interface WalkModeOptions {
  /** The panel's Camera section. */
  section: HTMLElement;
  /** The line of keys over the picture. */
  hint: HTMLElement;
  fly: FlyCamera;
  walker: Walker;
  /** Called when walking starts, to get ready what would otherwise hold up a step. */
  prepare: () => void;
  /** True during an export, whose camera mustn't move. */
  busy: () => boolean;
}

export interface WalkMode {
  toggle: () => void;
  isWalking: () => boolean;
  /** Does nothing during an export, whose camera mustn't move. */
  jump: () => void;
  /**
   * Draws the preview after `seconds` more: raised by the walk's bob, or lowered by a
   * landing, then the camera is put back. Flying, any door left open swings shut.
   */
  preview: (seconds: number, draw: () => void) => void;
}

const LOOK = 'Drag to look';
const REST = 'M map · F stats · H hide panels';
const HINTS = {
  fly: `${LOOK} · WASD move · Q/E down/up · Shift fast · Wheel to dolly · V walk · P/Space play · ${REST}`,
  walk: `${LOOK} · WASD walk · Shift run · Space jump · V fly · P play · ${REST}`,
} as const;

/**
 * Walk or Fly (step 7.10): V, or the two buttons at the top of the Camera section. It's only a
 * way of getting about, so it isn't a setting, and shots, moods and copied settings never hold it.
 */
export function mountWalkMode({ section, hint, fly, walker, prepare, busy }: WalkModeOptions): WalkMode {
  const row = document.createElement('div');
  row.className = 'btns get-about';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Getting about');
  const button = (text: string, walk: boolean): HTMLButtonElement => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = text;
    element.addEventListener('click', () => choose(walk));
    row.append(element);
    return element;
  };
  const buttons = { fly: button('Fly', false), walk: button('Walk', true) };
  // Above the settings, since it's what the rest of the section is seen from.
  section.querySelector('summary')?.after(row);

  function show(): void {
    const walking = fly.legs !== undefined;
    buttons.fly.setAttribute('aria-pressed', String(!walking));
    buttons.walk.setAttribute('aria-pressed', String(walking));
    hint.textContent = walking ? HINTS.walk : HINTS.fly;
  }
  show();

  function choose(walk: boolean): void {
    if (walk === (fly.legs !== undefined)) return;
    if (busy()) {
      toast('Wait for the export to finish first.');
      return;
    }
    if (walk) {
      prepare();
      const view = fly.getView();
      fly.setView({ ...view, ...walker.stand(view) });
      fly.legs = walker;
      toast('Walking. V goes back to flying.');
    } else {
      // The camera stays exactly where it is.
      fly.legs = undefined;
      toast('Flying. V goes back to walking.');
    }
    show();
  }

  return {
    toggle: () => choose(fly.legs === undefined),
    isWalking: () => fly.legs !== undefined,
    jump: () => {
      if (!busy()) walker.jump();
    },
    preview: (seconds, draw) => {
      const { position } = fly.camera;
      const still = position.y;
      if (fly.legs) position.y += walker.bob;
      else walker.doors.step(undefined, false, seconds);
      try {
        draw();
      } finally {
        position.y = still;
      }
    },
  };
}
