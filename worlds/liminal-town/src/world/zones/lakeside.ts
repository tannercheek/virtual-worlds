import { Group, Mesh, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pineGrove } from '../forest';
import { box, boxBetween as between, ground, quad } from '../kit';
import { GROUND_Y, type Vec2 } from '../layout';
import { drape, landAt } from './forest-geometry';
import { TRAIL_LIFT } from './forest-layout';
import {
  BIN,
  CAR,
  FIGURE,
  GUARDRAIL,
  LAMPS,
  NOTICE,
  PAD,
  RAIL,
  TRAIL,
  TRAIL_WIDTH,
  VIEWER,
  WALL,
  WALL_FACE_Z,
  lakesidePines,
} from './lakeside-layout';
import { createLakesideMaterials, type LakesideMaterials } from './lakeside-materials';
import type { ZoneContext } from './zone';

/**
 * The lakeside overlook at the end of Lake Rd (step 4.9, DESIGN §14, SPEC §9), after reference
 * 2: a wet asphalt pad with faded parking bays, a low concrete wall along the shore, and beyond it the misty lake, the far pines
 * and the mountains under the warm band. An old car is parked by the wall under one lamp; a
 * second lamp stands where the road meets the pad. A coin-operated viewer looks out over the
 * wall, a litter bin and a weathered notice board stand by the road's end, a guardrail runs along
 * Lake Rd's lake side, and pines close in round it all. The forest's trail comes in from the
 * south. The optional lone figure stands at the wall, hidden unless the shot asks for him.
 * Where everything stands is in `lakeside-layout.ts`.
 */

/** The pad's paving is named this, so a test can tell it from what stands on it. */
export const LOT_PAD = 'lot-pad';

/** The lone figure's mesh is named this, so the town can show or hide him. */
export const LONE_FIGURE = 'lone-figure';

export function buildLakeside(ctx: ZoneContext): void {
  const lm = createLakesideMaterials(ctx.textures);
  pad(ctx);
  wall(ctx);
  ctx.add(ctx.props.place('cobra-lamp', { ...LAMPS.wall, y: PAD.top }));
  ctx.add(ctx.props.place('cobra-lamp', { ...LAMPS.roadEnd, y: GROUND_Y }));
  ctx.add(ctx.props.place('sedan', { ...CAR, y: PAD.top, seed: 49 }));
  ctx.add(ctx.props.place('litter-bin', { ...BIN, y: PAD.top, seed: 3 }));
  ctx.add(viewer(ctx));
  ctx.add(noticeBoard(ctx, lm));
  guardrail(ctx, lm);
  ctx.add(drape(TRAIL, -TRAIL_WIDTH / 2, TRAIL_WIDTH / 2, TRAIL_LIFT, lm.earth));
  const pines = lakesidePines();
  ctx.add(pineGrove(pines.map((p) => ({ ...p, y: landAt(p.x, p.z) - 0.15 })), ctx.materials.pine));
  ctx.add(loneFigure(lm.figure));
}

/* ---------------------------------------------------------------- the pad and the wall */

/**
 * The pad: the town's old car-park asphalt (owner's choice, D54), a hand proud of the road's,
 * wet in the rain (the material's own), with faded painted bays along the wall.
 */
function pad({ add, materials: m }: ZoneContext): void {
  const lot = between(PAD.x0, PAD.x1, GROUND_Y, PAD.top, PAD.z0, PAD.z1, m.parkingLot);
  lot.name = LOT_PAD;
  add(lot);
  // Faded parallel bays along the wall: one long line 2.5 m out from it, a tick every 6 m.
  const y = PAD.top + 0.015;
  const out = WALL_FACE_Z + 2.5;
  add(ground(PAD.x0 + 1.5, PAD.x1 - 1.5, out - 0.05, out + 0.05, y, m.whitePaint, 1));
  for (let x = PAD.x0 + 1.5; x <= PAD.x1 - 1.4; x += 6) add(ground(x - 0.05, x + 0.05, WALL_FACE_Z + 0.3, out, y, m.whitePaint, 1));
}

/** Low, plain and stained, with a darker cap a little proud of its face (ref 2). */
function wall({ add, materials: m }: ZoneContext): void {
  const { back, height, thick, cap, capOver, returns } = WALL;
  const top = PAD.top + height;
  add(between(PAD.x0, PAD.x1, PAD.top, top, back, WALL_FACE_Z, m.concrete));
  add(between(PAD.x0, PAD.x1, top, top + cap, back, WALL_FACE_Z + capOver, m.trim));
  // The returns down both ends of the pad.
  for (const [x0, x1] of [[PAD.x0, PAD.x0 + thick], [PAD.x1 - thick, PAD.x1]] as const) {
    add(between(x0, x1, PAD.top, top, WALL_FACE_Z, WALL_FACE_Z + returns, m.concrete));
    add(between(x0 - (x0 === PAD.x0 ? 0 : capOver), x1 + (x0 === PAD.x0 ? capOver : 0), top, top + cap, WALL_FACE_Z + capOver, WALL_FACE_Z + returns + capOver, m.trim));
  }
}

/* ---------------------------------------------------------------- things */

/**
 * A coin-operated viewer on a post: a squat painted head with two eyepieces on the pad side and
 * a hooded lens towards the lake, tipped up a little, on a yoke. Built facing +z, then turned
 * to look north over the wall.
 */
