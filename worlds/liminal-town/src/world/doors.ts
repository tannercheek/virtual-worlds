import { Box3, Group, Mesh, Vector3, type BufferGeometry, type Material, type Object3D } from 'three';
import { cutBox, joinShapes, split, type CutMesh, type Shape } from '../engine/cut-box';
import { LEAF_THICKNESS, angleOf, hungLeaves, type Swing, type Way } from './door-swing';
import { DOORWAYS, type Doorway } from './doorways';
import { boxBetween, panel } from './kit';
import type { TownMaterials } from './materials';

/**
 * Draws the doors that stand open (step 7.10, D78). The town itself is always built with them
 * shut. While a frame with an open door is drawn, whatever is in the doorway is cut out of the
 * town and hung on the hinges instead, and put back straight after. So a shut door is exactly
 * the picture it always was, nothing else that looks at the town ever finds a hole in it, and
 * whatever hangs on a door, such as a wreath, swings with it.
 */

/** How far out from each face of the wall things still belong to the door: past a wreath's bow. */
const PROUD = 0.3;
/** Anything lying lower than this is the floor's. */
const UNDERFOOT = 0.03;
/**
 * The cut is this far inside the opening's edges, so the frame and the wall that end there stay
 * whole. The edges it leaves are then moved out to the opening's own.
 */
const INSIDE = 0.002;
/** A glass leaf's frame, hidden in the wall's while it's shut: how wide its uprights and top rail are. */
const [STILE, RAIL] = [0.045, 0.055];
/** Further out than this from a painted door's picture, something hung beside the door hangs in front of it. */
const IN_FRONT = 0.012;
/** How narrow a curtain is drawn: not quite to nothing, which would leave it no sides to light. */
const DRAWN = 0.03;
/** Within this of a wall's face is the wall itself. */
const FLUSH = 0.004;

/** A door taken out of the town, for as long as the meshes it's in are the same ones. */
interface Taken {
  from: readonly (readonly [Mesh, BufferGeometry])[];
  cuts: readonly CutMesh[];
  /** What's left round the door, and for a door on a solid wall the lining of its hole. */
  still: Group;
  shapes: readonly Shape[];
  /** What hangs beside it and reaches across it, such as room 1's curtain: it's drawn aside, not swung. */
  curtains: readonly Group[];
  /** Whether it's the door itself, not something hung on it. */
  isDoor: boolean;
  /** The leaves for each way they can swing, built the first time they do. */
  leaves: Map<Way, readonly Leaf[]>;
}

interface Leaf {
  group: Group;
  /** Radians of turn at 1 × the door's own angle: which way round this leaf goes. */
  turn: 1 | -1;
}

/** A layer that's built again when its slider moves, such as the clutter and the holiday's. */
interface Layers {
  root: Object3D;
  loose: readonly Object3D[];
}

export class Doors {
  private readonly fixed = new Map<string, Taken>();
  private readonly loose = new Map<string, Taken>();
  private readonly layers: Layers;
  private readonly materials: TownMaterials;

  constructor(layers: Layers, materials: TownMaterials) {
    this.layers = layers;
    this.materials = materials;
  }

  /** Runs `look` with these doors open, then puts the town back as it was built. */
  during(ajar: readonly Swing[], look: () => void): void {
    if (ajar.length === 0) {
      look();
      return;
    }
    const hung = new Group();
    const cuts: { mesh: Mesh; whole: BufferGeometry }[] = [];
    for (const swing of ajar) {
      for (const taken of [this.fixedPart(swing.door), this.loosePart(swing.door)]) {
        for (const { mesh, without } of taken.cuts) {
          cuts.push({ mesh, whole: mesh.geometry });
          mesh.geometry = without;
        }
        hung.add(taken.still);
        for (const curtain of taken.curtains) {
          const open = angleOf(swing.share) / angleOf(1);
          curtain.scale[acrossAxisOf(swing.door)] = 1 - open * (1 - DRAWN);
          hung.add(curtain);
        }
        for (const { group, turn } of this.leavesOf(taken, swing)) {
          group.rotation.y = turn * angleOf(swing.share);
          hung.add(group);
        }
      }
    }
    this.layers.root.add(hung);
    hung.updateMatrixWorld(true);
    try {
      look();
    } finally {
      this.layers.root.remove(hung);
      for (const { mesh, whole } of cuts.reverse()) mesh.geometry = whole;
    }
  }

