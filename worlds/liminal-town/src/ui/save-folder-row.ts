import {
  allowSaveFolder,
  chooseSaveFolder,
  folderState,
  onFolderChange,
  startSaving,
  type FolderState,
} from '../engine/io';

const NOTES: Record<FolderState['kind'], string> = {
  unsupported: 'Saving files needs Chrome or Edge.',
  none: 'Stills, loops and your own shots and moods are saved into a folder you choose.',
  'needs-permission': 'Chrome needs your OK to keep saving here. Click Allow.',
  ready: '',
};

/** The rail's "Save folder" row: the chosen folder's name, Choose… and, when needed, Allow. */
export function mountSaveFolderRow(rail: HTMLElement): void {
  const section = document.createElement('section');
  section.className = 'save-folder';
  section.setAttribute('aria-label', 'Save folder');
  section.innerHTML = `
    <div class="row"><div class="pair"><span>Save folder</span><b id="saveFolderName"></b></div></div>
    <div class="btns">
      <button type="button" id="allowSaveFolder" hidden>Allow</button>
      <button type="button" id="chooseSaveFolder">Choose…</button>
    </div>
    <p class="note" id="saveFolderNote" role="status"></p>`;
  rail.append(section);

  function part<T extends HTMLElement>(selector: string, type: new () => T): T {
    const found = section.querySelector(selector);
    if (!(found instanceof type)) throw new Error(`The Save folder row is missing ${selector}.`);
    return found;
  }
  const name = part('#saveFolderName', HTMLElement);
  const note = part('#saveFolderNote', HTMLElement);
  const allow = part('#allowSaveFolder', HTMLButtonElement);
  const choose = part('#chooseSaveFolder', HTMLButtonElement);

  function show(state: FolderState, message?: string): void {
    if (state.kind === 'ready' || state.kind === 'needs-permission') name.textContent = state.name;
    else name.textContent = state.kind === 'none' ? 'None chosen' : 'Not available';
    allow.hidden = state.kind !== 'needs-permission';
    choose.disabled = state.kind === 'unsupported';
    note.textContent = message ?? NOTES[state.kind];
  }

  /** Every error ends up here, in words, instead of disappearing into the console. */
  async function run(action: () => Promise<FolderState>): Promise<void> {
    try {
      show(await action());
    } catch (error) {
      show(folderState(), error instanceof Error ? error.message : String(error));
    }
  }

  onFolderChange((state) => show(state));
  allow.addEventListener('click', () => void run(allowSaveFolder));
  choose.addEventListener('click', () => void run(chooseSaveFolder));
  show(folderState());
  void run(startSaving);
}
