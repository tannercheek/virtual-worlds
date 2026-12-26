import { isTyping } from '../engine/camera';
import type { Hud } from './hud';
import type { TownMap } from './town-map';
import type { Transport } from './transport';
import type { WalkMode } from './walk-mode';

/**
 * H hides the panels, and with them the site's "Worlds" link. P plays and pauses, and F shows
 * the performance readout (SPEC §7). M opens and closes the town map, and V walks or flies.
 * Space jumps when walking, and otherwise plays and pauses as well (step 7.10b). None of them
 * fires while the owner is typing.
 */
export function listenForKeys(transport: Transport, hud: Hud, map: TownMap, walkMode: WalkMode): void {
  // Whether focus last arrived by mouse or touch. Browsers decide "keyboard focus" afresh
  // when a key goes down, too late to ask them.
  let pointerDown = false;
  let focusedByPointer = false;
  addEventListener('pointerdown', () => (pointerDown = true), true);
  addEventListener('pointerup', () => (pointerDown = false), true);
  addEventListener('focusin', () => (focusedByPointer = pointerDown), true);

  // A button or section heading reached with Tab presses on Space, as usual. One last clicked
  // keeps focus, but then Space means jump, or play or pause, as in the prototype.
  const isForAButton = ({ target }: KeyboardEvent): boolean =>
    target instanceof HTMLElement && target.matches('button, summary') && !focusedByPointer;

  addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (isTyping(event.target)) return;
    if (event.repeat) {
      // One press is one jump. Held down, Space would scroll the side panel.
      if (event.code === 'Space' && !isForAButton(event)) event.preventDefault();
      return;
    }
    // Before the check below, because M also closes the map, which is a box itself.
    if (event.code === 'KeyM') map.toggle();
    if (document.querySelector('dialog[open]')) return;
    if (event.code === 'KeyH') document.body.classList.toggle('hide-ui');
    if (event.code === 'KeyF') hud.toggle();
    if (event.code === 'KeyV') walkMode.toggle();
    if (event.code === 'KeyP') transport.toggle();
    if (event.code === 'Space' && !isForAButton(event)) {
      event.preventDefault();
      if (walkMode.isWalking()) walkMode.jump();
      else transport.toggle();
    }
  });
  // Browsers press a focused button when Space comes back up. That was a jump, or play or pause.
  addEventListener('keyup', (event) => {
    if (event.code === 'Space' && focusedByPointer && !isTyping(event.target)) event.preventDefault();
  });
}
