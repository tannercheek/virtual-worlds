/**
 * The browser's copy of the owner's presets (SPEC §6.11): what io.ts and shot-store.ts both
 * build on, so every change goes through one queue and tells the UI the same way.
 */

export type JsonObject = Record<string, unknown>;

export function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------- one change at a time

let lastChange: Promise<unknown> = Promise.resolve();

/** Queues every change, so two quick ones can't overwrite each other's work. */
export function oneAtATime<T>(change: () => Promise<T>): Promise<T> {
  const result = lastChange.then(change);
  lastChange = result.catch(() => undefined);
  return result;
}

// ---------------------------------------------------------------- telling the UI

const listeners = new Set<() => void>();

/** Calls `listener` after any change to the owner's shots or moods. Returns a way to stop. */
export function onPresetsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function announce(): void {
  listeners.forEach((listener) => listener());
}

// ---------------------------------------------------------------- reading and keeping

/** What's kept under `key`, or `empty` if there's nothing there or it was damaged. */
export function readBrowser<T>(key: string, isValid: (value: unknown) => value is T, empty: T): T {
  const text = localStorage.getItem(key);
  if (text === null) return empty;
  try {
    const value: unknown = JSON.parse(text);
    if (isValid(value)) return value;
  } catch {
    // Handled the same as a wrong shape, below.
  }
  console.warn(`The browser's copy of your ${key.split(':')[1]} was damaged, so it was ignored.`);
  return empty;
}

export function keepBrowser(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}
