import { Color, CylinderGeometry, Mesh } from 'three';
import { flicker } from '../../engine/lights';
import { psxGlobals } from '../../engine/psx-material';
import { glassMaterial } from '../../engine/special-materials';
import { boxBetween as between, quad } from '../kit';
import { glowing } from '../materials';
import { fadingRoom } from '../room-fog';
import type { ZoneContext } from './zone';

// The room: walls, floor height, ceiling height, then the front window's opening.
/** The whole building, kitchen included. */
export const DINER = { x0: -6, x1: 6, z0: 7, z1: 17 } as const;
/** The dining room inside its walls. */
export const DINER_ROOM = { x0: -5.75, x1: 5.75, z0: 7.3, z1: 12 } as const;
const FLOOR_Y = 0.15;
const CEILING_Y = 3.3;
const WINDOW = { x0: -4.8, x1: 2.8, y0: 1.0, y1: 2.9 } as const;
/** The two ceiling tubes. The second one is failing. */
const TUBES = [
  [-1.4, 9.3],
  [2.6, 10.7],
] as const;

/**
 * The diner on the south side of main street: a room you can stand in, seen through its big
 * front window, with booths, a counter and stools, lit by two fluorescent tubes. An exact
 * port of the prototype.
 */
export function buildDiner(town: ZoneContext): void {
  // Seen from the street, the room fades with its building (D76).
  const ctx = fadingRoom(town, DINER);
  const { add, materials: m } = ctx;
  const outside = m.dinerStucco;
  const inside = m.dinerWall;
  // Six materials per box: +x, −x, top, bottom, +z, −z.
  const face = (px = outside, nx = outside, py = outside, ny = outside, pz = outside, nz = outside) =>
    [px, nx, py, ny, pz, nz] as const;

  const { x0, x1, z0, z1 } = DINER_ROOM;
  add(between(x0, x1, 0, FLOOR_Y, z0, z1, face(outside, outside, m.checkerFloor)));
  // Its underside is the ceiling.
  add(between(-6, 6, CEILING_Y, 4.6, z0, z1, face(outside, outside, m.gravel, m.ceilingTiles)));
  add(between(-6, x0, 0, CEILING_Y, z0, z1, face(inside)));
  add(between(x1, 6, 0, CEILING_Y, z0, z1, face(outside, inside)));
  // The kitchen block behind the back wall.
  add(between(-6, 6, 0, 4.6, z1, 17, face(outside, outside, m.gravel, outside, outside, inside)));

  // The front wall, around the window and the door.
  const front = face(outside, outside, outside, outside, inside);
  add(between(-6, WINDOW.x0, 0, 4.6, 7, z0, front));
  add(between(WINDOW.x1, 6, 0, 4.6, 7, z0, front));
  add(between(WINDOW.x0, WINDOW.x1, 0, WINDOW.y0, 7, z0, front));
  add(between(WINDOW.x0, WINDOW.x1, WINDOW.y1, 4.6, 7, z0, front));
  for (const x of [-2.2, 0.4]) add(between(x - 0.04, x + 0.04, WINDOW.y0, WINDOW.y1, 7.12, 7.24, m.interiorTrim));
  add(between(WINDOW.x0, WINDOW.x1, WINDOW.y0 - 0.05, WINDOW.y0, 7, 7.42, m.interiorTrim));
  add(quad(4, 1.2, 6.98, 1.0, 2.1, 'nz', m.carGlass));
  add(quad(4, 1.2, 7.32, 1.0, 2.1, 'pz', m.interiorDark));
  add(quad(-1, 3.55, 6.97, 4.2, 1.05, 'nz', m.dinerSign));
  add(between(-6.1, 6.1, 4.4, 4.75, 6.85, 7.4, m.trim));

  // The whole building, roof included, as in the prototype.
  ctx.weather.addDryVolume([-6, -1, 7.05], [6, 4.7, 17]);
  const glass = glassMaterial(ctx.textures.glassDrops);
  ctx.weather.addGlass(glass);
  const pane = quad(
    (WINDOW.x0 + WINDOW.x1) / 2,
    (WINDOW.y0 + WINDOW.y1) / 2,
    7.2,
    WINDOW.x1 - WINDOW.x0,
    WINDOW.y1 - WINDOW.y0,
    'pz',
    glass,
  );
  // After everything solid, since it's see-through.
  pane.renderOrder = 2;
  add(pane);
  add(quad(1.4, 2.25, 7.36, 0.5, 0.25, 'pz', m.closedSign));
  add(between(1.39, 1.41, 2.37, WINDOW.y1, 7.35, 7.37, m.interiorTrim));

  furniture(ctx);
  lights(ctx, glass.uniforms.uGlassLight.value);
}

