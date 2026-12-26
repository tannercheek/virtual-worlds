import {
  AnimationMixer,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  SkinnedMesh,
  Vector3,
  type AnimationClip,
  type Material,
  type Object3D,
} from 'three';
import { MODEL_FILES } from 'virtual:liminal-models';
import type { PersonPose, Who } from '../../engine/person';
import { gradeColor } from './grade';
import { PACKS } from './manifest';
import { PERSON_FILES, RESTING, type PersonFileId } from './people-files';
import { strike, type Reach } from './skeleton';

/**
 * The person's models (step 7.5): loaded like the others, then frozen in a pose and made into
 * one plain mesh with the town's muted colours, and how far each corner goes as he breathes or
 * shifts his weight. Nothing here can stop the app: with no pack,
 * the procedural figure stands in.
 */

interface Character {
  scene: Object3D;
  rest: AnimationClip;
  /** Puts every bone back where the file had it, ready for the next pose. */
  reset: () => void;
}

/** Everyone who can be placed, or fewer if files are missing. */
export interface PeopleModels {
  /** One mesh's worth of a person in a pose, or null when the stand-in has to do. */
  shape: (who: Who, pose: PersonPose) => BufferGeometry | null;
}

/** He's this tall standing, shoes to hair (DESIGN §6). */
export const PERSON_HEIGHT = 1.78;

/** Whose top half and whose legs make each person. */
const MADE_OF: Readonly<Record<Who, { top: PersonFileId; legs: PersonFileId }>> = {
  hoodie: { top: 'person-hoodie', legs: 'person-trousers' },
  suit: { top: 'person-suit', legs: 'person-suit' },
};

const LEGS = /legs|pants|feet/i;
/** The pack's suit carries one. Nobody here does (DESIGN §17). */
const WEAPON = /pistol/i;
/** Painted as skin, so he has no face (DESIGN §11). */
const FACE = /^(eye|eyebrows)$/i;

export async function loadPeople(
  files: Readonly<Record<string, string | null>> = MODEL_FILES,
): Promise<PeopleModels> {
  const characters = new Map<PersonFileId, Character>();
  const missing: string[] = [];
  await Promise.all(
    PERSON_FILES.map(async ({ id, file }) => {
      const url = files[id];
      if (!url) {
        missing.push(file);
        return;
      }
      try {
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        const { scene, animations } = await new GLTFLoader().loadAsync(url);
        const rest = animations.find(({ name }) => name === RESTING);
        if (!rest) throw new Error(`it has no "${RESTING}" pose`);
        characters.set(id, { scene, rest, reset: resetter(scene) });
      } catch (error) {
        console.warn(`Couldn't use ${decodeURIComponent(url)} (${String(error)}), so the person uses the procedural stand-in.`);
      }
    }),
  );
  if (missing.length > 0) {
    const pack = PACKS['quaternius-modular-men'];
    console.warn(
      `${pack.name} isn't in assets/models/${pack.folder}/ (download it from ${pack.url}; missing ${missing.sort().join(', ')}), so the person uses the procedural stand-in.`,
    );
  }

  // Made the first time each is wanted, then kept: most visits want one or none.
  const shapes = new Map<string, BufferGeometry | null>();
  return {
    shape: (who, pose) => {
      const key = `${who}/${pose}`;
      const known = shapes.get(key);
      if (known !== undefined) return known;
      const [top, legs] = [characters.get(MADE_OF[who].top), characters.get(MADE_OF[who].legs)];
      const made = top && legs ? freeze(top, legs, pose) : null;
      shapes.set(key, made);
      return made;
    },
  };
}

function resetter(scene: Object3D): () => void {
  const kept: (() => void)[] = [];
  scene.traverse((object) => {
    const [position, turn, scale] = [object.position.clone(), object.quaternion.clone(), object.scale.clone()];
    kept.push(() => {
      object.position.copy(position);
      object.quaternion.copy(turn);
      object.scale.copy(scale);
    });
  });
  return () => kept.forEach((restore) => restore());
}

interface Skin {
  positions: number[];
  colors: number[];
}

