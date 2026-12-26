import { Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import type { PersonPose } from '../../engine/person';

/**
 * Poses for the Modular Men's skeleton (step 7.5). Each starts from the pack's quiet standing
 * pose. He faces +z, his left is +x. Distances are in the model's own size, about 1.8 m tall.
 */

const X = new Vector3(1, 0, 0);
const Z = new Vector3(0, 0, 1);

function bone(root: Object3D, name: string): Object3D {
  // three.js takes the dots out of names when it loads a file.
  const found = root.getObjectByName(name.replace('.', ''));
  if (!found) throw new Error(`The person's skeleton has no "${name}".`);
  return found;
}

const placeOf = (object: Object3D): Vector3 => object.getWorldPosition(new Vector3());

/** Turns a bone, and everything it carries, by a turn given in the world's directions. */
function turn(target: Object3D, by: Quaternion): void {
  const parent = target.parent?.getWorldQuaternion(new Quaternion()) ?? new Quaternion();
  target.quaternion.premultiply(parent.clone().invert().multiply(by).multiply(parent));
  target.updateMatrixWorld(true);
}

/** Tips a bone forwards, in degrees. Less than 0 is back. */
const tip = (target: Object3D, degrees: number): void =>
  turn(target, new Quaternion().setFromAxisAngle(X, (degrees * Math.PI) / 180));

/** Leans a bone towards his left, in degrees. Less than 0 is right. */
const lean = (target: Object3D, degrees: number): void =>
  turn(target, new Quaternion().setFromAxisAngle(Z, (-degrees * Math.PI) / 180));

/** Moves a bone, and everything it carries, by metres in the world's directions. */
function shift(target: Object3D, by: Vector3): void {
  const to = placeOf(target).add(by);
  target.position.copy(target.parent?.worldToLocal(to) ?? to);
  target.updateMatrixWorld(true);
}

/** Turns `target` so that what was at `from` lies towards `to`. */
function point(target: Object3D, from: Vector3, to: Vector3): void {
  const origin = placeOf(target);
  turn(target, new Quaternion().setFromUnitVectors(from.clone().sub(origin).normalize(), to.clone().sub(origin).normalize()));
}

/** Bends an arm or a leg so that its `end` is at `wrist`, with its middle joint pushed out towards `elbow`. */
function reach(upper: Object3D, lower: Object3D, end: () => Vector3, wrist: Vector3, elbow: Vector3): void {
  const shoulder = placeOf(upper);
  const upperLength = shoulder.distanceTo(placeOf(lower));
  const lowerLength = placeOf(lower).distanceTo(end());
  const line = wrist.clone().sub(shoulder);
  const away = Math.min(line.length(), (upperLength + lowerLength) * 0.999);
  line.normalize();
  const along = (upperLength ** 2 - lowerLength ** 2 + away ** 2) / (2 * away);
  const out = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
  const side = elbow.clone().addScaledVector(line, -elbow.dot(line)).normalize();
  const bend = shoulder.clone().addScaledVector(line, along).addScaledVector(side, out);
  point(upper, placeOf(lower), bend);
  point(lower, end(), shoulder.clone().addScaledVector(line, away));
}

/** The feet aren't carried by the legs in this skeleton, so they're moved along afterwards. */
function carryFeet(root: Object3D, move: () => void): void {
  const feet = ['L', 'R'].map((side) => {
    const shin = bone(root, `LowerLeg.${side}`);
    const foot = bone(root, `Foot.${side}`);
    return { shin, foot, kept: shin.matrixWorld.clone().invert().multiply(foot.matrixWorld) };
  });
  move();
  for (const { shin, foot, kept } of feet) {
    const parent = foot.parent?.matrixWorld ?? new Matrix4();
    new Matrix4()
      .multiplyMatrices(parent.clone().invert(), shin.matrixWorld)
      .multiply(kept)
      .decompose(foot.position, foot.quaternion, foot.scale);
    foot.updateMatrixWorld(true);
  }
}

interface Hands {
  /** Out from his middle, up from his hips, and forwards. */
  wrist: readonly [number, number, number];
  elbow: readonly [number, number, number];
}

/** Hands that rest on something stay there while the rest of him moves. */
const HANDS: Partial<Record<PersonPose, Hands>> = {
  pockets: { wrist: [0.15, -0.07, 0.05], elbow: [1, 0, -0.55] },
  sitting: { wrist: [0.17, 0.1, 0.33], elbow: [1, 0, -0.35] },
};

function restHands(root: Object3D, pose: PersonPose): Object3D[] {
  const hands = HANDS[pose];
  return hands ? arms(root, hands) : [];
}

/** Both arms, reaching for the same place on either side. */
function arms(root: Object3D, { wrist: [x, y, z], elbow }: Hands): Object3D[] {
  const middle = placeOf(bone(root, 'Hips'));
  return (['L', 'R'] as const).map((side) => {
    const out = side === 'L' ? 1 : -1;
    const hand = bone(root, `Wrist.${side}`);
    reach(
      bone(root, `UpperArm.${side}`),
      bone(root, `LowerArm.${side}`),
      () => placeOf(hand),
      new Vector3(middle.x + out * x, middle.y + y, middle.z + z),
      new Vector3(out * elbow[0], elbow[1], elbow[2]),
    );
    return hand;
  });
}

const POSES: Readonly<Record<PersonPose, (root: Object3D) => void>> = {
  standing: () => undefined,
  pockets: (root) => {
    tip(bone(root, 'Neck'), 8);
    // Shrunk to nothing: at the pocket's edge there's only the sleeve to see.
    for (const hand of restHands(root, 'pockets')) hand.scale.setScalar(0.02);
  },
  'looking-up': (root) => {
    tip(bone(root, 'Torso'), -6);
    tip(bone(root, 'Neck'), -18);
    tip(bone(root, 'Head'), -24);
  },
  sitting: (root) => {
    carryFeet(root, () => {
      for (const side of ['L', 'R']) {
        const [thigh, shin] = [bone(root, `UpperLeg.${side}`), bone(root, `LowerLeg.${side}`)];
        const hip = placeOf(thigh);
        const out = side === 'L' ? 1 : -1;
        const length = hip.distanceTo(placeOf(shin));
        // Where the ankle is, as the shin sees it: the foot itself only follows at the end.
        const ankle = shin.worldToLocal(placeOf(bone(root, `Foot.${side}`)));
        point(thigh, placeOf(shin), hip.clone().add(new Vector3(out * 0.06, 0, 1).multiplyScalar(length)));
        const knee = placeOf(shin);
        point(shin, shin.localToWorld(ankle), knee.clone().add(new Vector3(0, -1, -0.08)));
      }
    });
    tip(bone(root, 'Abdomen'), 9);
    tip(bone(root, 'Neck'), 6);
    restHands(root, 'sitting');
  },
};

/** The far end of each small movement he makes at rest (step 7.5b). */
export type Reach = 'breath' | 'left foot' | 'right foot';

/** A full breath in, in metres: the chest rises and fills, and the shoulders rise a little more. */
const BREATH = { rise: 0.018, shoulders: 0.01, wider: 1.03, deeper: 1.08 } as const;

function breatheIn(root: Object3D): void {
  const chest = bone(root, 'Chest');
  shift(chest, new Vector3(0, BREATH.rise, 0));
  // Only the chest fills: what it carries keeps its size.
  const carried = chest.children.map((child) => ({ child, kept: child.matrixWorld.clone() }));
  chest.scale.set(BREATH.wider, 1, BREATH.deeper);
  chest.updateMatrixWorld(true);
  const into = chest.matrixWorld.clone().invert();
  for (const { child, kept } of carried) {
    kept.premultiply(into).decompose(child.position, child.quaternion, child.scale);
    child.updateMatrixWorld(true);
  }
  for (const side of ['L', 'R']) shift(bone(root, `Shoulder.${side}`), new Vector3(0, BREATH.shoulders, 0));
}

/** All his weight on one foot: how far his hips go over it, in metres, and lean, in degrees. */
const WEIGHT = { over: 0.045, down: 0.006, hips: 2, back: 3.2, neck: 1.2 } as const;

function standOn(root: Object3D, side: 1 | -1): void {
  const body = bone(root, 'Body');
  const legs = ['L', 'R'].map((name) => {
    const [thigh, shin, foot] = [bone(root, `UpperLeg.${name}`), bone(root, `LowerLeg.${name}`), bone(root, `Foot.${name}`)];
    const planted = placeOf(foot);
    return { thigh, shin, planted, ankle: shin.worldToLocal(planted.clone()) };
  });
  shift(body, new Vector3(side * WEIGHT.over, -WEIGHT.down, 0));
  // The hip over that foot is the higher one, and his shoulders tip down towards it.
  lean(body, -side * WEIGHT.hips);
  lean(bone(root, 'Abdomen'), side * WEIGHT.back);
  lean(bone(root, 'Neck'), -side * WEIGHT.neck);
  for (const { thigh, shin, planted, ankle } of legs) {
    reach(thigh, shin, () => shin.localToWorld(ankle.clone()), planted, Z);
  }
}

/** Puts the skeleton under `root` in a pose, or at the far end of a movement he makes in it. It must be standing at rest. */
export function strike(root: Object3D, pose: PersonPose, at?: Reach): void {
  root.updateMatrixWorld(true);
  POSES[pose](root);
  if (at === 'breath') breatheIn(root);
  else if (at) standOn(root, at === 'left foot' ? 1 : -1);
  if (at) restHands(root, pose);
  root.updateMatrixWorld(true);
}
