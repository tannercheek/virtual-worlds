import { Color, Group, Mesh, SphereGeometry, type Material } from 'three';
import { boxBetween as between, box, cyl, ground, strip } from '../kit';
import { pineGrove } from '../forest';
import { distanceToRect, distanceToLine, type Vec2 } from '../layout';
import { bar } from '../props/shapes';
import {
  BENCHES,
  BRIDGE,
  EDGING,
  FOUNTAIN,
  GAZEBO,
  GLOVE,
  HEDGE_RUNS,
  HEDGE_X,
  LAMPS,
  LAWN_Y,
  MOUTHS,
  NOTICE_BOARD,
  PARK_BOUNDS,
  PATHS,
  PICNIC_TABLES,
  POND_OUTLINE,
  TRAIL_HEAD,
  TREES,
  WATER_Y,
  band,
  inPond,
  type ParkPath,
} from './park-layout';
import { createParkMaterials, type ParkMaterials } from './park-materials';
import { broadleafCrowns, reedBeds } from './park-plants';
import type { ZoneContext } from './zone';

/**
 * The park off Elm St (step 4.5, DESIGN §14, SPEC §9): a two-lobed pond with a footbridge over
 * its waist, edged asphalt paths round it and out to Elm St, globe lamps (three dead), benches,
 * a gazebo with one bulb on the east lawn, a drinking fountain, a notice board, picnic tables,
 * reeds in the shallows, and a grove of pines and broadleaves to the north, where the path
 * becomes the trail into the forest. The hero is the globe lamp beside the bench on the pond's
 * north shore. Where everything stands is in `park-layout.ts`.
 */

/** The paths' mouths run out across the verge to Elm St's sidewalk: the one part outside the plot. */
export const PARK_ENTRANCE = 'parkEntrance';

/**
 * Beyond this many metres the park is drawn not at all, as for the apartment blocks (D49):
 * even the thinnest fog the slider allows has taken all but a hundredth of a step there.
 */
export const PARK_REACH = 260;

export function parkInReach(camera: { x: number; z: number }): boolean {
  return distanceToRect(camera.x, camera.z, PARK_BOUNDS) < PARK_REACH;
}

export function buildPark(ctx: ZoneContext): void {
  const pm = createParkMaterials(ctx.textures);
  const { x0, x1, z0, z1 } = PARK_BOUNDS;
  ctx.add(ground(x0, x1, z0, z1, LAWN_Y, ctx.materials.grass, 2));
  for (const path of PATHS) paved(ctx, path);
  for (const mouth of MOUTHS) {
    const piece = paved(ctx, mouth, false);
    piece.name = PARK_ENTRANCE;
  }
  edgings(ctx);
  pond(ctx, pm);
  footbridge(ctx);
  lamps(ctx, pm);
  seats(ctx, pm);
  gazebo(ctx, pm);
  fountain(ctx);
  noticeBoard(ctx);
  hedges(ctx);
  trailHead(ctx);
  trees(ctx, pm);
}

/* ---------------------------------------------------------------- ground */

/** A path's asphalt, two pieces across so the lamps' pools land on it. */
function paved({ add, materials: m }: ZoneContext, path: ParkPath, inPlot = true): Mesh {
  const { left, right } = band(path.line, -path.width / 2, path.width / 2);
  const mesh = strip(left, right, path.y, m.asphalt, { across: 2 });
  if (inPlot) mesh.name = `path-${path.id}`;
  add(mesh);
  return mesh;
}

/**
 * Concrete edging along both sides of every path, a hand's width proud of the asphalt (DESIGN
 * §14). It stops where another path or the footbridge joins, so no path is walled off.
 */