function furniture({ add, materials: m }: ZoneContext): void {
  const booth = (cx: number) => {
    add(between(cx - 0.7, cx + 0.7, FLOOR_Y + 0.72, FLOOR_Y + 0.77, 7.42, 8.2, m.formica));
    add(between(cx - 0.06, cx + 0.06, FLOOR_Y, FLOOR_Y + 0.72, 7.7, 7.9, m.chrome));
    for (const side of [-1, 1]) {
      const seat = cx + side * 1.05;
      add(between(seat - 0.3, seat + 0.3, FLOOR_Y, FLOOR_Y + 0.45, 7.4, 8.25, m.vinyl));
      const back = cx + side * 1.3;
      add(between(back - 0.1, back + 0.1, FLOOR_Y + 0.45, FLOOR_Y + 1.15, 7.4, 8.25, m.vinyl));
    }
  };
  booth(-2.9);
  booth(1.0);

  const trim = m.interiorTrim;
  add(between(-4.5, 3.2, FLOOR_Y, FLOOR_Y + 1.0, 10.9, 11.5, [trim, trim, m.formica, trim, trim, m.vinyl]));
  add(between(-4.55, 3.25, FLOOR_Y + 1.0, FLOOR_Y + 1.06, 10.8, 11.55, m.formica));
  for (let i = 0; i < 6; i++) {
    const x = -3.8 + i * 1.25;
    const seat = new Mesh(new CylinderGeometry(0.2, 0.2, 0.08, 6), m.vinyl);
    seat.position.set(x, FLOOR_Y + 0.72, 10.35);
    const post = new Mesh(new CylinderGeometry(0.04, 0.04, 0.7, 4), m.chrome);
    post.position.set(x, FLOOR_Y + 0.35, 10.35);
    add(seat, post);
  }
  add(quad(-0.6, 2.35, 11.97, 1.6, 0.8, 'nz', m.menuBoard));
  add(quad(2.4, 2.5, 11.97, 0.45, 0.45, 'nz', m.clockFace));
  add(quad(4.6, 1.2, 11.97, 0.95, 2.1, 'nz', m.interiorDark));
}

/** The tubes, their light inside, and the spill through the window onto the pavement. */
function lights(ctx: ZoneContext, glassLight: Color): void {
  const { params } = ctx;
  const tubeColor = new Color();
  const color = () => tubeColor.set(params.interiorColor);
  const steady = () => params.interior;
  const failing = (t01: number) =>
    params.interior * flicker.tube(t01, params.loop, params.interiorFlicker);

  const tubeLights = [steady, failing].map((brightness, i) => {
    const [x = 0, z = 0] = TUBES[i] ?? [];
    const tube = glowing.ceilingTube();
    ctx.add(between(x - 0.65, x + 0.65, CEILING_Y - 0.07, CEILING_Y, z - 0.22, z + 0.22, tube));
    const light = ctx.lights.add({
      kind: 'tube',
      interior: true,
      pos: [x, CEILING_Y - 0.25, z],
      range: i === 0 ? 8 : 7,
      color,
      intensity: (t01) => 1.4 * brightness(t01),
    });
    ctx.lights.link(tube, light, { scale: 1.2 });
    return light;
  });
  ctx.lights.add({
    kind: 'tube',
    pos: [-1, 2.2, 6.0],
    range: 8,
    color,
    intensity: (t01) => (0.9 * (steady() + failing(t01))) * 0.5,
  });

  // Raindrops on the glass catch the room's light and the sky's.
  const ambient = new Color();
  const [mainTube] = tubeLights;
  ctx.onFrame((t01) => {
    if (!mainTube) return;
    ctx.lights.shine(mainTube, t01, glassLight).multiplyScalar(0.55);
    glassLight.add(ambient.copy(psxGlobals.uAmbient.value).multiplyScalar(0.6));
  });
}
