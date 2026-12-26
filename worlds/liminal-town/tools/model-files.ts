/**
 * Reads `assets/models/` from disk and works out which files the manifest uses (SPEC §6.14).
 * Shared by the build plugin and `npm run assets:report`. Runs in Node, never in the app.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { findModelFile, referencedFiles } from '../src/world/assets/find.ts';
import { MODELS, PACKS, type ModelEntry } from '../src/world/assets/manifest.ts';
import { PERSON_FILES, type PersonFile } from '../src/world/assets/people-files.ts';

export interface UsedModel {
  entry: ModelEntry | PersonFile;
  /** The model file, relative to the models folder. Null when the pack or file is missing. */
  file: string | null;
  /** The model file and every file it loads, relative to the models folder. */
  files: string[];
}

/** Every file under the folder, relative to it with forward slashes. None if it's missing. */
export function listFiles(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((item) => item.isFile())
    .map((item) => path.relative(folder, path.join(item.parentPath, item.name)).split(path.sep).join('/'))
    .sort();
}

/** Each manifest entry's file and each of the person's, and the files they need, that exist in `folder`. */
export function findUsedModels(folder: string): UsedModel[] {
  const files = listFiles(folder);
  const present = new Set(files);
  return [...MODELS, ...PERSON_FILES].map((entry) => {
    const file = findModelFile(files, entry, PACKS[entry.pack]);
    if (file === null) return { entry, file, files: [] };
    const needed = new Set<string>();
    const queue = [file];
    for (let next = queue.pop(); next !== undefined; next = queue.pop()) {
      if (needed.has(next) || !present.has(next)) continue;
      needed.add(next);
      queue.push(...referencedFiles(next, readFileSync(path.join(folder, next))));
    }
    return { entry, file, files: [...needed].sort() };
  });
}

/** A path relative to the page, each part made safe for an address (Kenney's have spaces). */
export function addressOf(...parts: string[]): string {
  return parts
    .flatMap((part) => part.split('/'))
    .filter((part) => part !== '')
    // Vite's own server doesn't find a file whose `@` is written as %40, and `@` is allowed as it is.
    .map((part) => encodeURIComponent(part).replaceAll('%40', '@'))
    .join('/');
}
