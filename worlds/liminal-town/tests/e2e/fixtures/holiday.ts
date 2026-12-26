/** Runs in the page, served by Vite. The holiday layer (step 6.1), on and off. */
import type { Group, Object3D } from 'three';
import type { Shot } from '../../../src/engine/io';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

function layer(): Object3D {
  const found = app().town.scene.getObjectByName('holiday');
  if (!found) throw new Error('The town has no holiday layer.');
  return found;
}

function draw(t01: number): Uint8Array {
  const { town, canvas } = app();
  town.renderer.render(t01, 0);
  return readPixels(canvas);
}

/** Every mesh in the town and its vertices. */
function townCounts(): { meshes: number; vertices: number } {
  const counts = { meshes: 0, vertices: 0 };
  app().town.scene.traverse((object) => {
    const geometry = (object as Partial<{ geometry: { getAttribute(name: string): { count: number } | undefined } }>).geometry;
    if (!geometry) return;
    counts.meshes++;
    counts.vertices += geometry.getAttribute('position')?.count ?? 0;
  });
  return counts;
}

export interface OffCheck {
  /** Meshes in the layer with Holiday off. Must be none. */
  built: number;
  /** Holiday off, against the town with the layer taken out of it altogether. */
  withoutLayer: Difference;
  /** Holiday off, against off again after Christmas has been on and drawn. */
  afterChristmas: Difference;
  /** Christmas against off, so a view that sees none of it shows up. */
  christmas: Difference;
  countsMatch: boolean;
}

/** That Off is the town without a holiday, before Christmas is ever turned on and after. */
export function offIsUntouched(view: View): OffCheck {
  const { town } = app();
  const group = layer() as Group;
  town.fly.setView(view);
  town.params.clutter = 1;
  const off = draw(0.37);
  const built = group.children.length;
  const counts = townCounts();

  const parent = group.parent;
  group.removeFromParent();
  const without = draw(0.37);
  parent?.add(group);

  town.params.holiday = 'christmas';
  const on = draw(0.37);
  town.params.holiday = 'off';
  const offAgain = draw(0.37);
  return {
    built,
    withoutLayer: compare(off, without),
    afterChristmas: compare(off, offAgain),
    christmas: compare(off, on),
    countsMatch: JSON.stringify(counts) === JSON.stringify(townCounts()),
  };
}
