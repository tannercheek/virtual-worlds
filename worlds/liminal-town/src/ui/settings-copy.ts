import type { Snapshot } from '../engine/io';
import { readPasted, type Pasted } from '../state/moods';
import { toast } from './toast';

/**
 * Copy settings (in the Shots section) and Paste settings (the last section of the rail),
 * as in the prototype (SPEC §6.11). The copied text is the same snapshot saved with stills.
 */
export function mountSettingsCopy(
  rail: HTMLElement,
  copyButtons: HTMLElement,
  take: () => Snapshot,
  apply: (pasted: Pasted) => void,
): void {
  const paste = document.createElement('details');
  paste.setAttribute('aria-label', 'Paste settings');
  paste.innerHTML = `
    <summary>Paste settings</summary>
    <textarea id="pasteBox" rows="4" aria-label="Settings to paste"
      placeholder="Paste copied settings here"></textarea>
    <div class="btns"><button type="button" id="applyPaste">Apply</button></div>`;
  rail.append(paste);
  const box = paste.querySelector('textarea');
  const applyButton = paste.querySelector('button');
  if (!box || !applyButton) throw new Error('The paste section is incomplete.');

  const copy = document.createElement('button');
  copy.type = 'button';
  copy.textContent = 'Copy settings';
  copyButtons.append(copy);

  copy.addEventListener('click', () => {
    const text = JSON.stringify(take(), null, 1);
    navigator.clipboard.writeText(text).then(
      () => toast('Settings copied.'),
      () => {
        // Some browsers refuse the clipboard. The text is still one click away.
        box.value = text;
        paste.open = true;
        box.select();
        toast("Couldn't copy, so the settings are in the paste box below.");
      },
    );
  });

  applyButton.addEventListener('click', () => {
    try {
      const pasted = readPasted(box.value);
      apply(pasted);
      const skipped = pasted.ignored.length;
      toast(
        skipped === 0
          ? 'Settings applied.'
          : `Settings applied. Skipped ${skipped} that didn't fit: ${pasted.ignored.join(', ')}.`,
      );
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error));
    }
  });
}