  /** Takes every door out of the town ahead of time, so the first to open doesn't hold up a step. */
  prepare(): void {
    for (const door of DOORWAYS) {
      this.fixedPart(door);
      this.loosePart(door);
    }
  }

  private fixedPart(door: Doorway): Taken {
    let taken = this.fixed.get(door.id);
    if (!taken) {
      const { root, loose } = this.layers;
      taken = this.takeOut(door, meshesUnder(root, new Set(loose)), true);
      if (door.leaves.painted) taken.still.add(...this.lining(door));
      this.fixed.set(door.id, taken);
    }
    return taken;
  }

  /** The same for what comes and goes with a slider. Taken out again once that's been rebuilt. */
  private loosePart(door: Doorway): Taken {
    const meshes = this.layers.loose.flatMap((layer) => meshesUnder(layer));
    const last = this.loose.get(door.id);
    if (last && last.from.length === meshes.length && last.from.every(([mesh, geometry], i) => mesh === meshes[i] && geometry === meshes[i]?.geometry)) return last;
    if (last) dispose(last);
    const taken = this.takeOut(door, meshes, false);
    this.loose.set(door.id, taken);
    return taken;
  }

  private takeOut(door: Doorway, meshes: readonly Mesh[], isDoor: boolean): Taken {
    const { along, top, painted } = door.leaves;
    const [through0, through1] = [door.through[0] - PROUD, door.through[1] + PROUD];
    const { floor, axis } = door;
    const corner = (across: number, y: number, through: number): Vector3 => (axis === 'z' ? new Vector3(across, y, through) : new Vector3(through, y, across));
    const box = new Box3(corner(along[0] + INSIDE, floor - 0.01, through0), corner(along[1] - INSIDE, top - INSIDE, through1));
    const isFloor = (_: number, y1: number): boolean => y1 <= floor + UNDERFOOT;
    const cuts = meshes.flatMap((mesh) => {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      if (!mesh.geometry.boundingBox || !bounds.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld).intersectsBox(box)) return [];
      return cutBox(mesh, box, isFloor, axis === 'z' ? ['x', 'z', 'y'] : ['z', 'x', 'y']) ?? [];
    });
    const still = new Group();
    const outside = cuts.flatMap((cut) => cut.outside);
    // The wall behind a painted door is what's cut away. Its picture stands proud of it.
    const inside = cuts.flatMap((cut) => cut.inside).filter((shape) => !painted || !isWall(shape, door)).map((shape) => moveEdges(shape, door));
    const curtains = ([0, 1] as const).map((edge) => ({ edge, shapes: hangingFrom(edge, inside, outside, door) }));
    const across = new Set(curtains.flatMap(({ shapes }) => shapes));
    put(still, meshesOf(outside.filter((shape) => !across.has(shape)).map((shape) => (painted && isWall(shape, door) ? moveEdges(shape, door) : shape))));
    return {
      from: meshes.map((mesh) => [mesh, mesh.geometry] as const),
      cuts,
      still,
      isDoor,
      shapes: inside.filter((shape) => !across.has(shape)),
      curtains: curtains.flatMap(({ edge, shapes }) => (shapes.length > 0 ? curtainOf(shapes, along[edge], acrossAxisOf(door)) : [])),
      leaves: new Map(),
    };
  }

  private leavesOf(taken: Taken, { door, way }: Swing): readonly Leaf[] {
    let leaves = taken.leaves.get(way);
    if (!leaves) taken.leaves.set(way, (leaves = this.hang(taken, door, way)));
    return leaves;
  }

  private hang({ shapes, isDoor }: Taken, door: Doorway, way: Way): readonly Leaf[] {
    const { axis, floor, leaves } = door;
    const acrossAxis = acrossAxisOf(door);
    return hungLeaves(door, way).map(({ span, hinge, reach, pivot }) => {
      // Only the pair's meeting edge cuts anything: the outer edges were cut from the wall.
      const own = shapes.flatMap((shape) => {
        const { above } = split(shape, acrossAxis, span[0]);
        return (above && split(above, acrossAxis, span[1]).below) ?? [];
      });
      const group = new Group();
      const { painted, faces } = leaves;
      if (painted) {
        // The picture on the far face comes along, brought up to the back of a leaf this thick.
        const wall = (door.through[0] + door.through[1]) / 2;
        const [near, far] = way > 0 ? [painted[0], painted[1]] : [painted[1], painted[0]];
        const isNear = (shape: Shape): boolean => middleOf(shape)[axis] < wall === way > 0;
        const back = meshesOf(own.filter((shape) => !isNear(shape)));
        for (const mesh of back) mesh.position[axis] += near + way * LEAF_THICKNESS - far;
        put(group, [...meshesOf(own.filter(isNear)), ...back]);
      } else put(group, meshesOf(own));
      if (isDoor && painted) put(group, this.edges(axis, way > 0 ? [pivot - LEAF_THICKNESS, pivot] : [pivot, pivot + LEAF_THICKNESS], span, [floor, leaves.top]));
      if (isDoor && faces) put(group, this.frame(door, faces, span));
      // Everything hangs from the hinge, so that turning the group swings the leaf.
      const [x, z] = axis === 'z' ? [hinge, pivot] : [pivot, hinge];
      for (const child of group.children) {
        child.position.x -= x;
        child.position.z -= z;
      }
      group.position.set(x, 0, z);
      const turn = axis === 'z' ? -way * reach : way * reach;
      return { group, turn: turn > 0 ? 1 : -1 };
    });
  }

  /** A solid leaf's two upright edges: side on to anyone facing the shut door, so they never pop in. */
  private edges(axis: 'x' | 'z', faces: readonly [number, number], [from, to]: readonly [number, number], height: readonly [number, number]): Mesh[] {
    const [low, high] = axis === 'z' ? (['nx', 'px'] as const) : (['nz', 'pz'] as const);
    const material = this.materials.interiorDark;
    return [panel(low, from, faces, height, material), panel(high, to, faces, height, material)];
  }

  /** A glass leaf's top rail and uprights. Where a pair meets, the bar between them is cut in two. */
  private frame({ floor, leaves: { along, top, metal = 'darkMetal' } }: Doorway, [t0, t1]: readonly [number, number], [from, to]: readonly [number, number]): Mesh[] {
    const material = this.materials[metal];
    const upright = (edge: number, out: 1 | -1): Mesh => boxBetween(Math.min(edge, edge + out * STILE), Math.max(edge, edge + out * STILE), floor, top + RAIL, t0, t1, material);
    const [low, high] = [from === along[0], to === along[1]];
    return [boxBetween(from, to, top, top + RAIL, t0, t1, material), ...(low ? [upright(from, -1)] : []), ...(high ? [upright(to, 1)] : [])];
  }

  /** The hole's two sides, its head and its sill, just inside the wall it's cut through. */
  private lining({ axis, floor, through, leaves: { along, top } }: Doorway): Mesh[] {
    const [t0, t1] = [through[0] + FLUSH, through[1] - FLUSH];
    const [a0, a1] = along;
    const lined = (from: number, to: number, y0: number, y1: number): Mesh => {
      const [x0, x1, z0, z1] = axis === 'z' ? [from, to, t0, t1] : [t0, t1, from, to];
      return boxBetween(x0, x1, y0, y1, z0, z1, this.materials.interiorTrim);
    };
    return [lined(a0 - 0.05, a0, floor, top + 0.05), lined(a1, a1 + 0.05, floor, top + 0.05), lined(a0, a1, top, top + 0.05), lined(a0, a1, floor - 0.05, floor)];
  }
}

