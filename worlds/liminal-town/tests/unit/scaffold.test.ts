import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

interface PackageJson {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

const pkg = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
) as PackageJson;

test('every package is pinned to an exact version', () => {
  const all = { ...pkg.dependencies, ...pkg.devDependencies };
  for (const [name, version] of Object.entries(all)) {
    expect(version, name).toMatch(/^\d+\.\d+\.\d+$/);
  }
});

test('only the approved packages ship with the app', () => {
  expect(Object.keys(pkg.dependencies).sort()).toEqual(['@fontsource/archivo', 'three']);
  expect(pkg.dependencies.three).toBe('0.187.0');
});
