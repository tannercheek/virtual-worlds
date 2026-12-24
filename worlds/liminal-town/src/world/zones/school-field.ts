import { Mesh, RingGeometry } from 'three';
import { boxBetween as between, cyl, fence, ground, quad, type Facing } from '../kit';
import { BLEACHERS, FENCE, LAWN_Y, PITCH, PITCH_MIDDLE, SCOREBOARD } from './school-layout';
import type { SchoolMaterials } from './school-materials';
import type { ZoneContext } from './zone';

/**
 * The school field (step 4.7, DESIGN §14): a pitch chalked on the grass, a goal at each end,
 * three runs of bleachers along the north touchline, a blank scoreboard behind the east goal,
 * and a chain-link fence all round with a gate onto the path from the lot.
 */

/** Chalk sits just clear of the grass, as decals do, so the two never flicker through each other. */
const CHALK_Y = LAWN_Y + 0.016;
const LINE = 0.12;

export function buildField(ctx: ZoneContext, sm: SchoolMaterials): void {
  chainLink(ctx);
  pitchLines(ctx);
  const { props } = ctx;
  for (const { x, z } of BLEACHERS) ctx.add(props.place('bleachers', { x, z, y: LAWN_Y }));
  // Each goal's line is the pitch's end; the net runs back behind it.
  ctx.add(props.place('goalposts', { x: PITCH.x0 - 0.75, z: PITCH_MIDDLE.z, y: LAWN_Y, turn: Math.PI / 2 }));
  ctx.add(props.place('goalposts', { x: PITCH.x1 + 0.75, z: PITCH_MIDDLE.z, y: LAWN_Y, turn: -Math.PI / 2 }));
  scoreboard(ctx, sm);
}

/** The fence: a run of chain-link on posts along each side, with a top rail. */
function chainLink({ add, materials: m }: ZoneContext): void {
  const { x0, x1, z0, z1, height, gate } = FENCE;
  const [g0, g1] = gate;
  const runs: [number, number, number, number, Facing][] = [
    [x0, z0, g0, z0, 'pz'],
    [g1, z0, x1, z0, 'pz'],
    [x0, z1, x1, z1, 'nz'],
    [x0, z0, x0, z1, 'px'],
    [x1, z0, x1, z1, 'nx'],
  ];
  for (const [ax, az, bx, bz, facing] of runs) {
    const length = Math.hypot(bx - ax, bz - az);
    const [cx, cz] = [(ax + bx) / 2, (az + bz) / 2];
    add(fence(cx, LAWN_Y + height / 2, cz, length, height, facing, m.chainLink, { sx: Math.max(1, Math.round(length / 2)), sy: 2 }));
    const alongX = az === bz;
    const r = 0.025;
    const rail = { seg: 8 };
    add(alongX ? between(ax, bx, LAWN_Y + height - 0.05, LAWN_Y + height, az - r, az + r, m.metal, rail) : between(ax - r, ax + r, LAWN_Y + height - 0.05, LAWN_Y + height, az, bz, m.metal, rail));
    const posts = Math.max(1, Math.round(length / 4));
    for (let k = 0; k <= posts; k++) {
      const t = k / posts;
      add(cyl(ax + (bx - ax) * t, LAWN_Y, az + (bz - az) * t, 0.04, height + 0.06, m.metal, 5));
    }
  }
  // The gate's posts are heavier.
  for (const x of gate) add(cyl(x, LAWN_Y, z0, 0.07, height + 0.15, m.darkMetal, 6));
}

/** Touchlines, goal lines, halfway line, the centre circle and spot, and a box at each end. */
function pitchLines({ add, materials: m }: ZoneContext): void {
  const { x0, x1, z0, z1, box, circle } = PITCH;
  const h = LINE / 2;
  const along = (a: number, b: number, z: number) => add(ground(a, b, z - h, z + h, CHALK_Y, m.whitePaint, 2));
  const across = (x: number, a: number, b: number) => add(ground(x - h, x + h, a, b, CHALK_Y, m.whitePaint, 2));
  along(x0 - h, x1 + h, z0);
  along(x0 - h, x1 + h, z1);
  across(x0, z0 + h, z1 - h);
  across(x1, z0 + h, z1 - h);
  across(PITCH_MIDDLE.x, z0 + h, z1 - h);
  const [b0, b1] = [PITCH_MIDDLE.z - box.width / 2, PITCH_MIDDLE.z + box.width / 2];
  for (const [line, inward] of [[x0, 1], [x1, -1]] as const) {
    const front = line + inward * box.depth;
    along(Math.min(line, front) + (inward > 0 ? h : -h), Math.max(line, front) + (inward > 0 ? h : -h), b0);
    along(Math.min(line, front) + (inward > 0 ? h : -h), Math.max(line, front) + (inward > 0 ? h : -h), b1);
    across(front, b0 - h, b1 + h);
  }
  const ring = new RingGeometry(circle - h, circle + h, 24, 1).rotateX(-Math.PI / 2).translate(PITCH_MIDDLE.x, CHALK_Y, PITCH_MIDDLE.z);
  add(new Mesh(ring, m.whitePaint));
  add(ground(PITCH_MIDDLE.x - 0.15, PITCH_MIDDLE.x + 0.15, PITCH_MIDDLE.z - 0.15, PITCH_MIDDLE.z + 0.15, CHALK_Y, m.whitePaint, 1));
}

/** The scoreboard on two posts, its blank face toward the pitch. */
function scoreboard({ add, materials: m }: ZoneContext, sm: SchoolMaterials): void {
  const { x, z, width, bottom, height } = SCOREBOARD;
  for (const side of [-1, 1]) add(between(x + 0.05, x + 0.25, LAWN_Y, bottom + height + 0.2, z + side * (width / 2 - 0.4) - 0.1, z + side * (width / 2 - 0.4) + 0.1, m.darkMetal));
  add(between(x - 0.15, x + 0.05, bottom, bottom + height, z - width / 2, z + width / 2, m.darkMetal));
  add(quad(x - 0.17, bottom + height / 2, z, width - 0.1, height - 0.1, 'nx', sm.scoreboard));
  // A little roof over it, against the weather.
  add(between(x - 0.35, x + 0.25, bottom + height, bottom + height + 0.1, z - width / 2 - 0.1, z + width / 2 + 0.1, m.metal));
}
