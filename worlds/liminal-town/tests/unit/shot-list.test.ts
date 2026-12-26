import type { ShotPerson } from '../../src/engine/person';
import { describe, expect, it } from 'vitest';
import type { Mood, Shot } from '../../src/engine/io';
import { allShots, areasOf, isChanged, moveShot, neighbour, shippedPlace, shownShots } from '../../src/state/shot-list';
import { halve, thumbnailKey } from '../../src/ui/thumbnails';

const shot = (id: string, area: string, builtin = true): Shot => ({
  id,
  name: id.toUpperCase(),
  area,
  p: [0, 1.6, 0],
  yaw: 0,
  pitch: 0,
  fov: 55,
  ...(builtin ? { builtin: true } : {}),
});

// Two areas, as shipped: a1 a2 a3 in "town", b1 b2 in "park".
const BUILTINS = [shot('a1', 'town'), shot('a2', 'town'), shot('b1', 'park'), shot('a3', 'town'), shot('b2', 'park')];
const OWN = [shot('v1', 'town', false)];
const ids = (shots: readonly Shot[]): string[] => shots.map((s) => s.id);

describe('the shot list', () => {
  it('lists built-ins as shipped, then the owner\u2019s own, with nothing changed', () => {
    expect(ids(allShots(BUILTINS, OWN, {}, []))).toEqual(['a1', 'a2', 'b1', 'a3', 'b2', 'v1']);
    expect(areasOf(BUILTINS)).toEqual(['town', 'park']);
  });

  it('lays the owner\u2019s name and mood over a built-in without changing the shipped record', () => {
    const [first] = allShots(BUILTINS, [], { a1: { name: 'Corner', mood: 'rain-late' } }, []);
    expect(first).toMatchObject({ id: 'a1', name: 'Corner', mood: 'rain-late', builtin: true });
    expect(BUILTINS[0]).toEqual(shot('a1', 'town'));
  });

  it('follows the saved order, and puts shots it doesn\u2019t name after, as shipped', () => {
    expect(ids(allShots(BUILTINS, OWN, {}, ['a3', 'v1', 'gone']))).toEqual(['a3', 'v1', 'a1', 'a2', 'b1', 'b2']);
  });

  it('keeps a hidden built-in in the order but out of the rail', () => {
    const all = allShots(BUILTINS, OWN, {}, []);
    expect(ids(shownShots(all, ['a2']))).toEqual(['a1', 'b1', 'a3', 'b2', 'v1']);
    // An own shot is never hidden by id, even if it somehow matched one.
    expect(ids(shownShots(all, ['v1']))).toContain('v1');
  });

  it('moves a shot onto another\u2019s place, the way a dragged thumbnail drops', () => {
    const all = allShots(BUILTINS, OWN, {}, []);
    expect(moveShot(all, 'a1', 'a3')).toEqual(['a2', 'b1', 'a3', 'a1', 'b2', 'v1']);
    expect(moveShot(all, 'v1', 'a1')).toEqual(['v1', 'a1', 'a2', 'b1', 'a3', 'b2']);
    expect(moveShot(all, 'a1', 'a1')).toEqual(ids(all));
  });

  it('finds the neighbour in the same area among the shown shots', () => {
    const shown = shownShots(allShots(BUILTINS, OWN, {}, []), ['a2']);
    expect(neighbour(shown, 'a1', 1)?.id).toBe('a3');
    expect(neighbour(shown, 'a1', -1)).toBeUndefined();
    expect(neighbour(shown, 'v1', -1)?.id).toBe('a3');
    expect(neighbour(shown, 'b2', -1)?.id).toBe('b1');
  });

  it('puts a moved built-in back in its shipped place, leaving the others where they are', () => {
    // a1 dragged to the end of town, and v1 dragged to the front.
    const all = allShots(BUILTINS, OWN, {}, ['v1', 'a2', 'b1', 'a3', 'b2', 'a1']);
    expect(shippedPlace(all, BUILTINS, 'a1')).toEqual(['v1', 'a1', 'a2', 'b1', 'a3', 'b2']);
    // The last of its area goes back after the one shipped before it.
    const lastMoved = allShots(BUILTINS, [], {}, ['a3', 'a1', 'a2', 'b1', 'b2']);
    expect(shippedPlace(lastMoved, BUILTINS, 'a3')).toEqual(['a1', 'a2', 'a3', 'b1', 'b2']);
  });

  it('calls a built-in changed when its name, mood or place differs from shipped', () => {
    const shipped = allShots(BUILTINS, OWN, {}, []);
    expect(BUILTINS.some((s) => isChanged(shipped, BUILTINS, {}, s.id))).toBe(false);
    expect(isChanged(shipped, BUILTINS, { a2: { mood: 'overcast' } }, 'a2')).toBe(true);
    const swapped = allShots(BUILTINS, OWN, {}, moveShot(shipped, 'a1', 'a2'));
    expect(isChanged(swapped, BUILTINS, {}, 'a1')).toBe(true);
    expect(isChanged(swapped, BUILTINS, {}, 'b1')).toBe(false);
    // An own shot moved in front of a built-in doesn't change the built-in.
    const ownFirst = allShots(BUILTINS, OWN, {}, moveShot(shipped, 'v1', 'a1'));
    expect(isChanged(ownFirst, BUILTINS, {}, 'a1')).toBe(false);
  });
});

describe('thumbnail keys', () => {
  const MAN: ShotPerson = { who: 'hoodie', pose: 'standing', p: [1, 0, 2], facing: 0 };
  const rain: Mood = { id: 'rain-late', name: 'Rain, late', values: { rain: 1, fog: 0.06 } };

  it('stay the same for a new name or a new place in the list', () => {
    const key = thumbnailKey(shot('a1', 'town'), rain, 'world');
    expect(thumbnailKey({ ...shot('a1', 'town'), name: 'Other' }, rain, 'world')).toBe(key);
    // The order a mood lists its values in doesn't matter either.
    expect(thumbnailKey(shot('a1', 'town'), { ...rain, values: { fog: 0.06, rain: 1 } }, 'world')).toBe(key);
  });

  it('change with the view, the person, the mood\u2019s values and the town', () => {
    const base = shot('a1', 'town');
    const key = thumbnailKey(base, rain, 'world');
    const changed = [
      thumbnailKey({ ...base, yaw: 0.1 }, rain, 'world'),
      thumbnailKey({ ...base, p: [0, 1.7, 0] }, rain, 'world'),
      thumbnailKey({ ...base, fov: 60 }, rain, 'world'),
      thumbnailKey({ ...base, person: MAN }, rain, 'world'),
      thumbnailKey({ ...base, person: { ...MAN, facing: 90 } }, rain, 'world'),
      thumbnailKey({ ...base, person: { ...MAN, pose: 'sitting' } }, rain, 'world'),
      thumbnailKey(base, { ...rain, values: { rain: 0.5, fog: 0.06 } }, 'world'),
      thumbnailKey(base, undefined, 'world'),
      thumbnailKey(base, rain, 'world 2'),
    ];
    expect(new Set([key, ...changed]).size).toBe(changed.length + 1);
  });

  it('halve averages each square of four pixels', () => {
    const pixels = new Uint8Array([0, 0, 0, 255, 4, 8, 12, 255, 8, 16, 24, 255, 12, 24, 36, 255]);
    expect(halve({ width: 2, height: 2, pixels })).toEqual({
      width: 1,
      height: 1,
      pixels: new Uint8Array([6, 12, 18, 255]),
    });
  });
});
