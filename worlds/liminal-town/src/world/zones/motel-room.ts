import { Color, type Material } from 'three';
import { flicker } from '../../engine/lights';
import { psxGlobals } from '../../engine/psx-material';
import { glassMaterial } from '../../engine/special-materials';
import { boxBetween as between, quad } from '../kit';
import type { Rect } from '../layout';
import { fadingRoom } from '../room-fog';
import { EAVE_Y, FLOOR_Y, WINDOW, WEST_WING, doorAt, windowAt, type Room } from './motel-layout';
import type { MotelMaterials } from './motel-materials';
import type { ZoneContext } from './zone';

/**
 * Room 1, a room you can stand in (step 4.3, DESIGN §12 and §14): a double bed facing the
 * window, a nightstand and its lamp beside it, a TV on a dresser by its foot, a framed landscape, an
 * air conditioner under a curtained window that looks out over the lot to the neon, and a
 * dark bathroom door. Warm lamplight inside, the cold lot outside. The TV is its one flicker.
 */

const WALL = 0.2;
const CEILING_Y = 2.6;
/** The bathroom's wall, across the back of the room, and its door at the south end. */
const BATHROOM_X = -225.6;
const BATHROOM_DOOR = { width: 0.75, inset: 0.12 } as const;

export interface RoomInside {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** The room inside its walls. */
export function roomInside(room: Room): RoomInside {
  return { x0: WEST_WING.x0 + WALL, x1: WEST_WING.x1 - WALL, z0: room.span[0] + WALL, z1: room.span[1] - WALL };
}

/** The room with its walls: its slice of the west wing. */
export function roomOutside(room: Room): Rect {
  return { x0: WEST_WING.x0, x1: WEST_WING.x1, z0: room.span[0], z1: room.span[1] };
}

export function buildMotelRoom(motel: ZoneContext, mm: MotelMaterials, room: Room): void {
  // Seen from the lot, the room fades with its building (D76).
  const ctx = fadingRoom(motel, roomOutside(room));
  const inside = roomInside(room);
  shell(ctx, room, inside, mm.wallpaper, mm.carpet);
  furniture(ctx, room, inside);
  const glass = glassMaterial(ctx.textures.glassDrops);
  ctx.weather.addGlass(glass);
  windowGlass(ctx, room, glass);
  lights(ctx, room, inside, glass.uniforms.uGlassLight.value);
}

/** Stucco outside, wallpaper in, a carpeted floor, a tiled ceiling and the bathroom's wall. */
function shell(ctx: ZoneContext, room: Room, r: RoomInside, paper: Material, carpet: Material): void {
  const { add, materials: m } = ctx;
  const out = m.greenStucco;
  const [z0, z1] = room.span;
  type Faces = readonly [Material, Material, Material, Material, Material, Material];
  // Faces in three.js order: +x, −x, top, bottom, +z, −z.
  const faces = (inner: 'px' | 'nx' | 'pz' | 'nz'): Faces => [
    inner === 'px' ? paper : out,
    inner === 'nx' ? paper : out,
    out,
    out,
    inner === 'pz' ? paper : out,
    inner === 'nz' ? paper : out,
  ];
  add(between(WEST_WING.x0, r.x0, 0, EAVE_Y, z0, z1, faces('px')));
  add(between(r.x0, r.x1, 0, EAVE_Y, z0, r.z0, faces('pz')));
  add(between(r.x0, r.x1, 0, EAVE_Y, r.z1, z1, faces('nz')));
  // The front, round the window.
  const w0 = windowAt(room) - WINDOW.width / 2;
  const w1 = windowAt(room) + WINDOW.width / 2;
  const front = (fz0: number, fz1: number, y0: number, y1: number) => add(between(r.x1, WEST_WING.x1, y0, y1, fz0, fz1, faces('nx')));
  front(z0, w0, 0, EAVE_Y);
  front(w1, z1, 0, EAVE_Y);
  front(w0, w1, 0, WINDOW.y0);
  front(w0, w1, WINDOW.y1, EAVE_Y);

  add(between(r.x0, r.x1, 0, FLOOR_Y, r.z0, r.z1, [out, out, carpet, out, out, out]));
  add(between(r.x0, r.x1, CEILING_Y, EAVE_Y, r.z0, r.z1, [paper, paper, out, m.ceilingTiles, paper, paper]));
  add(between(BATHROOM_X - 0.1, BATHROOM_X + 0.1, FLOOR_Y, CEILING_Y, r.z0, r.z1, paper));
  // The bathroom door, shut, and the room's own door from inside.
  const doorZ = r.z1 - BATHROOM_DOOR.inset - BATHROOM_DOOR.width / 2;
  add(quad(BATHROOM_X + 0.11, FLOOR_Y + 1.0, doorZ, BATHROOM_DOOR.width, 2.0, 'px', m.interiorDark));
  add(between(BATHROOM_X + 0.1, BATHROOM_X + 0.14, FLOOR_Y, FLOOR_Y + 2.06, doorZ - 0.41, doorZ - 0.37, m.interiorTrim));
  add(quad(r.x1 - 0.01, FLOOR_Y + 1.05, doorAt(room), 1.0, 2.1, 'nx', m.interiorDark));
  add(between(r.x1 - 0.06, r.x1, FLOOR_Y + 0.95, FLOOR_Y + 1.0, doorAt(room) + 0.32, doorAt(room) + 0.4, m.interiorTrim));
}

/**
 * The bed: one double, its head to the bathroom wall, so it faces the window. Kenney's and
 * the town's beds are singles, so it's one of them half as wide again. Its south side stays
 * clear of the bathroom door.
 */
export const BED_WIDTH_SCALE = 1.5;
export function bedAt(r: RoomInside): readonly [number, number] {
  const halfWidth = (0.96 * BED_WIDTH_SCALE) / 2;
  return [BATHROOM_X + 0.1 + 1.01, r.z1 - BATHROOM_DOOR.inset - BATHROOM_DOOR.width / 2 - 0.05 - halfWidth];
}

function furniture(ctx: ZoneContext, room: Room, r: RoomInside): void {
  const { add, props, materials: m, params } = ctx;
  const [bedX, bedZ] = bedAt(r);
  const head = BATHROOM_X + 0.1;
  // Turned a quarter, so its head (north in its own space) is to the west.
  const bed = props.place('bed', { x: bedX, z: bedZ, y: FLOOR_Y, turn: Math.PI / 2 });
  bed.scale.x = BED_WIDTH_SCALE;
  add(bed);
  const standZ = bedZ - (0.96 * BED_WIDTH_SCALE) / 2 - 0.3;
  add(props.place('nightstand', { x: head + 0.24, z: standZ, y: FLOOR_Y, turn: Math.PI / 2 }));
  add(props.place('table-lamp', { x: head + 0.22, z: standZ, y: FLOOR_Y + 0.55 }));
  add(props.place('picture-frame', { x: head + 0.02, z: bedZ, y: 1.3, turn: Math.PI / 2 }));
  // The dresser against the south wall, beside the bed's foot, with the TV on it.
  const dresserX = r.x1 - 2.1;
  add(props.place('dresser', { x: dresserX, z: r.z1 - 0.27, y: FLOOR_Y, turn: Math.PI }));
  add(
    props.place('crt-tv', {
      x: dresserX,
      z: r.z1 - 0.3,
      y: FLOOR_Y + 0.8,
      turn: Math.PI,
      flicker: (t01) => flicker.tv(t01, params.loop, params.interiorFlicker),
      // Kenney's TV has no screen of its own that can glow blue.
      procedural: true,
    }),
  );
  // Curtains drawn back, wider than the window, so the lot shows between them.
  const curtains = props.place('curtains', { x: r.x1 - 0.04, z: windowAt(room), y: FLOOR_Y + 0.35, turn: -Math.PI / 2 });
  curtains.scale.x = 2;
  add(curtains);
  // The air conditioner under the window, through the wall.
  const ac = windowAt(room);
  add(between(r.x1 - 0.32, r.x1, FLOOR_Y, FLOOR_Y + 0.62, ac - 0.42, ac + 0.42, m.interiorTrim));
  add(quad(r.x1 - 0.33, FLOOR_Y + 0.36, ac, 0.72, 0.34, 'nx', m.interiorDark));
  // A suitcase standing by the north wall: someone just stepped out (DESIGN §1).
  add(between(r.x1 - 2.4, r.x1 - 1.85, FLOOR_Y, FLOOR_Y + 0.62, r.z0 + 0.05, r.z0 + 0.27, m.paintedBlue));
}

/** The pane in the window and its sill: one sheet of glass, so nothing stands in the view. */
function windowGlass(ctx: ZoneContext, room: Room, glass: Material): void {
  const { add, materials: m } = ctx;
  const at = windowAt(room);
  const x = WEST_WING.x1 - 0.08;
  const pane = quad(x, (WINDOW.y0 + WINDOW.y1) / 2, at, WINDOW.width, WINDOW.y1 - WINDOW.y0, 'px', glass);
  // After everything solid, since it's see-through.
  pane.renderOrder = 2;
  add(pane);
  add(between(WEST_WING.x1 - 0.2, WEST_WING.x1 + 0.08, WINDOW.y0 - 0.06, WINDOW.y0, at - WINDOW.width / 2 - 0.1, at + WINDOW.width / 2 + 0.1, m.trim));
}

/**
 * The lamp's light fills the room more widely than the prop's own small pool, so the room
 * reads from the bed. Some of it spills out through the window onto the walk (DESIGN §5),
 * and raindrops on the glass catch it.
 */
function lights(ctx: ZoneContext, room: Room, r: RoomInside, glassLight: Color): void {
  const { params } = ctx;
  const warm = new Color('#ffc890');
  const [, bedZ] = bedAt(r);
  const lamp = ctx.lights.add({
    kind: 'bulb',
    interior: true,
    pos: [BATHROOM_X + 0.6, 1.3, bedZ - 0.9],
    range: 8,
    color: () => warm,
    intensity: () => 1.9 * params.interior,
  });
  ctx.lights.add({
    kind: 'bulb',
    pos: [WEST_WING.x1 + 0.9, 1.5, windowAt(room)],
    range: 5,
    color: () => warm,
    intensity: () => 0.55 * params.interior,
  });
  const ambient = new Color();
  ctx.onFrame((t01) => {
    ctx.lights.shine(lamp, t01, glassLight).multiplyScalar(0.5);
    glassLight.add(ambient.copy(psxGlobals.uAmbient.value).multiplyScalar(0.6));
  });
}