const bounds = new Box3();

/** three.js complains about being given nothing. */
function put(group: Group, meshes: readonly Mesh[]): void {
  if (meshes.length > 0) group.add(...meshes);
}

function meshesUnder(object: Object3D, except: ReadonlySet<Object3D> = new Set()): Mesh[] {
  if (except.has(object)) return [];
  const own = object.constructor === Mesh ? [object as Mesh] : [];
  return [...own, ...object.children.flatMap((child) => meshesUnder(child, except))];
}

function middleOf({ corners }: Shape): Vector3 {
  const middle = new Vector3();
  for (const { at } of corners) middle.add(at);
  return middle.divideScalar(corners.length);
}

/** Between the wall's faces, or on one of them. */
function isWall({ corners }: Shape, { axis, through }: Doorway): boolean {
  return corners.every(({ at }) => at[axis] > through[0] - FLUSH && at[axis] < through[1] + FLUSH);
}

/** Moves the edges the cut left to the opening's own. */
function moveEdges(shape: Shape, door: Doorway): Shape {
  const { along, top } = door.leaves;
  const across = acrossAxisOf(door);
  const isAt = (value: number, edge: number): boolean => Math.abs(value - edge) < 1e-6;
  const corners = shape.corners.map((corner) => {
    const at = corner.at.clone();
    if (isAt(at[across], along[0] + INSIDE)) at[across] = along[0];
    if (isAt(at[across], along[1] - INSIDE)) at[across] = along[1];
    if (isAt(at.y, top - INSIDE)) at.y = top;
    return { ...corner, at };
  });
  return { ...shape, corners };
}

