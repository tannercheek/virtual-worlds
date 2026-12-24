import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, SphereGeometry, Vector3, type Material } from 'three';
import { flicker } from '../../engine/lights';
import type { Rng } from '../../engine/clock';
import { boxBetween as between, cyl, gable, quad, type BoxMaterial, type Facing, type WindowBatch } from '../kit';
import type { TownMaterials } from '../materials';
import type { SuburbsMaterials } from './suburbs-materials';
import {
  DRIVE_Y,
  FLOOR_Y,
  GARAGE,
  HOOP_HOUSE,
  LAWN_Y,
  STOREY,
  TURN,
  TV_HOUSE,
  WINDOW,
  spans,
  toWorld,
  turnFacing,
  worldRect,
  type House,
} from './suburbs-layout';
import type { ZoneContext } from './zone';

/**
 * One suburban house (step 4.6, DESIGN §6 and §14): a timber-framed box on a low foundation,
 * clad in siding, stucco or brick, under a shingled gable, with a porch step and hood over the
 * front door, a garage beside it on most lots, windows on every face, and on some a chimney or
 * a TV aerial. Built in the house's own frame (its front along local z = 0, facing +z), then
 * turned into place. Only the windows go straight into the town's batch, in town coordinates.
 */

const INCANDESCENT = new Color('#ffc890');
const CRT = new Color('#8fb0ff');

export function buildHouse(ctx: ZoneContext, sm: SuburbsMaterials, windows: WindowBatch, h: House, rng: Rng): Group {
  const { materials: m } = ctx;
  const g = new Group();
  g.name = `house-${h.id}`;
  const wall = m[h.wall];
  const { body, garage, door } = spans(h);
  const top = FLOOR_Y + h.storeys * STOREY;
  const { depth } = h;

  // Foundation, walls, the band under the eaves and, on two storeys, one between the floors.
  g.add(between(body.x0 - 0.05, body.x1 + 0.05, LAWN_Y, FLOOR_Y, -depth - 0.05, 0.05, m.trim));
  g.add(between(body.x0, body.x1, FLOOR_Y, top, -depth, 0, [wall, wall, m.trim, wall, wall, wall]));
  g.add(between(body.x0 - 0.04, body.x1 + 0.04, top - 0.18, top, -depth - 0.04, 0.04, m.trim));
  if (h.storeys === 2) g.add(between(body.x0 - 0.03, body.x1 + 0.03, FLOOR_Y + STOREY - 0.08, FLOOR_Y + STOREY, -depth - 0.03, 0.03, m.trim));

  const ridge = roof(g, m, wall, h, body.x0, body.x1, top);
  porch(ctx, g, sm, h, door);
  houseWindows(ctx, g, sm, windows, h, rng);
  if (garage) {
    if (h.id === HOOP_HOUSE) openGarage(ctx, g, sm, h, garage.x0, garage.x1);
    else closedGarage(g, m, sm, wall, h, garage.x0, garage.x1);
  }

  // A downpipe at the front corner away from the door, and on some roofs a chimney or an aerial.
  const corner = door > (body.x0 + body.x1) / 2 ? body.x0 + 0.12 : body.x1 - 0.12;
  g.add(between(corner - 0.05, corner + 0.05, LAWN_Y, top, 0.02, 0.12, m.darkMetal));
  if (h.chimney) {
    const cx = h.roof === 'side' ? (door > 0 ? body.x0 + 1.3 : body.x1 - 1.3) : body.x1 - 1.1;
    const cz = h.roof === 'side' ? -depth / 2 - 0.55 : -depth * 0.62;
    g.add(between(cx - 0.36, cx + 0.36, top - 0.4, ridge + 0.7, cz - 0.36, cz + 0.36, m.redBrick));
    g.add(between(cx - 0.42, cx + 0.42, ridge + 0.7, ridge + 0.82, cz - 0.42, cz + 0.42, m.trim));
  } else if (rng() < 0.5) {
    const ax = (body.x0 + body.x1) / 2 + (rng() - 0.5) * 2;
    const az = h.roof === 'side' ? -depth / 2 : -depth * 0.4;
    g.add(cyl(ax, ridge - 0.05, az, 0.025, 1.6, m.darkMetal, 4));
    for (const [y, half] of [[1.1, 0.7], [1.4, 0.5]] as const) g.add(between(ax - 0.015, ax + 0.015, ridge + y, ridge + y + 0.03, az - half, az + half, m.darkMetal));
  }

  const [x, z] = toWorld(h, 0, 0);
  g.position.set(x, 0, z);
  g.rotation.y = TURN[h.facing];
  return g;
}

