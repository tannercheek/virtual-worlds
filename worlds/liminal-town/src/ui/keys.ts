import { isTyping } from '../engine/camera';
import type { Hud } from './hud';
import type { Transport } from './transport';

/**
 * H hides the panels, and with them the site's "Worlds" link. Space plays and pauses, and F
 * shows the performance readout (SPEC §7). Neither fires while the owner is typing.
 */
export function listenForKeys(transport: Transport, hud: Hud): void {
  // Whether focus last arrived by mouse or touch. Browsers decide "keyboard focus" afresh
  // when a key goes down, too late to ask them.
  let pointerDown = false;
  let focusedByPointer = false;
  addEventListener('pointerdown', () => (pointerDown = true), true);
  addEventListener('pointerup', () => (pointerDown = false), true);
  addEventListener('focusin', () => (focusedByPointer = pointerDown), true);

  addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
    if (isTyping(event.target) || document.querySelector('dialog[open]')) return;
    if (event.code === 'KeyH') document.body.classList.toggle('hide-ui');
    if (event.code === 'KeyF') hud.toggle();
    if (event.code === 'Space') {
      // A button or section heading reached with Tab presses on Space, as usual. One last
      // clicked keeps focus, but then Space means play or pause, as in the prototype.
      const target = event.target;
      const pressable = target instanceof HTMLElement && target.matches('button, summary');
      if (pressable && !focusedByPointer) return;
      event.preventDefault();
      transport.toggle();
    }
  });
  // Browsers press a focused button when Space comes back up. That was play or pause.
  addEventListener('keyup', (event) => {
    if (event.code === 'Space' && focusedByPointer && !isTyping(event.target)) event.preventDefault();
  });
}
