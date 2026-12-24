import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };

/** One indoor shot, one under a lamp, one with the whole crossroads. */
export const WEATHER_SHOTS = ['diner-booth', 'under-the-lamp', 'intersection'].map((id) => {
  const shot = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!shot) throw new Error(`There's no built-in shot called ${id}.`);
  return shot;
});
