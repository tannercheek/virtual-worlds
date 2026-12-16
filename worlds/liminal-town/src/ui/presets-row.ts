import { backUpPresets, restorePresets } from '../engine/io';

/**
 * The rail's "Saving" section (SPEC §6.12). Stills and loops download, so there's nothing
 * to set up. The owner's shots and moods live in this browser, so they can be backed up to
 * a file and restored, for example to bring them from localhost to the site.
 */
export function mountPresetsRow(rail: HTMLElement): void {
  const section = document.createElement('section');
  section.className = 'saving';
  section.setAttribute('aria-label', 'Saving');
  section.innerHTML = `
    <div class="row"><div class="pair"><span>Saving</span><b>To Downloads</b></div></div>
    <p class="note">Stills and loops download to your Downloads folder.</p>
    <div class="row"><div class="pair"><span>Your shots and moods</span></div></div>
    <div class="btns">
      <button type="button" id="backUpPresets">Back up</button>
      <button type="button" id="restorePresets">Restore…</button>
      <input type="file" id="presetsFile" accept=".json,application/json" hidden>
    </div>
    <p class="note" id="presetsNote" role="status"></p>`;
  rail.append(section);

  function part<T extends HTMLElement>(selector: string, type: new () => T): T {
    const found = section.querySelector(selector);
    if (!(found instanceof type)) throw new Error(`The Saving section is missing ${selector}.`);
    return found;
  }
  const backUp = part('#backUpPresets', HTMLButtonElement);
  const restore = part('#restorePresets', HTMLButtonElement);
  const file = part('#presetsFile', HTMLInputElement);
  const note = part('#presetsNote', HTMLElement);

  /** Every error ends up here, in words, instead of disappearing into the console. */
  async function run(action: () => Promise<string>): Promise<void> {
    try {
      note.textContent = await action();
    } catch (error) {
      note.textContent = error instanceof Error ? error.message : String(error);
    }
  }

  const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

  backUp.addEventListener('click', () => {
    void run(async () => `Downloaded ${(await backUpPresets(new Date())).fileName}.`);
  });
  restore.addEventListener('click', () => file.click());
  file.addEventListener('change', () => {
    const chosen = file.files?.[0];
    // Cleared, so choosing the same file again still counts as a change.
    file.value = '';
    if (!chosen) return;
    void run(async () => {
      const { shots, moods } = await restorePresets(chosen);
      return `Restored ${plural(shots, 'shot')} and ${plural(moods, 'mood')}.`;
    });
  });
}
