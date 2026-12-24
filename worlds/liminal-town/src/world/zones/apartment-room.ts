import { Color, type Material, type Vector3 } from 'three';
import { flicker } from '../../engine/lights';
import { psxGlobals } from '../../engine/psx-material';
import { glassMaterial } from '../../engine/special-materials';
import { boxBetween as between, quad } from '../kit';
import { BLOCKS, HOME, HOME_ROOM, WALL_TOP, WINDOW, faceAt, panelCentre, windowWidth, type Block } from './apartments-layout';
import { createApartmentRoomMaterials, type ApartmentRoomMaterials } from './apartments-materials';
import type { ZoneContext } from './zone';

/**
 * The 4th-floor apartment (step 4.4, DESIGN §12 and §14, ref 4): a small study behind the south
 * block's wide window, looking north across the courtyard to the north block. A desk against
 * the window with a CRT monitor showing a plain soft-blue glow (DESIGN §9), a keyboard, a mug,
 * books and the computer beside it; a radiator under the window, curtains drawn back, a chair
 * pushed away from the desk, and a lamp on a cabinet. Warm inside, cold outside. The lamp is
 * the one practical that can flicker.
 *
 * The block itself stays one solid box round the room. From inside, its outer wall is seen
 * from behind and so isn't drawn (three.js draws front faces only), which leaves the window
 * open, while from outside the block looks like every other. So the room can't be seen from
 * anywhere but inside the block, and the town only draws it then (`canSeeHome`, D49).
 */

/** The window in the room's front wall: its edges along x, and its sill and head. */
export function homeWindow() {
  const block = BLOCKS.find((candidate) => candidate.id === HOME.block) as Block;
  const centre = panelCentre(block, HOME.panel);
  const width = windowWidth(HOME.panel);
  const sill = HOME_ROOM.y0 + WINDOW.centre - WINDOW.height / 2;
  return { block, centre, x0: centre - width / 2, x1: centre + width / 2, sill, head: sill + WINDOW.height, face: faceAt(block, 'front') };
}

/** Where things stand: the desk under the window's east half, the radiator under its west. */
export const DESK = { x: -69.9, z: -97.36 } as const;
const DESK_TOP = 0.75;

/**
 * Whether the camera could see into the room: only from inside its block, give or take the
 * camera's near plane. From anywhere else the block's solid walls hide it.
 */
export function canSeeHome(camera: Vector3): boolean {
  const { block } = homeWindow();
  const margin = 0.5;
  return (
    camera.x > block.x0 - margin &&
    camera.x < block.x1 + margin &&
    camera.z > block.z0 - margin &&
    camera.z < block.z1 + margin &&
    camera.y > -margin &&
    camera.y < WALL_TOP + margin
  );
}

export function buildApartmentRoom(ctx: ZoneContext): void {
  shell(ctx, createApartmentRoomMaterials());
  furniture(ctx);
  const glass = glassMaterial(ctx.textures.glassDrops);
  ctx.weather.addGlass(glass);
  windowGlass(ctx, glass);
  lights(ctx, glass.uniforms.uGlassLight.value);
  const r = HOME_ROOM;
  ctx.weather.addDryVolume([r.x0, r.y0 - 0.2, r.z0], [r.x1, r.y1 + 0.2, r.z1]);
}

/** Wallpaper on four walls, parquet underfoot, a plain ceiling, the door to the hall. */
function shell(ctx: ZoneContext, am: ApartmentRoomMaterials): void {
  const { add, materials: m } = ctx;
  const r = HOME_ROOM;
  const { paper, plain } = { paper: am.wallpaper, plain: am.plaster };
  type Faces = readonly [Material, Material, Material, Material, Material, Material];
  // Faces in three.js order: +x, −x, top, bottom, +z, −z. Only the room's side of each shows.
  const inward = (face: 0 | 1 | 4 | 5): Faces => [0, 1, 2, 3, 4, 5].map((i) => (i === face ? paper : plain)) as unknown as Faces;
  // Every piece runs on past its corners into the next, so no hairline crack opens where two
  // meet: behind them is the block's empty inside, which would show through as black.
  const t = 0.15;
  const w = homeWindow();
  const outer = w.face + 0.015;
  add(between(r.x0 - t, r.x1 + t, r.y0 - t, r.y0, outer, r.z1 + t, [plain, plain, am.parquet, plain, plain, plain]));
  add(between(r.x0 - t, r.x1 + t, r.y1, r.y1 + t, outer, r.z1 + t, plain));
  add(between(r.x0 - t, r.x0, r.y0 - t, r.y1 + t, outer, r.z1 + t, inward(0)));
  add(between(r.x1, r.x1 + t, r.y0 - t, r.y1 + t, outer, r.z1 + t, inward(1)));
  add(between(r.x0 - t, r.x1 + t, r.y0 - t, r.y1 + t, r.z1, r.z1 + t, inward(5)));

  // The window wall, in four pieces round the opening. Its outside stays a hair behind the
  // block's face, so the two never flicker through each other.
  const front = (x0: number, x1: number, y0: number, y1: number) => add(between(x0, x1, y0, y1, outer, r.z0, [plain, plain, plain, plain, paper, plain]));
  front(r.x0 - t, w.x0, r.y0 - t, r.y1 + t);
  front(w.x1, r.x1 + t, r.y0 - t, r.y1 + t);
  front(w.x0, w.x1, r.y0 - t, w.sill);
  front(w.x0, w.x1, w.head, r.y1 + t);
  // The inside sill: a painted board laid on the wall below, a little proud of it.
  add(between(w.x0 - 0.08, w.x1 + 0.08, w.sill, w.sill + 0.03, w.face + 0.16, r.z0 + 0.05, m.interiorTrim));
  // Skirting along the walls, and the door to the hall, shut.
  add(between(r.x0, r.x1, r.y0, r.y0 + 0.08, r.z1 - 0.02, r.z1, m.interiorDark));
  add(quad(-71.6, r.y0 + 1.03, r.z1 - 0.01, 0.85, 2.05, 'nz', m.interiorDark));
  add(between(-71.24, -71.18, r.y0 + 0.95, r.y0 + 1.0, r.z1 - 0.07, r.z1 - 0.01, m.interiorTrim));
}