/** The shingled gable, its ends in the wall's own cladding. Returns the ridge's height. */
function roof(g: Group, m: TownMaterials, wall: Material, h: House, x0: number, x1: number, top: number): number {
  const { depth } = h;
  if (h.roof === 'side') {
    const rise = depth * 0.27;
    g.add(gable(x0, x1, -depth, 0, top, rise, m.shingles, 0.45));
    g.add(gableEnd([x0, top, -depth], [x0, top, 0], [x0, top + rise, -depth / 2], [-1, 0, 0], wall));
    g.add(gableEnd([x1, top, -depth], [x1, top, 0], [x1, top + rise, -depth / 2], [1, 0, 0], wall));
    return top + rise;
  }
  // The ridge runs front to back: the same gable, built turned a quarter.
  const rise = (x1 - x0) * 0.3;
  const turned = new Group();
  turned.rotation.y = Math.PI / 2;
  turned.add(gable(0, depth, x0, x1, top, rise, m.shingles, 0.45));
  g.add(turned);
  const mid = (x0 + x1) / 2;
  g.add(gableEnd([x0, top, 0], [x1, top, 0], [mid, top + rise, 0], [0, 0, 1], wall));
  g.add(gableEnd([x0, top, -depth], [x1, top, -depth], [mid, top + rise, -depth], [0, 0, -1], wall));
  return top + rise;
}

/**
 * A wall-clad triangle closing a gable's end, a little proud of the roof's own end so the two
 * never fight, with its texture measured in metres across the wall.
 */
