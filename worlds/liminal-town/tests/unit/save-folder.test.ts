import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { BUILTIN_MOODS, BUILTIN_SHOTS } from '../../src/engine/io';
import { describePath, safeName } from '../../src/engine/save-folder';

const BAD_NAMES = [
  ['empty', ''],
  ['dot', '.'],
  ['dot dot', '..'],
  ['parent folder', '../secret'],
  ['nested parent folder', 'a/../../secret'],
  ['Windows parent folder', '..\\secret'],
  ['absolute path', '/etc/passwd'],
  ['Windows absolute path', 'C:\\windows'],
  ['home folder', '~'],
  ['subfolder', 'a/b'],
  ['extension', 'shot.png'],
  ['hidden file', '.env'],
  ['encoded parent folder', '%2e%2e%2fsecret'],
  ['space', 'my shot'],
  ['capital letters', 'Shot'],
  ['accent', 'café'],
  ['look-alike slash', 'a\u2215b'],
  ['emoji', '🌧'],
  ['null byte', 'shot\0'],
  ['trailing newline', 'shot\n'],
  ['too long', 'a'.repeat(201)],
] as const;

describe('safeName', () => {
  test.each(BAD_NAMES)('rejects %s', (_label, name) => {
    expect(() => safeName(name)).toThrow('Names can only use');
  });

  test.each([undefined, null, 5, {}, ['shot']])('rejects a non-text value: %j', (name) => {
    expect(() => safeName(name)).toThrow('Names can only use');
  });

  test.each(['a', 'sodium-night', '2026-11-30_002644_diner-booth_rain-late', 'a'.repeat(200)])(
    'accepts %s',
    (name) => {
      expect(safeName(name)).toBe(name);
    },
  );
});

test('paths inside the save folder are shown the way Finder would show them', () => {
  expect(describePath({ folders: ['stills'], name: 'one', extension: '.png' })).toBe(
    'stills/one.png',
  );
  expect(describePath({ folders: ['presets', 'moods'], name: 'fog', extension: '.json' })).toBe(
    'presets/moods/fog.json',
  );
});

describe('built-in presets', () => {
  const presets = new URL('../../presets/', import.meta.url);

  test('the shots ship inside the app, exactly as the file has them', () => {
    const file: unknown = JSON.parse(readFileSync(new URL('shots.json', presets), 'utf8'));
    expect(BUILTIN_SHOTS).toEqual(file);
  });

  test('every mood file ships inside the app', () => {
    const ids = readdirSync(new URL('moods/', presets))
      .filter((name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -'.json'.length))
      .sort();
    expect(BUILTIN_MOODS.map((mood) => mood.id)).toEqual(ids);
  });
});
