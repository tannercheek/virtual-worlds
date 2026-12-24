import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

/** Everything that affects a rendered frame lives in these folders. `main.ts` is outside them. */
const GUARDED_FOLDERS = ['src/engine', 'src/world'];

/** Export file names and `render.json` contain real times. Randomness is still forbidden. */
const MAY_READ_CLOCK = ['src/engine/export.ts'];

// As well as the built-in functions, these catch the three.js helpers that use them.
const RANDOM = /\bMath\.random\b|\.random(Direction)?\(|\bMathUtils\.(rand|seededRandom)|\bcrypto\./;
const CLOCK = /\bDate\.now\b|\bperformance\.now\b|\bnew (THREE\.)?(Date|Clock|Timer)\b/;

function findForbidden(file: string, code: string): string[] {
  const mayReadClock = MAY_READ_CLOCK.includes(file);
  return code.split('\n').flatMap((line, i) => {
    const forbidden = RANDOM.test(line) || (CLOCK.test(line) && !mayReadClock);
    return forbidden ? [`${file}:${i + 1}: ${line.trim()}`] : [];
  });
}

const files = GUARDED_FOLDERS.flatMap((folder) =>
  readdirSync(path.join(ROOT, folder), { recursive: true, encoding: 'utf8' })
    .filter((name) => /\.(ts|js|glsl)$/.test(name))
    .map((name) => path.posix.join(folder, name.split(path.sep).join('/'))),
);

test('nothing that draws a frame uses randomness or the clock', () => {
  const found = files.flatMap((file) =>
    findForbidden(file, readFileSync(path.join(ROOT, file), 'utf8')),
  );
  expect(found).toEqual([]);
});

// Without these, a guard that checked nothing would still pass.
describe('the guard itself', () => {
  test('looks in both folders and their subfolders', () => {
    expect(files).toEqual(
      expect.arrayContaining([
        'src/engine/clock.ts',
        'src/engine/shaders/post.frag.glsl',
        'src/world/zones/downtown.ts',
      ]),
    );
  });

  test.each([
    'const x = Math.random();',
    'const pick = Math.random;',
    'position.randomDirection();',
    'new Vector3().random();',
    'MathUtils.randFloat(0, 1);',
    'MathUtils.seededRandom();',
    'crypto.getRandomValues(bytes);',
  ])('catches randomness everywhere: %s', (line) => {
    expect(findForbidden('src/engine/lights.ts', line)).toHaveLength(1);
    expect(findForbidden('src/world/zones/diner.ts', line)).toHaveLength(1);
    expect(findForbidden('src/engine/export.ts', line)).toHaveLength(1);
  });

  test.each([
    'const now = Date.now();',
    'const now = performance.now();',
    'const now = new Date();',
    'const clock = new Clock();',
    'const timer = new THREE.Timer();',
  ])('catches the clock everywhere except export.ts: %s', (line) => {
    expect(findForbidden('src/engine/lights.ts', line)).toHaveLength(1);
    expect(findForbidden('src/world/export.ts', line)).toHaveLength(1);
    expect(findForbidden('src/engine/export.ts', line)).toEqual([]);
  });

  test('allows the seeded tools, and says where a problem is', () => {
    expect(findForbidden('a.ts', 'const rng = mulberry32(7);\nconst x = rng();')).toEqual([]);
    expect(findForbidden('a.ts', 'ok();\n  Date.now();')).toEqual(['a.ts:2: Date.now();']);
  });
});