function gableEnd(a: readonly number[], b: readonly number[], c: readonly number[], outward: readonly [number, number, number], material: Material): Mesh {
  const lift = 0.03;
  const out = new Vector3(...outward);
  const points = [a, b, c].map(([x = 0, y = 0, z = 0]) => new Vector3(x, y, z).addScaledVector(out, lift));
  const [p, q, r] = points as [Vector3, Vector3, Vector3];
  const normal = new Vector3().subVectors(q, p).cross(new Vector3().subVectors(r, p));
  const ordered = normal.dot(out) < 0 ? [p, r, q] : [p, q, r];
  const across = outward[0] !== 0 ? (v: Vector3) => v.z : (v: Vector3) => v.x;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(ordered.flatMap((v) => [v.x, v.y, v.z]), 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(ordered.flatMap(() => [...outward]), 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(ordered.flatMap((v) => [across(v), v.y]), 2));
  return new Mesh(geometry, material);
}

/** The step, a hood over the door on two posts, the door in its frame, and the porch lamp. */
function porch(ctx: ZoneContext, g: Group, sm: SuburbsMaterials, h: House, door: number): void {
  const { materials: m, params } = ctx;
  g.add(between(door - 0.95, door + 0.95, LAWN_Y, FLOOR_Y, 0, 1.25, m.concrete));
  const hood = FLOOR_Y + 2.45;
  g.add(between(door - 1.0, door + 1.0, hood, hood + 0.1, 0, 1.15, m.trim));
  for (const side of [-1, 1]) g.add(between(door + side * 0.88 - 0.05, door + side * 0.88 + 0.05, FLOOR_Y, hood, 1.0, 1.1, m.trim));
  g.add(quad(door, FLOOR_Y + 1.05, 0.02, 1.0, 2.1, 'pz', m.wood));
  for (const side of [-1, 1]) g.add(between(door + side * 0.56 - 0.05, door + side * 0.56 + 0.05, FLOOR_Y, FLOOR_Y + 2.2, 0, 0.06, m.trim));
  g.add(between(door - 0.61, door + 0.61, FLOOR_Y + 2.15, FLOOR_Y + 2.25, 0, 0.06, m.trim));
  if (h.porch === 'none') return;

  // Beside the door, on the side away from the garage.
  const lx = door - (h.garage ?? -1) * 0.85;
  const y = FLOOR_Y + 1.85;
  g.add(between(lx - 0.08, lx + 0.08, y - 0.05, y + 0.27, 0, 0.04, m.darkMetal));
  g.add(between(lx - 0.07, lx + 0.07, y, y + 0.2, 0.04, 0.16, h.porch === 'lit' ? sm.porchLens : m.darkMetal));
  if (h.porch !== 'lit') return;
  const [x, z] = toWorld(h, lx, 0.55);
  ctx.lights.add({ kind: 'porch', pos: [x, y + 0.1, z], range: 6, color: () => INCANDESCENT, intensity: () => 1.0 * params.lamp });
}

/**
 * Windows on every face, with a sill under each and, on some houses, dark shutters on the
 * front ones. The ground floor leaves room for the door, and for the garage on its side. On
 * the TV house, the front window nearest the door shows the TV's flickering blue instead.
 */
function houseWindows(ctx: ZoneContext, g: Group, sm: SuburbsMaterials, windows: WindowBatch, h: House, rng: Rng): void {
  const { materials: m } = ctx;
  const { body, door } = spans(h);
  const { depth } = h;
  const shutters = rng() < 0.45;
  let tvDone = h.id !== TV_HOUSE;

  /** One window at `along` on the face `face` (local), with its sill. */
  const add = (face: Facing, along: number, floor: number) => {
    const y = FLOOR_Y + floor * STOREY + WINDOW.centre;
    const sill = y - WINDOW.height / 2;
    const half = WINDOW.width / 2 + 0.07;
    // The face's line, and where along it the window sits, in the house's frame.
    const [lx, lz] = face === 'pz' ? [along, 0] : face === 'nz' ? [along, -depth] : face === 'px' ? [body.x1, along] : [body.x0, along];
    const out = face === 'pz' || face === 'px' ? 1 : -1;
    if (face === 'pz' || face === 'nz') {
      const [z0, z1] = out > 0 ? [lz, lz + 0.12] : [lz - 0.12, lz];
      g.add(between(lx - half, lx + half, sill - 0.07, sill, z0, z1, m.trim));
      if (shutters && face === 'pz') {
        for (const side of [-1, 1]) g.add(between(lx + side * (half + 0.2) - 0.18, lx + side * (half + 0.2) + 0.18, sill, sill + WINDOW.height, lz, lz + 0.05, m.darkMetal));
      }
    } else {
      const [x0, x1] = out > 0 ? [lx, lx + 0.12] : [lx - 0.12, lx];
      g.add(between(x0, x1, sill - 0.07, sill, lz - half, lz + half, m.trim));
    }
    const [wx, wz] = toWorld(h, lx, lz);
    const facing = turnFacing(h, face);
    if (!tvDone && face === 'pz' && floor === 0) {
      tvDone = true;
      tvWindow(ctx, g, sm, h, lx, y);
      return;
    }
    // The hoop house's rooms stay dark, so its garage is the one light in its yard (DESIGN §5).
    windows.add(wx, y, wz, WINDOW.width, WINDOW.height, facing, 1, 1, h.id !== HOOP_HOUSE);
  };

  const width = body.x1 - body.x0;
  const slots = Math.max(2, Math.floor(width / 2.5));
  const slotAt = (i: number) => body.x0 + ((i + 0.5) * width) / slots;
  // Nearest the door first, so the TV house's TV is in the window by the door.
  const order = [...Array(slots).keys()].sort((a, b) => Math.abs(slotAt(a) - door) - Math.abs(slotAt(b) - door));
  for (let floor = 0; floor < h.storeys; floor++) {
    for (const i of order) {
      const along = slotAt(i);
      if (floor === 0 && Math.abs(along - door) < 1.35) continue;
      add('pz', along, floor);
    }
    for (const along of [body.x0 + width * 0.3, body.x1 - width * 0.3]) add('nz', along, floor);
    const sides = depth >= 9 ? [-depth * 0.3, -depth * 0.7] : [-depth / 2];
    for (const along of sides) {
      if (floor > 0 || h.garage !== 1) add('px', along, floor);
      if (floor > 0 || h.garage !== -1) add('nx', along, floor);
    }
  }
}

/**
 * The window with the TV on behind it: the blinds lit from inside in the TV's blue, changing
 * with the picture (Interior flicker), and a faint patch of the same blue on the lawn outside
 * (DESIGN §5: interiors glow outward).
 */
function tvWindow(ctx: ZoneContext, g: Group, sm: SuburbsMaterials, h: House, lx: number, y: number): void {
  const { params } = ctx;
  g.add(quad(lx, y, 0.03, WINDOW.width, WINDOW.height, 'pz', sm.tvWindow));
  const tv = (t01: number) => params.interior * flicker.tv(t01, params.loop, params.interiorFlicker, 61);
  ctx.lights.glow(sm.tvWindow, (t01, out) => out.copy(CRT).multiplyScalar(0.85 * tv(t01)));
  const [x, z] = toWorld(h, lx, 1.2);
  ctx.lights.add({ kind: 'bulb', pos: [x, y - 0.3, z], range: 4.5, color: () => CRT, intensity: (t01) => 0.55 * tv(t01) });
}

/** A shut garage: a box with its door, under a lower gable whose outer end is clad like the house. */
function closedGarage(g: Group, m: TownMaterials, sm: SuburbsMaterials, wall: Material, h: House, x0: number, x1: number): void {
  const { depth, wall: height, door } = GARAGE;
  g.add(between(x0, x1, LAWN_Y, height, -depth, 0, [wall, wall, m.trim, wall, wall, wall]));
  garageRoof(g, m, wall, h, x0, x1);
  const cx = (x0 + x1) / 2;
  g.add(quad(cx, DRIVE_Y + door.height / 2, 0.03, door.width, door.height, 'pz', sm.garageDoor));
  g.add(between(cx - door.width / 2 - 0.08, cx + door.width / 2 + 0.08, DRIVE_Y + door.height, DRIVE_Y + door.height + 0.1, 0, 0.06, m.trim));
}

function garageRoof(g: Group, m: TownMaterials, wall: Material, h: House, x0: number, x1: number): void {
  const { depth, wall: height, rise } = GARAGE;
  g.add(gable(x0, x1, -depth, 0, height, rise, m.shingles, 0.3));
  // Only the end away from the house shows.
  const outer = h.garage === 1 ? x1 : x0;
  g.add(gableEnd([outer, height, -depth], [outer, height, 0], [outer, height + rise, -depth / 2], [h.garage === 1 ? 1 : -1, 0, 0], wall));
}

/**
 * The hoop house's garage, its door stuck half open with the light on inside (DESIGN §14): a
 * workbench, shelves of boxes and a mower in the light, which spills out under the door onto
 * the drive. Its walls are thin, so the inside can be seen, and it's dry inside.
 */
function openGarage(ctx: ZoneContext, g: Group, sm: SuburbsMaterials, h: House, x0: number, x1: number): void {
  const { materials: m, params } = ctx;
  const wall = m[h.wall];
  const { depth, wall: height, door } = GARAGE;
  const t = 0.15;
  const cx = (x0 + x1) / 2;
  const inside = m.trim;
  // Per face: +x, −x, top, bottom, +z, −z.
  const faces = (px: Material, nx: Material, pz: Material, nz: Material): BoxMaterial => [px, nx, inside, inside, pz, nz];
  g.add(between(x0, x1, LAWN_Y, DRIVE_Y, -depth, 0, m.concrete));
  if (h.garage === 1) g.add(between(x1 - t, x1, LAWN_Y, height, -depth, 0, faces(wall, inside, wall, wall)));
  else g.add(between(x0, x0 + t, LAWN_Y, height, -depth, 0, faces(inside, wall, wall, wall)));
  g.add(between(x0, x1, LAWN_Y, height, -depth, -depth + t, faces(wall, wall, inside, wall)));
  g.add(between(x0, x1, height - 0.1, height, -depth, 0, inside));
  // The front: a pier each side of the door and the header over it.
  const [d0, d1] = [cx - door.width / 2, cx + door.width / 2];
  g.add(between(x0, d0, LAWN_Y, height - 0.1, -t, 0, faces(inside, inside, wall, inside)));
  g.add(between(d1, x1, LAWN_Y, height - 0.1, -t, 0, faces(inside, inside, wall, inside)));
  g.add(between(d0, d1, DRIVE_Y + door.height, height - 0.1, -t, 0, faces(inside, inside, wall, inside)));
  g.add(between(d0 - 0.08, d1 + 0.08, DRIVE_Y + door.height, DRIVE_Y + door.height + 0.1, 0, 0.06, m.trim));
  garageRoof(g, m, wall, h, x0, x1);

  // The door, rolled half up: its lower sections show under the header, its bottom rail dark.
  const gap = 1.05;
  const shown = door.height - gap;
  const panel = quad(cx, DRIVE_Y + gap + shown / 2, -0.08, door.width - 0.04, shown, 'pz', sm.garageDoor);
  const uv = panel.geometry.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (shown / door.height));
  g.add(panel);
  g.add(between(d0, d1, DRIVE_Y + gap - 0.05, DRIVE_Y + gap, -0.14, -0.06, m.darkMetal));

  // Inside: a bench along the back wall, shelves with boxes, a mower, paint tins.
  const back = -depth + t;
  g.add(between(cx - 1.3, cx + 1.3, DRIVE_Y, DRIVE_Y + 0.88, back, back + 0.62, m.wood));
  g.add(between(cx - 1.3, cx + 1.3, DRIVE_Y + 1.55, DRIVE_Y + 1.6, back, back + 0.35, m.wood));
  for (const [bx, w, hgt] of [[-0.9, 0.5, 0.35], [-0.3, 0.42, 0.3], [0.55, 0.6, 0.4]] as const) {
    g.add(between(cx + bx - w / 2, cx + bx + w / 2, DRIVE_Y + 1.6, DRIVE_Y + 1.6 + hgt, back + 0.02, back + 0.32, m.beigeSiding));
  }
  for (const [tx, tz] of [[0.9, 0.3], [1.05, 0.55]] as const) g.add(cyl(cx + tx, DRIVE_Y + 0.88, back + tz, 0.1, 0.2, m.metal, 6));
  const side = h.garage === 1 ? x1 - t - 0.55 : x0 + t + 0.55;
  g.add(between(side - 0.3, side + 0.3, DRIVE_Y + 0.12, DRIVE_Y + 0.42, -3.6, -2.9, m.paintedRed));
  g.add(between(side - 0.04, side + 0.04, DRIVE_Y + 0.4, DRIVE_Y + 1.0, -2.85, -2.75, m.darkMetal));
  for (const wz of [-3.55, -2.95]) for (const s of [-1, 1]) g.add(cyl(side + s * 0.3, DRIVE_Y, wz, 0.09, 0.12, m.tire, 6));

  // The bulb on its flex, and its light, which reaches out over the drive.
  g.add(cyl(cx, height - 0.4, -2.4, 0.01, 0.3, m.darkMetal, 4));
  const bulb = new Mesh(new SphereGeometry(0.08, 6, 4), sm.garageBulb);
  bulb.position.set(cx, height - 0.45, -2.4);
  g.add(bulb);
  // The light is set low, just inside the door, so its pool spreads out under it over the drive.
  const [lx, lz] = toWorld(h, cx, -1.2);
  const light = ctx.lights.add({ kind: 'bulb', pos: [lx, 1.3, lz], range: 9.5, color: () => INCANDESCENT, intensity: () => 3.6 * params.interior });
  ctx.lights.link(sm.garageBulb, light, { scale: 1.4 });
  const dry = worldRect(h, x0, x1, -depth, 0);
  ctx.weather.addDryVolume([dry.x0, LAWN_Y - 0.2, dry.z0], [dry.x1, height + 0.2, dry.z1]);
}