function edgings({ add, materials: m }: ZoneContext): void {
  const all = [...PATHS, ...MOUTHS];
  for (const path of PATHS) {
    const others = all.filter((other) => other !== path && !(path.id === 'entrance' && other.id === 'entrance-mouth') && !(path.id === 'south-west' && other.id === 'south-west-mouth'));
    for (const side of [-1, 1]) {
      const inner = (path.width / 2) * side;
      const outer = (path.width / 2 + 0.14) * side;
      const { left, right } = band(path.line, inner, outer);
      // Runs of edge points clear of every other path and of the bridge's ends.
      let run: number[] = [];
      const flush = () => {
        if (run.length >= 2) {
          const pick = (edge: Vec2[]) => run.map((i) => edge[i] as Vec2);
          add(strip(pick(left), pick(right), LAWN_Y, m.trim, { height: path.y - LAWN_Y + 0.05 }));
        }
        run = [];
      };
      left.forEach(([x, z], i) => {
        const [rx, rz] = right[i] as Vec2;
        const [mx, mz] = [(x + rx) / 2, (z + rz) / 2];
        const crossing = others.some((other) => distanceToLine(mx, mz, other.line) < other.width / 2 + 0.3);
        const onBridge = Math.abs(mx - BRIDGE.x) < BRIDGE.width / 2 + 0.5 && mz > BRIDGE.z0 - 0.3 && mz < BRIDGE.z1 + 0.3;
        if (crossing || onBridge) flush();
        else run.push(i);
      });
      flush();
    }
  }
  // Where the entrances meet the sidewalk, a kerb's end on each side.
  for (const mouth of MOUTHS) {
    const [, z] = mouth.line[0] as Vec2;
    for (const side of [-1, 1]) {
      const edge = z + side * (mouth.width / 2 + 0.07);
      add(between(-20, -19.6, LAWN_Y, PATH_TOP, edge - 0.07, edge + 0.07, m.trim));
    }
  }
}
const PATH_TOP = 0.05;

/** The water, and low stones all round its shore, one per side of the outline. */
function pond(ctx: ZoneContext, pm: ParkMaterials): void {
  const { add, materials: m } = ctx;
  add(...ctx.water.surface(POND_OUTLINE, { y: WATER_Y, cell: 1 }));
  const n = POND_OUTLINE.length;
  POND_OUTLINE.forEach(([ax, az], i) => {
    const [bx, bz] = POND_OUTLINE[(i + 1) % n] as Vec2;
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    const length = Math.hypot(bx - ax, bz - az);
    // Pushed out by half its width, square to the shore, so it sits on the bank.
    let [sx, sz] = [-(bz - az) / length, (bx - ax) / length];
    if (inPond(mx + sx * 0.3, mz + sz * 0.3)) [sx, sz] = [-sx, -sz];
    const push = EDGING.width / 2;
    add(box(mx + sx * push, LAWN_Y, mz + sz * push, length + 0.14, EDGING.height + (WATER_Y - LAWN_Y), EDGING.width, m.trim, { ry: -Math.atan2(bz - az, bx - ax) }));
  });
  add(reedBeds(pm.reeds));
}

/**
 * A small timber footbridge over the waist: a low hump of planks on two stringers, posts and
 * a handrail each side, and concrete footings on both banks.
 */
function footbridge({ add, materials: m }: ZoneContext): void {
  const { x, z0, z1, width, rise } = BRIDGE;
  const ramp = 2.4;
  const deck = 0.1;
  const y0 = 0.02;
  const top = y0 + rise;
  // North to south: up, across, down. Each piece is a plank deck with a stringer under each edge.
  const profile: [z: number, y: number][] = [[z0, y0], [z0 + ramp, top], [z1 - ramp, top], [z1, y0]];
  for (let k = 0; k < profile.length - 1; k++) {
    const [za, ya] = profile[k] as [number, number];
    const [zb, yb] = profile[k + 1] as [number, number];
    add(bar([x, ya, za], [x, yb, zb], width, m.wood, deck));
    for (const side of [-1, 1]) add(bar([x + side * (width / 2 - 0.08), ya - 0.14, za], [x + side * (width / 2 - 0.08), yb - 0.14, zb], 0.12, m.wood, 0.18));
  }
  const heightAt = (z: number) => {
    for (let k = 0; k < profile.length - 1; k++) {
      const [za, ya] = profile[k] as [number, number];
      const [zb, yb] = profile[k + 1] as [number, number];
      if (z >= za && z <= zb) return ya + ((z - za) / (zb - za)) * (yb - ya);
    }
    return y0;
  };
  // Posts every 1.6 m or so, and a handrail between them following the hump.
  const posts = 7;
  for (const side of [-1, 1]) {
    const px = x + side * (width / 2 - 0.05);
    let previous: [number, number] | null = null;
    for (let i = 0; i < posts; i++) {
      const z = z0 + 0.15 + ((z1 - z0 - 0.3) * i) / (posts - 1);
      const foot = heightAt(z) + deck / 2;
      add(box(px, foot, z, 0.1, 0.95, 0.1, m.wood));
      const railTop: [number, number] = [z, foot + 0.9];
      if (previous) add(bar([px, previous[1], previous[0]], [px, railTop[1], railTop[0]], 0.08, m.wood, 0.1));
      // A middle rail, for the look of the thing.
      if (previous) add(bar([px, previous[1] - 0.45, previous[0]], [px, railTop[1] - 0.45, railTop[0]], 0.05, m.wood, 0.06));
      previous = railTop;
    }
  }
  for (const z of [z0 + 0.4, z1 - 0.4]) add(between(x - width / 2 - 0.15, x + width / 2 + 0.15, LAWN_Y - 0.1, y0 - 0.02, z - 0.55, z + 0.55, m.concrete));
}

