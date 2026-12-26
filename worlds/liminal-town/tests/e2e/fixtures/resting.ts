/** Runs in the page, served by Vite. The person's small movements at rest (step 7.5b). */
import { Mesh, Vector3, type BufferGeometry } from 'three';
import { frameCount, type FrameRate } from '../../../src/engine/clock';
import { PEOPLE, PERSON_POSES, type PersonPose, type Rest, type Who } from '../../../src/engine/person';
import { psxMaterial } from '../../../src/engine/psx-material';
import { personParams } from '../../../src/state/person';
import { loadPeople } from '../../../src/world/assets/people';
import { compare, readPixels, type Difference } from './pixels';

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

/** Three metres in front of him, with nothing else in the picture that changes with time. */
function show(who: Who, pose: PersonPose, resting: Rest, loop: number): void {
  const { town } = app();
  const p: [number, number, number] = [14.5, pose === 'sitting' ? 0.6 : 0.15, 4.6];
  const still = { rain: 0, snow: 0, wind: 0, lampFlicker: 0, interiorFlicker: 0, clutter: 0, animStep: 1 };
  Object.assign(town.params, still, { loop }, personParams({ who, pose, resting, p, facing: 270 }));
  const yaw = (290 * Math.PI) / 180;
  town.fly.setView({ p: [p[0] + Math.sin(yaw) * 3, 1.3, p[2] + Math.cos(yaw) * 3], yaw, pitch: 0, fov: 45 });
}

function draw(t01: number): Uint8Array {
  const { town, canvas } = app();
  town.renderer.render(t01, 0);
  return readPixels(canvas);
}

/** Every pose, both movements, in the shortest and the longest loop. */
export function seams(): { name: string; seam: Difference; midway: Difference }[] {
  return PERSON_POSES.flatMap(({ pose }) =>
    (['breathing', 'shifting'] as const).flatMap((resting) =>
      [2, 20].map((loop) => {
        show('hoodie', pose, resting, loop);
        const start = draw(0);
        // A full breath in, whichever breath it is, or all his weight on one foot.
        const breaths = Math.max(1, Math.round(loop * 0.23));
        const far = resting === 'breathing' || pose === 'sitting' ? 0.4 / breaths : loop === 2 ? 0.25 : 0.125;
        return { name: `${pose}, ${resting}, ${loop} s`, seam: compare(start, draw(1)), midway: compare(start, draw(far)) };
      }),
    ),
  );
}

export function stillAndHeld(): { still: Difference[]; moving: Difference; held: Difference } {
  const { town, canvas } = app();
  const mesh = town.scene.getObjectByName('person') as Mesh;
  // Drawn with the plain material he had before, which knows nothing of the movements.
  const plain = psxMaterial({ vertexColors: true, wet: true });
  const drawPlain = (t01: number): Uint8Array => {
    const kept = mesh.material;
    Object.defineProperty(mesh, 'material', { configurable: true, get: () => plain, set: () => undefined });
    const pixels = draw(t01);
    Object.defineProperty(mesh, 'material', { configurable: true, writable: true, enumerable: true, value: kept });
    return pixels;
  };
  const still = PERSON_POSES.flatMap(({ pose }) =>
    [0, 0.4].map((t01) => {
      show('suit', pose, 'still', 4);
      return compare(draw(t01), drawPlain(t01));
    }),
  );
  show('suit', 'standing', 'breathing', 4);
  const moving = compare(draw(0.4), drawPlain(0.4));
  // The app's own drawing, two frames of a group of three.
  Object.assign(town.params, { animStep: 3, grain: 0 });
  const count = frameCount(town.params.loop, town.params.fps as FrameRate);
  const at = (frame: number): Uint8Array => {
    town.drawAt(frame / count);
    return readPixels(canvas);
  };
  return { still, moving, held: compare(at(15), at(17)) };
}

/** The furthest any corner goes, in metres, for each man in each pose. */
export async function furthest(): Promise<
  { name: string; breath: number; weight: number; slide: number; feet: number; seat: number }[]
> {
  const people = await loadPeople();
  return PEOPLE.flatMap(({ who }) =>
    PERSON_POSES.map(({ pose }) => {
      const shape = people.shape(who, pose);
      if (!shape) throw new Error('His files are missing.');
      const [breath, weight] = [moves(shape, 'breath'), moves(shape, 'weight')];
      const position = shape.getAttribute('position');
      const all = Array.from({ length: position.count }, (_, i) => i);
      const lowest = Math.min(...all.map((i) => position.getY(i)));
      const most = (some: number[], of = [breath, weight]) =>
        some.reduce((far, i) => Math.max(far, ...of.map((moved) => moved[i] ?? 0)), 0);
      // His soles, up to the thickness of a shoe.
      const soles = all.filter((i) => position.getY(i) < lowest + 0.04);
      return {
        name: `${who}, ${pose}`,
        breath: breath.reduce((a, b) => Math.max(a, b), 0),
        weight: weight.reduce((a, b) => Math.max(a, b), 0),
        slide: most(soles, [moves(shape, 'breath', true), moves(shape, 'weight', true)]),
        feet: most(soles),
        seat: pose === 'sitting' ? most(all.filter((i) => Math.abs(position.getY(i)) < 0.03 && Math.abs(position.getZ(i)) < 0.15)) : 0,
      };
    }),
  );
}

/** How far each corner goes, or only how far along the ground. */
function moves(shape: BufferGeometry, which: 'breath' | 'weight', along = false): number[] {
  const [breath, swing, settle] = ['aBreath', 'aSwing', 'aSettle'].map((name) => shape.getAttribute(name));
  if (!breath || !swing || !settle) throw new Error('He has no movements.');
  const [a, b] = [new Vector3(), new Vector3()];
  const far = ({ x, y, z }: Vector3) => (along ? Math.hypot(x, z) : Math.hypot(x, y, z));
  return Array.from({ length: breath.count }, (_, i) => {
    if (which === 'breath') return far(a.fromBufferAttribute(breath, i));
    b.fromBufferAttribute(settle, i);
    const left = far(a.fromBufferAttribute(swing, i).add(b));
    return Math.max(left, far(a.fromBufferAttribute(swing, i).negate().add(b)));
  });
}