const acrossAxisOf = ({ axis }: Doorway): 'x' | 'z' => (axis === 'z' ? 'x' : 'z');

/**
 * What hangs in front of a painted door from beyond one of its edges: anything there that's part
 * of something reaching past that edge, with whatever of it is over the door.
 */
function hangingFrom(edge: 0 | 1, inside: readonly Shape[], outside: readonly Shape[], door: Doorway): Shape[] {
  const { axis, leaves: { along, painted } } = door;
  if (!painted) return [];
  const across = acrossAxisOf(door);
  const wall = (painted[0] + painted[1]) / 2;
  const isBeyond = (shape: Shape): boolean => (edge === 0 ? middleOf(shape)[across] < along[0] : middleOf(shape)[across] > along[1]);
  /** Which side of the wall it's on, and what it's part of. */
  const partOf = (shape: Shape): string => `${shape.from.id}|${shape.material.id}|${middleOf(shape)[axis] < wall}`;
  const isInFront = (shape: Shape): boolean => {
    const at = middleOf(shape)[axis];
    return at < painted[0] - IN_FRONT || at > painted[1] + IN_FRONT;
  };
  const hangers = new Set(outside.filter((shape) => isBeyond(shape) && isInFront(shape)).map(partOf));
  const isOver = (shape: Shape): boolean => middleOf(shape)[across] > along[0] && middleOf(shape)[across] < along[1];
  return [...inside, ...outside.filter(isOver)].filter((shape) => hangers.has(partOf(shape)));
}

/** Drawn aside by narrowing it towards the edge it hangs from. */
function curtainOf(shapes: readonly Shape[], edge: number, across: 'x' | 'z'): Group {
  const group = new Group();
  group.position[across] = edge;
  const meshes = meshesOf(shapes);
  for (const mesh of meshes) mesh.position[across] = -edge;
  return group.add(...meshes);
}

function meshesOf(shapes: readonly Shape[]): Mesh[] {
  return joinShapes(shapes).map(({ geometry, material, from }: { geometry: BufferGeometry; material: Material; from: Mesh }) => {
    const mesh = new Mesh(geometry, material);
    mesh.renderOrder = from.renderOrder;
    return mesh;
  });
}

function dispose({ cuts, still, curtains, leaves }: Taken): void {
  for (const { without } of cuts) {
    // Its corners are the original's, which may still be standing: only its own list goes.
    for (const name of Object.keys(without.attributes)) without.deleteAttribute(name);
    without.dispose();
  }
  for (const group of [still, ...curtains, ...[...leaves.values()].flat().map((leaf) => leaf.group)]) {
    for (const child of group.children) if (child instanceof Mesh) (child.geometry as BufferGeometry).dispose();
  }
}
