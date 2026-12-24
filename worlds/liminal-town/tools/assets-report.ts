/**
 * `npm run assets:report`: writes assets/ASSETS.md, the list of every model file the town
 * uses, its pack, where to get it and its licence (SPEC §6.14). Run it whenever the
 * manifest changes.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PACKS } from '../src/world/assets/manifest.ts';
import { findUsedModels } from './model-files.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const used = findUsedModels(path.join(ROOT, 'assets', 'models'));

const lines = [
  '# Assets',
  '',
  '> Made by `npm run assets:report` from `src/world/assets/manifest.ts` and the packs in',
  '> `assets/models/`. Don\'t edit it by hand: run the report again instead.',
  '',
  'Every model is CC0: free for any use, with no credit required. A model whose pack is',
  'missing uses its procedural stand-in, so the app works with none of them.',
  '',
  '## Packs',
  '',
  '| Pack | Download | Folder | Licence | Models used | Found |',
  '|---|---|---|---|---|---|',
  ...Object.entries(PACKS).map(([id, pack]) => {
    const models = used.filter(({ entry }) => entry.pack === id);
    const found = models.filter(({ file }) => file !== null).length;
    return `| ${pack.name} | ${pack.url} | \`assets/models/${pack.folder}/\` | ${pack.licence} | ${models.length} | ${found} of ${models.length} |`;
  }),
  '',
  '## Models',
  '',
  '| Model | Pack | File | Also loads | Stand-in |',
  '|---|---|---|---|---|',
  ...used.map(({ entry, file, files }) => {
    const extra = files.filter((name) => name !== file).map((name) => `\`${name}\``).join(', ') || '—';
    const where = file === null ? '*missing: uses its stand-in*' : `\`${file}\``;
    return `| ${entry.id} | ${PACKS[entry.pack].name} | ${where} | ${extra} | ${entry.fallback} |`;
  }),
  '',
  '## Files the site needs',
  '',
  'Only these files are copied into the built app, and only files in git reach the site. To',
  'show the models online, these must be committed. The rest of each pack can stay local.',
  '',
  ...[...new Set(used.flatMap(({ files }) => files))].sort().map((name) => `- \`assets/models/${name}\``),
  '',
];

writeFileSync(path.join(ROOT, 'assets', 'ASSETS.md'), lines.join('\n'));
const total = used.filter(({ file }) => file !== null).length;
console.log(`Wrote assets/ASSETS.md: ${total} of ${used.length} models found.`);
