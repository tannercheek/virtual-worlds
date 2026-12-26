/** Runs in the page, served by Vite. The placed person (step 7.5), cut out of the real picture. */
import type { Shot } from '../../../src/engine/io';
import { wholeDegrees, type ShotPerson } from '../../../src/engine/person';
import type { Params } from '../../../src/state/params';
import { personParams } from '../../../src/state/person';
import { placeAt } from '../../../src/world/place-person';

export interface PersonCell {
  label: string;
  person: ShotPerson;
  /** From the person to the camera: metres, degrees round from the way he faces, and up. */
  away: number;
  round: number;
  up?: number;
  fov?: number;
  look?: Partial<Params>;
  /** The place in the loop, or several drawn over each other to show how far he moves. */
  at?: number | readonly number[];
}

/** One cut-out for each cell, in rows, with crisp pixels. The person is in the middle. */
export function personSheet(cells: readonly PersonCell[], columns: number): string {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  const [width, height, label] = [400, 540, 28];
  const sheet = document.createElement('canvas');
  sheet.width = width * columns;
  sheet.height = (height + label) * Math.ceil(cells.length / columns);
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '15px sans-serif';
  const kept = { ...town.params };
  cells.forEach(({ label: text, person, away, round, up = 0.7, fov = 40, look, at = 0.37 }, i) => {
    Object.assign(town.params, kept, look, personParams(person));
    const yaw = ((person.facing + round) * Math.PI) / 180;
    const [x, y, z] = person.p;
    const middle = person.pose === 'sitting' ? 0.3 : 0.95;
    town.fly.setView({
      p: [x + Math.sin(yaw) * away, y + middle + up, z + Math.cos(yaw) * away],
      yaw,
      pitch: -Math.atan2(up, away),
      fov,
    });
    town.renderer.post.apply(town.params);
    const left = (i % columns) * width;
    const top = Math.floor(i / columns) * (height + label);
    const cut = (canvas.height * width) / height;
    context.fillStyle = '#ddd';
    context.fillText(text, left + 8, top + 19);
    [at].flat().forEach((t01, layer) => {
      town.renderer.render(t01, 53);
      context.globalAlpha = 1 / (layer + 1);
      context.drawImage(canvas, (canvas.width - cut) / 2, 0, cut, canvas.height, left, top + label, width, height);
    });
    context.globalAlpha = 1;
  });
  Object.assign(town.params, kept);
  return sheet.toDataURL('image/png');
}

export interface SceneCell {
  label: string;
  view: Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;
  /** Where the picture is clicked to place him, −1 to 1 across and up. */
  click: { x: number; y: number };
  who: ShotPerson['who'];
  pose: ShotPerson['pose'];
  /** Degrees he's turned from the way he's put. */
  turn?: number;
  look?: Partial<Params>;
}

/** Whole pictures with him placed by a click, as the owner does it. Two across, or `columns`. */
export function sceneSheet(cells: readonly SceneCell[], columns = 2): { png: string; missed: string[] } {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  const [width, height, label] = [768, 432, 28];
  const sheet = document.createElement('canvas');
  sheet.width = width * columns;
  sheet.height = (height + label) * Math.ceil(cells.length / columns);
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '15px sans-serif';
  const kept = { ...town.params };
  const missed: string[] = [];
  cells.forEach(({ label: text, view, click, who, pose, turn = 0, look }, i) => {
    Object.assign(town.params, kept, look);
    town.fly.setView(view);
    const placed = placeAt(town.scene, town.fly.camera, click, { pose, facing: undefined });
    if (!placed) missed.push(text);
    else Object.assign(town.params, personParams({ who, pose, p: placed.p, facing: wholeDegrees(placed.facing + turn) }));
    town.renderer.post.apply(town.params);
    town.renderer.render(0.37, 53);
    const left = (i % columns) * width;
    const top = Math.floor(i / columns) * (height + label);
    context.fillStyle = '#ddd';
    context.fillText(text, left + 8, top + 19);
    context.drawImage(canvas, left, top + label, width, height);
  });
  Object.assign(town.params, kept);
  return { png: sheet.toDataURL('image/png'), missed };
}