/* ---------------------------------------------------------------- lamps and seats */

/** Lit globes from the props library, and dead ones built here: the same lamp with a cold globe. */
function lamps({ add, props, materials: m }: ZoneContext, pm: ParkMaterials): void {
  for (const lamp of LAMPS) {
    if (!lamp.dead) {
      add(props.place('globe-lamp', { x: lamp.x, z: lamp.z, y: LAWN_Y }));
      continue;
    }
    const g = new Group();
    g.name = 'globe-lamp-dead';
    g.add(cyl(0, 0, 0, 0.16, 0.3, m.darkMetal, 8));
    g.add(cyl(0, 0.3, 0, 0.06, 3.2, m.darkMetal, 6));
    g.add(cyl(0, 3.5, 0, 0.1, 0.08, m.darkMetal, 8));
    const globe = new Mesh(new SphereGeometry(0.22, 8, 6), pm.deadGlobe);
    globe.position.set(0, 3.8, 0);
    g.add(globe);
    g.position.set(lamp.x, LAWN_Y, lamp.z);
    add(g);
  }
}

/** The benches, the lost glove on one, and the picnic tables on the south lawn. */
function seats({ add, props }: ZoneContext, pm: ParkMaterials): void {
  BENCHES.forEach((seat, i) => {
    const bench = props.place('bench', { x: seat.x, z: seat.z, y: LAWN_Y, turn: seat.turn });
    if (i === GLOVE.bench) {
      // A knitted glove left on the seat, palm down, its fingers to the back rail.
      const glove = new Group();
      glove.name = 'glove';
      glove.add(box(0, 0.46, 0.06, 0.11, 0.035, 0.12, pm.glove));
      glove.add(box(0.005, 0.46, -0.04, 0.09, 0.03, 0.09, pm.glove));
      glove.add(box(0.07, 0.46, 0.05, 0.04, 0.03, 0.06, pm.glove, { ry: -0.6 }));
      glove.position.x = GLOVE.along;
      glove.rotation.y = 0.35;
      bench.add(glove);
    }
    add(bench);
  });
  for (const table of PICNIC_TABLES) add(props.place('picnic-table', { x: table.x, z: table.z, y: LAWN_Y, turn: table.turn }));
}

/** The gazebo, its entrance to the path, and one bare bulb hanging under its roof. */
function gazebo(ctx: ZoneContext, pm: ParkMaterials): void {
  const { add, props, lights, params } = ctx;
  add(props.place('gazebo', { x: GAZEBO.x, z: GAZEBO.z, y: LAWN_Y, turn: -Math.PI / 2 }));
  add(cyl(GAZEBO.x, 2.92, GAZEBO.z, 0.012, 0.18, ctx.materials.darkMetal, 4));
  const bulb = new Mesh(new SphereGeometry(0.09, 6, 4), pm.gazeboBulb);
  bulb.position.set(GAZEBO.x, 2.86, GAZEBO.z);
  add(bulb);
  const warm = new Color('#ffc890');
  const light = lights.add({ kind: 'bulb', pos: [GAZEBO.x, 2.7, GAZEBO.z], range: 8, color: () => warm, intensity: () => 1.8 * params.lamp });
  lights.link(pm.gazeboBulb, light, { scale: 1.2 });
}

