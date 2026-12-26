import { CAMERA_MOVES, sameMove, type ShotMove } from '../engine/camera-move';
import { MAX_SHOT_NAME, type Mood, type Shot } from '../engine/io';
import { sortMoods } from '../state/moods';

/**
 * The strip above the thumbnails for the shot last opened (step 5.1): its name (✎ renames
 * it), its default mood, the camera move it keeps, moving it earlier or later, Reset for a
 * changed built-in, and ×, which deletes the owner's own shots and hides built-ins.
 */

export interface EditorActions {
  rename(shot: Shot, name: string): void;
  setMood(shot: Shot, mood: string | undefined): void;
  /** Makes the shot open with the camera move the panel shows, or still if that's Off. */
  keepMove(shot: Shot): void;
  move(shot: Shot, step: -1 | 1): void;
  reset(shot: Shot): void;
  remove(shot: Shot): void;
}

export interface EditorState {
  shot: Shot;
  moods: readonly Mood[];
  earlier: boolean;
  later: boolean;
  /** The camera move the panel shows. Undefined when it's off. */
  panelMove: ShotMove | undefined;
  /** A built-in whose name, mood, camera move or place differs from how it shipped. */
  changed: boolean;
}

function button(text: string, label: string, onClick: () => void): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = text;
  element.setAttribute('aria-label', label);
  element.title = label;
  element.addEventListener('click', onClick);
  return element;
}

function nameField(shot: Shot, head: HTMLElement, done: (name: string | undefined) => void): void {
  const field = document.createElement('input');
  field.type = 'text';
  field.value = shot.name;
  field.className = 'rename-field';
  field.setAttribute('aria-label', `New name for ${shot.name}`);
  field.maxLength = MAX_SHOT_NAME;
  head.replaceChildren(field);
  field.focus();
  field.select();

  let finished = false;
  const finish = (keep: boolean): void => {
    if (finished) return;
    finished = true;
    const name = field.value.trim();
    done(keep && name !== '' && name !== shot.name ? name : undefined);
  };
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Enter') finish(true);
    if (event.key === 'Escape') finish(false);
  });
  field.addEventListener('blur', () => finish(true));
}

function moodPicker(shot: Shot, moods: readonly Mood[], actions: EditorActions): HTMLLabelElement {
  const label = document.createElement('label');
  label.className = 'shot-mood';
  const text = document.createElement('span');
  text.textContent = 'Default mood';
  const select = document.createElement('select');
  select.setAttribute('aria-label', `Default mood for ${shot.name}`);
  const option = (value: string, name: string): HTMLOptionElement => {
    const element = document.createElement('option');
    element.value = value;
    element.textContent = name;
    return element;
  };
  select.append(option('', 'None (keeps the mood as it is)'));
  select.append(...sortMoods(moods).map((mood) => option(mood.id, mood.name)));
  // A mood deleted since: still shown, so the list doesn't claim the shot has none.
  if (shot.mood && !moods.some((mood) => mood.id === shot.mood)) {
    select.append(option(shot.mood, `${shot.mood} (deleted)`));
  }
  select.value = shot.mood ?? '';
  select.addEventListener('change', () => actions.setMood(shot, select.value || undefined));
  label.append(text, select);
  return label;
}

/** `Dolly in and back, amount 1.5, 2 per loop`. */
export function moveText(move: ShotMove | undefined): string {
  if (!move) return 'Still camera';
  const label = CAMERA_MOVES.find(({ kind }) => kind === move.kind)?.label ?? move.kind;
  return `${label}, amount ${move.amount}, ${move.cycles} per loop`;
}

/** What the shot keeps, and a button that's only live while the panel shows something else. */
function moveRow(shot: Shot, panelMove: ShotMove | undefined, actions: EditorActions): HTMLElement {
  const row = document.createElement('div');
  row.className = 'shot-move';
  const kept = document.createElement('span');
  kept.textContent = moveText(shot.move);
  const text = panelMove ? 'Keep this move' : 'Keep it still';
  const keep = button(text, `${text} for ${shot.name}`, () => actions.keepMove(shot));
  keep.disabled = sameMove(shot.move, panelMove);
  row.append(kept, keep);
  return row;
}

/** Shows the strip's camera move again after the panel's changed, leaving the rest alone. */
export function refreshMove(box: HTMLElement, shot: Shot, panelMove: ShotMove | undefined, actions: EditorActions): void {
  box.querySelector('.shot-move')?.replaceWith(moveRow(shot, panelMove, actions));
}

export function drawEditor(box: HTMLElement, state: EditorState | undefined, actions: EditorActions): void {
  box.hidden = state === undefined;
  if (!state) {
    box.replaceChildren();
    return;
  }
  const { shot } = state;

  const head = document.createElement('div');
  head.className = 'editor-head';
  const name = document.createElement('b');
  name.textContent = shot.name;
  const tools = document.createElement('span');
  tools.className = 'editor-tools';
  tools.append(
    button('✎', `Rename ${shot.name}`, () =>
      nameField(shot, head, (newName) => {
        if (newName === undefined) drawEditor(box, state, actions);
        else actions.rename(shot, newName);
      }),
    ),
    button('×', `Delete ${shot.name}`, () => actions.remove(shot)),
  );
  head.append(name, tools);

  const moves = document.createElement('div');
  moves.className = 'btns';
  const earlier = button('◀', `Move ${shot.name} earlier`, () => actions.move(shot, -1));
  const later = button('▶', `Move ${shot.name} later`, () => actions.move(shot, 1));
  earlier.disabled = !state.earlier;
  later.disabled = !state.later;
  moves.append(earlier, later);
  if (state.changed) {
    moves.append(button('Reset', `Reset ${shot.name}`, () => actions.reset(shot)));
  }

  box.replaceChildren(
    head,
    moodPicker(shot, state.moods, actions),
    moveRow(shot, state.panelMove, actions),
    moves,
  );
}
