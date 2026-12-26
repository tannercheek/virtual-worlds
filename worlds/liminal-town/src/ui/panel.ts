import type { Mood } from '../engine/io';
import {
  GROUPS,
  SCHEMA,
  isShown,
  setFromText,
  type Entry,
  type Group,
  type ParamKey,
  type Params,
} from '../state/params';

/** The sections open at start, as in the prototype. */
const OPEN: readonly Group[] = ['Atmosphere', 'Weather', 'Loop & export'];

export interface Panel {
  /** Shows every setting's current value, after a mood, a paste or a shot changed them. */
  sync: () => void;
  /** Fills the mood list. */
  setMoods: (moods: readonly Mood[]) => void;
  /** A section's body, for rows that aren't settings, such as the mood buttons. */
  section: (group: Group) => HTMLElement;
}

function format(entry: Entry, value: number | string): string {
  if (entry.type !== 'range' || typeof value !== 'number') return '';
  if (entry.step >= 1) return String(value);
  return value.toFixed(entry.step < 0.01 ? 3 : 2);
}

function control(entry: Entry): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const id = `p-${entry.key}`;
  const label = document.createElement('label');
  label.htmlFor = id;
  label.textContent = entry.label;

  let input: HTMLInputElement | HTMLSelectElement;
  if (entry.type === 'select') {
    input = document.createElement('select');
    for (const option of entry.options) {
      input.add(new Option(option.label, String(option.value)));
    }
  } else {
    input = document.createElement('input');
    input.type = entry.type;
    if (entry.type === 'range') {
      input.min = String(entry.min);
      input.max = String(entry.max);
      input.step = String(entry.step);
      const shown = document.createElement('b');
      shown.id = `v-${entry.key}`;
      label.append(shown);
    }
  }
  input.id = id;
  input.dataset.key = entry.key;
  row.append(label, input);
  return row;
}

/**
 * The rail's settings sections (SPEC §7), made from the schema: Atmosphere, Weather,
 * Lights, PSX look, Camera, and Loop & export. `onChange` hears about each setting the
 * owner changes, after the new value is in `params`.
 */
export function mountPanel(
  rail: HTMLElement,
  params: Params,
  onChange: (key: ParamKey) => void,
): Panel {
  const sections = new Map<Group, HTMLElement>();
  const inputs = new Map<ParamKey, HTMLInputElement | HTMLSelectElement>();

  for (const group of GROUPS) {
    const entries = SCHEMA.filter((entry) => entry.group === group && isShown(entry));
    if (entries.length === 0) continue;
    const details = document.createElement('details');
    details.open = OPEN.includes(group);
    details.setAttribute('aria-label', group);
    const summary = document.createElement('summary');
    summary.textContent = group;
    details.append(summary);
    for (const entry of entries) {
      const row = control(entry);
      details.append(row);
      const input = row.querySelector<HTMLInputElement | HTMLSelectElement>('input, select');
      if (input) inputs.set(entry.key, input);
    }
    rail.append(details);
    sections.set(group, details);
  }

  function show(key: ParamKey): void {
    const input = inputs.get(key);
    const entry = SCHEMA.find((candidate) => candidate.key === key);
    if (!input || !entry) return;
    const value = params[key];
    input.value = String(value);
    const shown = document.getElementById(`v-${key}`);
    if (shown) shown.textContent = format(entry, value);
  }

  // Colour pickers report every step of a drag as `input`, like sliders, so one event does.
  rail.addEventListener('input', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) return;
    const key = target.dataset.key as ParamKey | undefined;
    if (!key || !inputs.has(key)) return;
    setFromText(params, key, target.value);
    show(key);
    onChange(key);
  });

  const sync = (): void => {
    for (const key of inputs.keys()) show(key);
  };
  sync();

  return {
    sync,
    setMoods: (moods) => {
      const select = inputs.get('mood');
      if (!(select instanceof HTMLSelectElement)) return;
      select.replaceChildren(...moods.map((mood) => new Option(mood.name, mood.id)));
      show('mood');
    },
    section: (group) => {
      const found = sections.get(group);
      if (!found) throw new Error(`The panel has no ${group} section.`);
      return found;
    },
  };
}