function viewer({ materials: m }: ZoneContext): Group {
  const g = new Group();
  g.name = 'coin-viewer';
  g.add(box(0, 0, 0, 0.36, 0.06, 0.36, m.darkMetal));
  g.add(box(0, 0.06, 0, 0.12, 1.02, 0.12, m.darkMetal));
  g.add(box(0, 1.08, 0, 0.3, 0.08, 0.14, m.darkMetal));
  const head = new Group();
  head.add(box(0, -0.15, 0, 0.42, 0.3, 0.46, m.paintedGreen));
  // The lens hood, on the lake side (−z before turning).
  head.add(box(0, -0.12, -0.28, 0.34, 0.22, 0.12, m.paintedGreen));
  head.add(box(0, -0.09, -0.345, 0.26, 0.14, 0.02, m.doorway));
  // The eyepieces and the coin box, on the pad side.
  for (const side of [-1, 1]) head.add(box(side * 0.08, -0.06, 0.26, 0.07, 0.07, 0.08, m.darkMetal));
  head.add(box(0, -0.29, 0.2, 0.14, 0.14, 0.1, m.darkMetal));
  head.position.set(0, 1.42, 0);
  head.rotation.x = -0.12;
  g.add(head);
  g.position.set(VIEWER.x, PAD.top, VIEWER.z);
  return g;
}

/** A weathered notice on two posts under a little roof, facing the road's end (DESIGN §9: no legible words). */
function noticeBoard({ materials: m }: ZoneContext, lm: LakesideMaterials): Group {
  const g = new Group();
  g.name = 'notice-board';
  for (const side of [-1, 1]) g.add(box(side * 0.62, -0.3, -0.06, 0.12, 2.2, 0.12, m.wood));
  g.add(box(0, 0.95, -0.1, 1.2, 0.9, 0.06, m.wood));
  g.add(quad(0, 1.4, -0.065, 1.0, 0.75, 'pz', lm.notice));
  g.add(box(0, 1.82, -0.14, 1.52, 0.06, 0.48, m.shingles));
  g.position.set(NOTICE.x, GROUND_Y, NOTICE.z);
  g.rotation.y = NOTICE.turn;
  return g;
}

/** A steel guardrail on posts along Lake Rd's lake side: the beam in short straight lengths round the bends. */
function guardrail({ add, materials: m }: ZoneContext, lm: LakesideMaterials): void {
  let since = Infinity;
  GUARDRAIL.forEach(([x, z], i) => {
    const next = GUARDRAIL[i + 1];
    if (next) {
      const [dx, dz] = [next[0] - x, next[1] - z];
      const length = Math.hypot(dx, dz);
      // A hair longer than the gap, so the bends close up.
      add(box((x + next[0]) / 2, GROUND_Y + RAIL.bottom, (z + next[1]) / 2, length + 0.04, RAIL.height, 0.08, lm.rail, { ry: Math.atan2(-dz, dx), seg: 2 }));
      since += length;
    }
    if (since >= RAIL.postEvery || i === GUARDRAIL.length - 1) {
      since = 0;
      // Just behind the beam, away from the road: left of the way the road runs.
      const [ax, az] = GUARDRAIL[Math.max(0, i - 1)] as Vec2;
      const [bx, bz] = GUARDRAIL[Math.min(GUARDRAIL.length - 1, i + 1)] as Vec2;
      const length = Math.hypot(bx - ax, bz - az) || 1;
      const [lx, lz] = [(bz - az) / length, -(bx - ax) / length];
      add(box(x + lx * 0.12, GROUND_Y, z + lz * 0.12, 0.1, RAIL.bottom + RAIL.height - 0.04, 0.12, m.darkMetal));
    }
  });
}

/* ---------------------------------------------------------------- the lone figure */

/**
 * One still silhouette (DESIGN §11): a man in a long coat, hands in his pockets, head a little
 * bowed, looking out over the water with his back to the pad. Blocky, with no face or detail,
 * and one mesh, so he's shown or hidden whole. He never moves.
 */
function loneFigure(material: Material): Mesh {
  const parts: Mesh[] = [];
  const part = (x: number, y: number, z: number, w: number, h: number, d: number, tilt: [number, number] = [0, 0]) => {
    const piece = box(x, y, z, w, h, d, material, { seg: 10 });
    piece.rotation.set(tilt[0], 0, tilt[1]);
    parts.push(piece);
  };
  // Legs and shoes, feet a little apart.
  for (const side of [-1, 1]) {
    part(side * 0.1, 0, 0, 0.14, 0.84, 0.17, [0, side * -0.03]);
    part(side * 0.11, 0, 0.04, 0.13, 0.08, 0.27);
  }
  // The coat, flaring a little below the waist, and the shoulders.
  part(0, 0.56, 0, 0.46, 0.4, 0.29);
  part(0, 0.94, 0, 0.44, 0.48, 0.27);
  part(0, 1.38, -0.01, 0.52, 0.08, 0.28);
  // Arms down, hands in the pockets.
  for (const side of [-1, 1]) part(side * 0.27, 0.8, 0.01, 0.11, 0.64, 0.14, [0, side * 0.07]);
  // Neck and head, bowed a touch towards the water.
  part(0, 1.45, 0, 0.11, 0.08, 0.11);
  part(0, 1.53, 0.02, 0.19, FIGURE.height - 1.53, 0.21, [0.12, 0]);
  const geometries: BufferGeometry[] = parts.map((piece) => {
    piece.updateMatrix();
    return piece.geometry.clone().applyMatrix4(piece.matrix);
  });
  const merged = mergeGeometries(geometries);
  if (!merged) throw new Error('The lone figure could not be built.');
  const figure = new Mesh(merged, material);
  figure.name = LONE_FIGURE;
  // Shown and hidden per shot, so never merged into the overlook's still meshes.
  figure.userData.static = false;
  figure.visible = false;
  figure.position.set(FIGURE.x, PAD.top, FIGURE.z);
  figure.rotation.y = FIGURE.turn;
  return figure;
}
