import { BUILTIN_MOODS, deleteMood, getMoods, onPresetsChange, putMood, type Mood } from '../engine/io';
import { applyMood, moodFromSettings, moodProblems, sortMoods } from '../state/moods';
import type { Params } from '../state/params';
import { askName } from './dialog';
import type { Panel } from './panel';
import { toast } from './toast';

export interface MoodControls {
  /** Applies the mood now named in `params.mood`. */
  applyChosen: () => void;
  /** Shows the mood named in `params.mood`, after something other than the list set it. */
  refresh: () => void;
}

const BUILTIN_IDS = new Set(BUILTIN_MOODS.map((mood) => mood.id));

/**
 * The mood list's buttons (SPEC §6.11): "Save as mood…" keeps the current look under a
 * name, and "Delete mood" removes one of the owner's own. Built-ins can't be deleted.
 * `onApplied` runs after a mood changes the settings, so the panel can show them.
 */
export function mountMoods(panel: Panel, params: Params, onApplied: () => void): MoodControls {
  let moods: Mood[] = sortMoods(BUILTIN_MOODS);

  const buttons = document.createElement('div');
  buttons.className = 'btns';
  const save = document.createElement('button');
  save.type = 'button';
  save.textContent = 'Save as mood…';
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = 'Delete mood';
  buttons.append(save, remove);
  const moodRow = panel.section('Atmosphere').querySelector('#p-mood')?.closest('.row');
  if (!moodRow) throw new Error('The panel has no mood list.');
  moodRow.after(buttons);

  const chosen = (): Mood | undefined => moods.find((mood) => mood.id === params.mood);

  function refresh(): void {
    panel.setMoods(moods);
    const mood = chosen();
    remove.disabled = !mood || Boolean(mood.builtin);
    remove.title = remove.disabled ? "Built-in moods can't be deleted." : '';
  }

  async function load(): Promise<void> {
    moods = sortMoods(await getMoods());
    refresh();
  }

  /** Every error ends up as a message, instead of disappearing into the console. */
  async function run(action: () => Promise<string | undefined>): Promise<void> {
    try {
      const message = await action();
      if (message) toast(message);
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error));
    }
  }

  save.addEventListener('click', () => {
    void run(async () => {
      const name = await askName('Save as mood');
      if (!name) return undefined;
      const mood = moodFromSettings(name, params, BUILTIN_IDS);
      await putMood(mood);
      params.mood = mood.id;
      await load();
      return `Saved the mood "${mood.name}".`;
    });
  });

  remove.addEventListener('click', () => {
    const mood = chosen();
    if (!mood || mood.builtin) return;
    void run(async () => {
      await deleteMood(mood.id);
      // The look stays as it is, so the list shows no mood rather than the wrong one.
      await load();
      return `Deleted the mood "${mood.name}".`;
    });
  });

  // A restored backup brings moods too.
  onPresetsChange(() => void run(async () => (await load(), undefined)));
  void run(async () => (await load(), undefined));

  return {
    refresh,
    applyChosen: () => {
      const mood = chosen();
      if (!mood) return;
      const problems = moodProblems(mood);
      // A mood from an older backup may hold settings this version doesn't know.
      if (problems.length > 0) toast(`Some of this mood was skipped: ${problems.join(' ')}`);
      applyMood(params, mood);
      onApplied();
      refresh();
    },
  };
}