/** The two halves in a pose, as one mesh standing (or sitting) on y = 0 at its real size. */
function freeze(top: Character, legs: Character, pose: PersonPose): BufferGeometry {
  const standing = bothHalves(top, legs, 'standing');
  const [low, high] = heights(standing.positions);
  const scale = PERSON_HEIGHT / (high - low);
  const { positions, colors } = pose === 'standing' ? standing : bothHalves(top, legs, pose);
  // Sitting, y = 0 is the seat: the underside of his thighs, not his shoes.
  const ground = pose === 'sitting' ? seatHeight(positions) : heights(positions)[0];
  const geometry = new BufferGeometry();
  const placed = positions.map((value, i) => (i % 3 === 1 ? value - ground : value) * scale);
  /** From where he rests to the far end of a movement. */
  const moved = (at: Reach): number[] =>
    bothHalves(top, legs, pose, at).positions.map((value, i) => (value - (positions[i] ?? value)) * scale);
  geometry.setAttribute('position', new Float32BufferAttribute(placed, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array((placed.length / 3) * 2), 2));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('aBreath', new Float32BufferAttribute(moved('breath'), 3));
  // Sitting, he only breathes.
  const still = placed.map(() => 0);
  const [left, right] = pose === 'sitting' ? [still, still] : [moved('left foot'), moved('right foot')];
  // A curve through right, rest and left, so he passes through the middle without a hitch.
  const swing = left.map((value, i) => (value - (right[i] ?? 0)) / 2);
  const settle = left.map((value, i) => (value + (right[i] ?? 0)) / 2);
  geometry.setAttribute('aSwing', new Float32BufferAttribute(swing, 3));
  geometry.setAttribute('aSettle', new Float32BufferAttribute(settle, 3));
  // No shared corners, so every face is flat, as on the PS1.
  geometry.computeVertexNormals();
  return geometry;
}

function bothHalves(top: Character, legs: Character, pose: PersonPose, at?: Reach): Skin {
  const skin: Skin = { positions: [], colors: [] };
  gather(top, [pose, at], (name) => legs === top || !LEGS.test(name), skin);
  if (legs !== top) gather(legs, [pose, at], (name) => LEGS.test(name), skin);
  return skin;
}

/** Adds the wanted parts of a character, in a pose, as plain triangles. */
function gather(
  { scene, rest, reset }: Character,
  held: [pose: PersonPose, at?: Reach],
  wanted: (name: string) => boolean,
  into: Skin,
): void {
  const mixer = new AnimationMixer(scene);
  mixer.clipAction(rest).play();
  mixer.setTime(0);
  strike(scene, ...held);

  const meshes: { mesh: SkinnedMesh; name: string }[] = [];
  let bare = new Color(0.5, 0.4, 0.3);
  scene.traverse((object) => {
    if (!(object instanceof SkinnedMesh)) return;
    const material = object.material as Material & { color: Color };
    if (material.name === 'Skin') bare = material.color;
    // Each material is a mesh of its own, under a node named after the part of the body.
    const name = `${object.name} ${object.parent?.name ?? ''}`;
    if (!WEAPON.test(name) && wanted(name)) meshes.push({ mesh: object, name });
  });

  const corner = new Vector3();
  for (const { mesh } of meshes) {
    const { index } = mesh.geometry;
    const material = mesh.material as Material & { color: Color };
    const color = townColor(FACE.test(material.name) ? bare : material.color);
    const count = index ? index.count : mesh.geometry.getAttribute('position').count;
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(index ? index.getX(i) : i, corner).applyMatrix4(mesh.matrixWorld);
      into.positions.push(corner.x, corner.y, corner.z);
      into.colors.push(...color);
    }
  }
  mixer.stopAllAction();
  reset();
}

/** glTF gives colours as amounts of light. The town works in display values (CLAUDE.md). */
const display = (light: number): number => (light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055);

function townColor({ r, g, b }: Color): [number, number, number] {
  return gradeColor([display(r), display(g), display(b)], PACKS['quaternius-modular-men'].grade);
}

function heights(positions: readonly number[]): [low: number, high: number] {
  let [low, high] = [Infinity, -Infinity];
  for (let i = 1; i < positions.length; i += 3) {
    low = Math.min(low, positions[i] ?? low);
    high = Math.max(high, positions[i] ?? high);
  }
  return [low, high];
}

/** The lowest part of him within a hand of his middle, where his weight is. */
function seatHeight(positions: readonly number[]): number {
  let lowest = Infinity;
  for (let i = 0; i < positions.length; i += 3) {
    const [x = 0, y = 0, z = 0] = positions.slice(i, i + 3);
    if (Math.abs(x) < 0.25 && Math.abs(z) < 0.15) lowest = Math.min(lowest, y);
  }
  return lowest;
}