function furniture(ctx: ZoneContext): void {
  const { add, props, params } = ctx;
  const r = HOME_ROOM;
  const w = homeWindow();
  const top = r.y0 + DESK_TOP;
  // Everything faces south, into the room, its back to the window.
  add(props.place('desk', { x: DESK.x, z: DESK.z, y: r.y0 }));
  add(props.place('crt-monitor', { x: -69.95, z: -97.33, y: top }));
  add(props.place('keyboard', { x: -69.95, z: -97.06, y: top }));
  add(props.place('pc-tower', { x: -69.43, z: -97.48, y: top }));
  add(props.place('mug', { x: -69.48, z: -97.12, y: top, seed: 2 }));
  add(props.place('books', { x: -70.33, z: -97.55, y: top, seed: 4 }));
  add(props.place('radiator', { x: -71.0, z: r.z0 + 0.17, y: r.y0 }));
  // Pushed back and turned, as if someone just got up (DESIGN §1).
  add(props.place('chair', { x: -69.35, z: -96.25, y: r.y0, turn: Math.PI - 0.6 }));
  add(props.place('nightstand', { x: -68.62, z: -97.5, y: r.y0 }));
  add(
    props.place('table-lamp', {
      x: -68.62,
      z: -97.5,
      y: r.y0 + 0.56,
      flicker: (t01) => flicker.bulb(t01, params.loop, params.interiorFlicker, 44),
    }),
  );
  // Curtains drawn right back, clear of the window, on a rod as long as the wall allows. Each
  // side's folds move out past the window's edge; the rod stretches to carry them.
  const curtains = props.place('curtains', { x: w.centre, z: r.z0 + 0.06, y: r.y0 + 0.45 });
  const drawnBack = (w.x1 - w.x0) / 2 - 0.15;
  for (const part of curtains.children) {
    if (Math.abs(part.position.x) > 0.05) part.position.x += Math.sign(part.position.x) * drawnBack;
    else part.scale.x = 1.9;
  }
  add(curtains);
}

/**
 * The glass, and the frame: an old double window, a post down the middle and a bar across near
 * the top where the small vent pane opens. Dark, as ref 1's frame cuts the view.
 */
function windowGlass(ctx: ZoneContext, glass: Material): void {
  const { add, materials: m } = ctx;
  const w = homeWindow();
  const z = w.face + 0.12;
  const pane = quad(w.centre, (w.sill + w.head) / 2, z, w.x1 - w.x0, w.head - w.sill, 'nz', glass);
  // After everything solid, since it's see-through.
  pane.renderOrder = 2;
  add(pane);
  // Butted together, never overlapping: so close to the camera, two faces in one plane would
  // flicker against each other.
  const frame = m.interiorDark;
  const [z0, z1] = [z - 0.03, z + 0.04];
  const bar = 0.07;
  const [inner0, inner1] = [w.x0 + bar, w.x1 - bar];
  const [low, high] = [w.sill + bar, w.head - bar];
  add(between(w.x0, inner0, w.sill, w.head, z0, z1, frame));
  add(between(inner1, w.x1, w.sill, w.head, z0, z1, frame));
  add(between(inner0, inner1, w.sill, low, z0, z1, frame));
  add(between(inner0, inner1, high, w.head, z0, z1, frame));
  add(between(w.centre - 0.045, w.centre + 0.045, low, high, z0, z1, frame));
  add(between(inner0, w.centre - 0.045, high - 0.36, high - 0.3, z0, z1, frame));
}

/**
 * The lamp's light fills the small room more widely than the prop's own pool, so the walls
 * read from the desk. Raindrops and snow on the glass catch it.
 */
function lights(ctx: ZoneContext, glassLight: Color): void {
  const { params } = ctx;
  const warm = new Color('#ffc890');
  const r = HOME_ROOM;
  const lamp = ctx.lights.add({
    kind: 'bulb',
    interior: true,
    pos: [-68.9, r.y0 + 1.25, -96.6],
    range: 6.5,
    color: () => warm,
    intensity: (t01) => 1.5 * params.interior * flicker.bulb(t01, params.loop, params.interiorFlicker, 44),
  });
  const ambient = new Color();
  ctx.onFrame((t01) => {
    ctx.lights.shine(lamp, t01, glassLight).multiplyScalar(0.5);
    glassLight.add(ambient.copy(psxGlobals.uAmbient.value).multiplyScalar(0.6));
  });
}
