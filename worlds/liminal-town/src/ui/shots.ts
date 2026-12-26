import type { FlyCamera } from '../engine/camera';
import {
  BUILTIN_SHOTS,
  getHiddenShots,
  getMoods,
  getShotEdits,
  getShotOrder,
  getShots,
  onPresetsChange,
  putHiddenShots,
  putShotList,
  type Mood,
  type Shot,
  type ShotEdit,
  type ShotEdits,
} from '../engine/io';
import { DEFAULT_PARAMS } from '../state/params';
import { allShots, areasOf, isChanged, moveShot, neighbour, shippedPlace, shownShots } from '../state/shot-list';
import { drawEditor, moveText, refreshMove, type EditorActions } from './shot-editor';
import type { Thumbnails } from './thumbnails';

/** Where saved views go before any shot has been picked. */
const FIRST_AREA = 'downtown';

/** `gas-station` → `Gas station`. */
function areaLabel(area: string): string {
  const words = area.replace(/[-_]+/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** `View 1`, `View 2`, … with ids to match, skipping any already used. */
function nextView(own: readonly Shot[]): { id: string; name: string } {
  const ids = new Set(own.map((shot) => shot.id));
  let n = 1;
  while (ids.has(`view-${n}`)) n++;
  return { id: `view-${n}`, name: `View ${n}` };
}

export interface ShotsOptions {
  fly: FlyCamera;
  thumbnails: Thumbnails;
  /** After the camera moved to `shot`. `mood` is its default mood, when it has one. */
  onPick: (shot: Shot, mood: Mood | undefined) => void;
  /** After the open shot was given a default mood, so the picture shows it straight away. */
  onMood: (mood: Mood) => void;
  /** What else a saved view keeps besides the camera: the person, its move, and the mood. */
  extras: () => Pick<Shot, 'person' | 'mood' | 'move'>;
}

export interface ShotsSection {
  /** The section's button row, for other parts of the rail to add to. */
  buttons: HTMLElement;
  /** Call after the panel's camera move changed, so the strip can offer to keep it. */
  moveChanged: () => void;
  /** Every shot in the list, hidden ones left out: the town map marks them (step 7.4). */
  shown: () => readonly Shot[];
  /** Opens a shot just as clicking its thumbnail does. */
  open: (shot: Shot) => void;
}

/**
 * The rail's Shots section (SPEC §6.9, §7, step 5.1): an area list, a grid of thumbnails for
 * that area's shots, and a strip for the shot last opened. Any shot can be renamed, given a
 * default mood, given a camera move and moved, by its arrows or by dragging its thumbnail. The owner's own shots
 * are deleted by ×, built-ins only hidden, and Reset puts a changed built-in back.
 */
export function mountShots(rail: HTMLElement, options: ShotsOptions): ShotsSection {
  const { fly, thumbnails } = options;
  const section = document.createElement('details');
  section.className = 'shots-section';
  section.open = true;
  section.setAttribute('aria-label', 'Shots');
  section.innerHTML = `
    <summary>Shots</summary>
    <div class="shot-area"><label for="shotArea">Area</label><select id="shotArea"></select></div>
    <div class="shot-editor" id="shotEditor" hidden></div>
    <div class="shot-grid" id="shotGrid" role="group"></div>
    <div class="btns">
      <button type="button" id="saveView">Save this view</button>
      <button type="button" id="showHidden" hidden></button>
    </div>
    <p class="note" id="shotsNote" role="status"></p>`;
  rail.append(section);

  function part<T extends HTMLElement>(selector: string, type: new () => T): T {
    const found = section.querySelector(selector);
    if (!(found instanceof type)) throw new Error(`The Shots section is missing ${selector}.`);
    return found;
  }
  const areaList = part('#shotArea', HTMLSelectElement);
  const editor = part('#shotEditor', HTMLDivElement);
  const grid = part('#shotGrid', HTMLDivElement);
  const saveView = part('#saveView', HTMLButtonElement);
  const showHidden = part('#showHidden', HTMLButtonElement);
  const note = part('#shotsNote', HTMLElement);

  let own: Shot[] = [];
  let hidden: string[] = [];
  let edits: ShotEdits = {};
  let order: string[] = [];
  let moods: Mood[] = [];
  let all: Shot[] = [];
  let shown: Shot[] = [];
  let area = BUILTIN_SHOTS[0]?.area ?? FIRST_AREA;
  // The camera starts on the first built-in (main.ts), so that's the one open.
  let chosen: string | undefined = BUILTIN_SHOTS[0]?.id;

  /** Every error ends up here, in words, instead of disappearing into the console. */
  async function run(action: () => Promise<string | void>): Promise<void> {
    try {
      const message = await action();
      if (message !== undefined) note.textContent = message;
    } catch (error) {
      note.textContent = error instanceof Error ? error.message : String(error);
    }
  }

  async function load(): Promise<void> {
    [own, hidden, edits, order, moods] = await Promise.all([
      getShots(),
      getHiddenShots(),
      getShotEdits(),
      getShotOrder(),
      getMoods(),
    ]);
    all = allShots(BUILTIN_SHOTS, own, edits, order);
    shown = shownShots(all, hidden);
    thumbnails.keepOnly(all.map((shot) => shot.id));
    draw();
  }

  const moodById = (id: string | undefined): Mood | undefined => moods.find((mood) => mood.id === id);
  // A shot with no default mood, or one deleted since, is pictured in the default look.
  const pictureMood = (shot: Shot): Mood | undefined => moodById(shot.mood) ?? moodById(DEFAULT_PARAMS.mood);

  function go(shot: Shot): void {
    fly.setView(shot);
    const mood = moodById(shot.mood);
    options.onPick(shot, mood);
    area = shot.area;
    chosen = shot.id;
    note.textContent =
      shot.mood && !mood ? `Its mood "${shot.mood}" was deleted, so the mood was left as it is.` : '';
    choose();
  }

  // ---------------------------------------------------------------- changes

  /** A built-in's edit with `change` laid over it. An undefined value goes back to shipped. */
  function editedBuiltin(id: string, change: ShotEdit): ShotEdits {
    const edit: ShotEdit = { ...edits[id], ...change };
    for (const key of ['name', 'mood', 'move'] as const) if (edit[key] === undefined) delete edit[key];
    const { [id]: _old, ...others } = edits;
    return Object.keys(edit).length > 0 ? { ...others, [id]: edit } : others;
  }

  function change(shot: Shot, what: ShotEdit): Promise<void> {
    if (shot.builtin) return putShotList({ edits: editedBuiltin(shot.id, what) });
    const updated = own.map((saved) => {
      if (saved.id !== shot.id) return saved;
      const next: Shot = { ...saved, ...what };
      if (next.mood === undefined) delete next.mood;
      if (next.move === undefined) delete next.move;
      return next;
    });
    return putShotList({ shots: updated });
  }

  const actions: EditorActions = {
    rename: (shot, name) =>
      void run(async () => {
        await change(shot, { name });
        return `Renamed to "${name}".`;
      }),
    setMood: (shot, id) =>
      void run(async () => {
        await change(shot, { mood: id });
        const mood = moodById(id);
        if (!mood) return `"${shot.name}" now keeps the mood as it is.`;
        options.onMood(mood);
        return `"${shot.name}" now opens in ${mood.name}.`;
      }),
    keepMove: (shot) =>
      void run(async () => {
        const { move } = options.extras();
        await change(shot, { move });
        return move ? `"${shot.name}" now opens with: ${moveText(move)}.` : `"${shot.name}" now opens with a still camera.`;
      }),
    move: (shot, step) =>
      void run(async () => {
        const next = neighbour(shown, shot.id, step);
        if (next) await putShotList({ order: moveShot(all, shot.id, next.id) });
      }),
    reset: (shot) =>
      void run(async () => {
        const { [shot.id]: _gone, ...others } = edits;
        await putShotList({ edits: others, order: shippedPlace(all, BUILTIN_SHOTS, shot.id) });
        return `"${shot.name}" is back as it shipped.`;
      }),
    remove: (shot) =>
      void run(async () => {
        chosen = undefined;
        if (shot.builtin) {
          await putHiddenShots([...hidden, shot.id]);
          return `Hid "${shot.name}". "Show hidden" brings it back.`;
        }
        await putShotList({
          shots: own.filter((saved) => saved.id !== shot.id),
          order: order.filter((id) => id !== shot.id),
        });
        return `Deleted "${shot.name}".`;
      }),
  };

  // ---------------------------------------------------------------- drawing

  let dragged: string | undefined;

  function tile(shot: Shot): { element: HTMLElement; image: HTMLImageElement } {
    const element = document.createElement('div');
    element.className = shot.builtin ? 'tile' : 'tile mine';
    element.dataset.shot = shot.id;
    element.draggable = true;
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'go';
    const image = document.createElement('img');
    image.alt = '';
    image.width = 192;
    image.height = 108;
    image.draggable = false;
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = shot.name;
    open.append(image, name);
    open.addEventListener('click', () => go(shot));
    element.append(open);

    element.addEventListener('dragstart', (event) => {
      dragged = shot.id;
      event.dataTransfer?.setData('text/plain', shot.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
    });
    element.addEventListener('dragend', () => {
      dragged = undefined;
      grid.querySelectorAll('.drop').forEach((other) => other.classList.remove('drop'));
    });
    element.addEventListener('dragover', (event) => {
      if (dragged === undefined || dragged === shot.id) return;
      event.preventDefault();
      element.classList.add('drop');
    });
    element.addEventListener('dragleave', () => element.classList.remove('drop'));
    element.addEventListener('drop', (event) => {
      event.preventDefault();
      element.classList.remove('drop');
      const id = dragged;
      if (id === undefined || id === shot.id) return;
      void run(async () => void (await putShotList({ order: moveShot(all, id, shot.id) })));
    });
    return { element, image };
  }

  const openShot = (): Shot | undefined =>
    shown.find((candidate) => candidate.id === chosen && candidate.area === area);

  /** Marks the open shot and fills the strip, without redrawing the thumbnails. */
  function choose(): void {
    if (areaList.value !== area) draw();
    grid.querySelectorAll<HTMLElement>('.tile').forEach((element) => {
      element.classList.toggle('chosen', element.dataset.shot === chosen);
    });
    const shot = openShot();
    drawEditor(
      editor,
      shot && {
        shot,
        moods,
        panelMove: options.extras().move,
        earlier: neighbour(shown, shot.id, -1) !== undefined,
        later: neighbour(shown, shot.id, 1) !== undefined,
        changed: Boolean(shot.builtin) && isChanged(all, BUILTIN_SHOTS, edits, shot.id),
      },
      actions,
    );
  }

  function draw(): void {
    const areas = areasOf(shown);
    if (!areas.includes(area)) area = areas[0] ?? FIRST_AREA;
    areaList.replaceChildren(
      ...areas.map((name) => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = areaLabel(name);
        return option;
      }),
    );
    areaList.value = area;

    grid.setAttribute('aria-label', areaLabel(area));
    const tiles = shown.filter((shot) => shot.area === area).map((shot) => ({ shot, ...tile(shot) }));
    grid.replaceChildren(...tiles.map(({ element }) => element));
    thumbnails.show(tiles, pictureMood);

    const count = BUILTIN_SHOTS.filter((shot) => hidden.includes(shot.id)).length;
    showHidden.hidden = count === 0;
    showHidden.textContent = `Show ${count} hidden`;
    choose();
  }

  areaList.addEventListener('change', () => {
    area = areaList.value;
    draw();
  });
  saveView.addEventListener('click', () => {
    void run(async () => {
      const { person, mood, move } = options.extras();
      // The mood the panel shows becomes the view's default mood, if it's a saved one.
      const shot: Shot = {
        ...nextView(own),
        area,
        ...fly.getView(),
        ...(person ? { person } : {}),
        ...(move ? { move } : {}),
        ...(moodById(mood) ? { mood } : {}),
      };
      chosen = shot.id;
      await putShotList({ shots: [...own, shot] });
      return `Saved "${shot.name}". ✎ renames it.`;
    });
  });
  showHidden.addEventListener('click', () => {
    void run(async () => {
      await putHiddenShots([]);
      return 'Every built-in shot is back.';
    });
  });

  // A restored backup, a new mood, or another part of the app changed the shots.
  onPresetsChange(() => void run(load));
  void run(load);
  // Other parts of the rail add their buttons here, such as Copy settings.
  const buttons = saveView.parentElement;
  if (!buttons) throw new Error('The Shots section has no button row.');
  return {
    buttons,
    moveChanged: () => {
      const shot = openShot();
      if (shot) refreshMove(editor, shot, options.extras().move, actions);
    },
    shown: () => shown,
    open: go,
  };
}