/** A concrete drinking fountain on a pedestal, its bowl and spout in metal. */
function fountain({ add, materials: m }: ZoneContext): void {
  const [x, z] = FOUNTAIN;
  add(between(x - 0.45, x + 0.45, LAWN_Y, 0.02, z - 0.45, z + 0.45, m.concrete));
  add(cyl(x, 0.02, z, 0.17, 0.78, m.concrete, 8));
  add(cyl(x, 0.8, z, 0.27, 0.1, m.metal, 8));
  add(cyl(x, 0.82, z, 0.2, 0.1, m.darkMetal, 8));
  add(box(x + 0.12, 0.9, z, 0.05, 0.09, 0.05, m.metal));
  add(box(x + 0.22, 0.84, z, 0.06, 0.06, 0.06, m.darkMetal));
}

/** A notice board under a little roof by the entrance. Its notices are clutter (posters). */
function noticeBoard({ add, materials: m }: ZoneContext): void {
  const g = new Group();
  for (const x of [-0.9, 0.9]) g.add(box(x, 0, 0, 0.1, 2.1, 0.1, m.wood));
  g.add(box(0, 0.9, 0, 1.9, 1.0, 0.06, m.wood));
  g.add(box(0, 0.88, 0.04, 1.75, 0.95, 0.02, m.darkMetal));
  g.add(box(0, 2.1, 0, 2.2, 0.06, 0.5, m.shingles));
  g.position.set(NOTICE_BOARD.x, LAWN_Y, NOTICE_BOARD.z);
  g.rotation.y = NOTICE_BOARD.turn;
  g.name = 'notice-board';
  add(g);
}

/** Clipped hedges along the Elm St side, broken where the paths come in. */
function hedges({ add, props }: ZoneContext): void {
  let seed = 1;
  for (const [z0, z1] of HEDGE_RUNS) {
    const count = Math.floor((z1 - z0) / 3.05);
    for (let i = 0; i < count; i++) {
      add(props.place('hedge', { x: HEDGE_X, z: z0 + 1.55 + i * 3.05, y: LAWN_Y, turn: Math.PI / 2, seed: seed++ }));
    }
  }
}

/**
 * Where the path leaves the park for the forest: a timber post each side and a log laid along
 * the grass. No sign: the trail itself comes with the forest (step 4.8).
 */
function trailHead({ add, props, materials: m }: ZoneContext): void {
  const [x, z] = TRAIL_HEAD;
  for (const side of [-1, 1]) add(box(x + side * 1.45, LAWN_Y, z + 1.2, 0.2, 1.1, 0.2, m.wood));
  add(box(x - 1.45, LAWN_Y + 1.1, z + 1.2, 0.26, 0.06, 0.26, m.wood));
  add(box(x + 1.45, LAWN_Y + 1.1, z + 1.2, 0.26, 0.06, 0.26, m.wood));
  add(props.place('log', { x: x + 3.6, z: z + 2.4, y: LAWN_Y, turn: 1.25 }));
  add(props.place('stump', { x: x - 3.2, z: z + 3.6, y: LAWN_Y }));
}

/** The broadleaves' trunks, their leaves as one mesh, and the grove's pines as another. */
function trees({ add, materials: m }: ZoneContext, pm: ParkMaterials): void {
  const { broadleaves, pines } = TREES;
  for (const tree of broadleaves) add(box(tree.x, LAWN_Y, tree.z, 0.26 * tree.size, 2.6 * tree.size, 0.26 * tree.size, m.bark as Material, { ry: tree.turn * Math.PI }));
  add(broadleafCrowns(broadleaves, pm.broadleaves));
  add(pineGrove(pines.map((pine) => ({ x: pine.x, z: pine.z, y: LAWN_Y - 0.15, height: pine.size, turn: pine.turn })), m.pine));
}
