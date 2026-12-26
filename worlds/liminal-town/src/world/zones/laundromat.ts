import { Color, type Material } from 'three';
import { flicker } from '../../engine/lights';
import { psxGlobals } from '../../engine/psx-material';
import { glassMaterial } from '../../engine/special-materials';
import { boxBetween as between, cyl, quad, type Facing } from '../kit';
import { glowing } from '../materials';
import { fadingRoom } from '../room-fog';
import { constant } from './downtown';
import { buildLaundryThings } from './laundromat-things';
import type { DowntownMaterials } from './downtown-materials';
import type { ZoneContext } from './zone';

/** The building's outside: the prototype's laundromat box. */
export const LAUNDROMAT = { x0: -18, x1: -6, z0: -19, z1: -7, top: 4.4 } as const;
/** The room inside its 0.25 m walls. */
export const LAUNDROMAT_ROOM = { x0: -17.75, x1: -6.25, z0: -18.75, z1: -7.25 } as const;
const FLOOR_Y = 0.15;
const CEILING_Y = 3.3;
/** The big front window and the glass door beside it, where the prototype painted them. */
const WINDOW = { x0: -17, x1: -8.2, y0: 0.5, y1: 2.8 } as const;
const DOOR = { x0: -7.4, x1: -6.4, y1: 2.3 } as const;
const BACK_DOOR_X = -7.6;

/** Four ceiling fittings in two rows. The front row is steady, the back row's tube is failing. */
const FITTINGS = { xs: [-14.6, -9.4], front: -10.2, back: -15.4 } as const;
/**
 * Each row's light sits nearer one of its two fittings, on opposite sides of the island, so the
 * washers on both its sides are lit. In the middle, both lights left its west side black. One
 * light per fitting would be simpler, but with the diner's the street would need more than MAX_IN.
 */
const LIGHT_X = { front: -11, back: -14.1 } as const;
const TUBE_STRENGTH = 3.2;

/**
 * The laundromat on the north side of Main St, as a room you can stand in (step 4.1, DESIGN
 * §12): washers down the west wall and in an island, stacked dryers along the back, a folding
 * table, chairs along the window, all under fluorescent tubes. Seen from outside it glows like
 * the prototype's painted shopfront did, but with real depth behind the glass.
 */
export function buildLaundromat(town: ZoneContext, dm: DowntownMaterials): void {
  // Seen from the street, the room fades with its building (D76).
  const ctx = fadingRoom(town, LAUNDROMAT);
  shellAndFront(ctx, dm);
  machines(ctx, dm);
  furniture(ctx, dm);
  buildLaundryThings(ctx, dm, { ...LAUNDROMAT_ROOM, floor: FLOOR_Y, ceiling: CEILING_Y });
  const glass = glassMaterial(ctx.textures.glassDrops);
  ctx.weather.addGlass(glass);
  glazing(ctx, dm, glass);
  ctx.weather.addDryVolume([LAUNDROMAT.x0, -1, LAUNDROMAT.z0], [LAUNDROMAT.x1, LAUNDROMAT.top + 0.1, LAUNDROMAT.z1 - 0.05]);
  lights(ctx, glass.uniforms.uGlassLight.value);
}

/** The walls, roof and floor, green stucco outside and painted block inside. */
function shellAndFront({ add, materials: m }: ZoneContext, dm: DowntownMaterials): void {
  const out = m.greenStucco;
  const wall = dm.laundryWall;
  type Faces = readonly [Material, Material, Material, Material, Material, Material];
  // Faces in three.js order: +x, −x, top, bottom, +z, −z.
  const faces = (inside: 'px' | 'nx' | 'pz' | 'nz'): Faces => [
    inside === 'px' ? wall : out,
    inside === 'nx' ? wall : out,
    out,
    out,
    inside === 'pz' ? wall : out,
    inside === 'nz' ? wall : out,
  ];
  const { x0, x1, z0, z1 } = LAUNDROMAT;
  add(between(x0, LAUNDROMAT_ROOM.x0, 0, CEILING_Y, z0, z1, faces('px')));
  add(between(LAUNDROMAT_ROOM.x1, x1, 0, CEILING_Y, z0, z1, faces('nx')));
  add(between(LAUNDROMAT_ROOM.x0, LAUNDROMAT_ROOM.x1, 0, CEILING_Y, z0, LAUNDROMAT_ROOM.z0, faces('pz')));
  // The roof slab: gravel on top, ceiling tiles underneath, stucco round its edges.
  add(between(x0, x1, CEILING_Y, LAUNDROMAT.top, z0, z1, [out, out, m.gravel, m.ceilingTiles, out, out]));
  add(between(LAUNDROMAT_ROOM.x0, LAUNDROMAT_ROOM.x1, 0, FLOOR_Y, LAUNDROMAT_ROOM.z0, LAUNDROMAT_ROOM.z1, [wall, wall, dm.laundryFloor, wall, wall, wall]));

  // The front, around the window and the door.
  const front = (fx0: number, fx1: number, y0: number, y1: number) =>
    add(between(fx0, fx1, y0, y1, LAUNDROMAT_ROOM.z1, z1, faces('nz')));
  front(x0, WINDOW.x0, 0, CEILING_Y);
  front(WINDOW.x1, DOOR.x0, 0, CEILING_Y);
  front(DOOR.x1, x1, 0, CEILING_Y);
  front(WINDOW.x0, WINDOW.x1, 0, WINDOW.y0);
  front(WINDOW.x0, WINDOW.x1, WINDOW.y1, CEILING_Y);
  front(DOOR.x0, DOOR.x1, DOOR.y1, CEILING_Y);

  // The back door onto the alley.
  add(quad(BACK_DOOR_X, 1.2, z0 - 0.02, 1.0, 2.1, 'nz', m.doorway));
  add(quad(BACK_DOOR_X, FLOOR_Y + 1.05, LAUNDROMAT_ROOM.z0 + 0.02, 1.0, 2.1, 'pz', m.interiorDark));
}

/** Front-loading washers and stacked dryers, each a box with its face drawn on. */
function machines({ add, materials: m }: ZoneContext, dm: DowntownMaterials): void {
  const washer = (x: number, z: number, facing: Facing) => {
    const [dx, dz] = facing === 'px' ? [1, 0] : facing === 'nx' ? [-1, 0] : [0, 1];
    const [hx, hz] = dx === 0 ? [0.36, 0.35] : [0.35, 0.36];
    add(between(x - hx, x + hx, FLOOR_Y, FLOOR_Y + 0.9, z - hz, z + hz, dm.enamel));
    add(quad(x + dx * 0.37, FLOOR_Y + 0.45, z + dz * 0.37, 0.7, 0.9, facing, dm.washerFront));
  };
  // Down the west wall, facing the room.
  for (let i = 0; i < 8; i++) washer(LAUNDROMAT_ROOM.x0 + 0.37, -17.9 + i * 0.76, 'px');
  // The island: two rows back to back, under a shelf for baskets.
  for (let i = 0; i < 6; i++) {
    const z = -16.6 + i * 0.76;
    washer(-13.25, z, 'nx');
    washer(-12.53, z, 'px');
  }
  add(between(-13.62, -12.16, FLOOR_Y + 0.9, FLOOR_Y + 0.95, -17.0, -12.4, m.formica));

  // Dryers in stacks of two along the back wall, under a bulkhead.
  const columns = 9;
  const [left, width] = [-16.9, 0.82];
  for (let i = 0; i < columns; i++) {
    const x = left + width * (i + 0.5);
    for (const y of [FLOOR_Y + 0.45, FLOOR_Y + 1.35]) {
      add(quad(x, y, LAUNDROMAT_ROOM.z0 + 0.77, width - 0.04, 0.88, 'pz', dm.dryerFront));
    }
  }
  const right = left + width * columns;
  add(between(left, right, FLOOR_Y, FLOOR_Y + 1.8, LAUNDROMAT_ROOM.z0, LAUNDROMAT_ROOM.z0 + 0.75, dm.enamel));
  add(between(left, right, FLOOR_Y + 1.8, FLOOR_Y + 2.2, LAUNDROMAT_ROOM.z0, LAUNDROMAT_ROOM.z0 + 0.8, m.interiorTrim));
}

/** The folding table, chairs by the window, the change machine and the left-behind basket. */
function furniture({ add, materials: m }: ZoneContext, dm: DowntownMaterials): void {
  // The folding table along the east wall.
  const tableX = LAUNDROMAT_ROOM.x1 - 0.75;
  add(between(tableX, LAUNDROMAT_ROOM.x1, FLOOR_Y, FLOOR_Y + 0.86, -16.6, -11.2, [m.interiorTrim, dm.enamel, m.formica, dm.enamel, dm.enamel, dm.enamel]));
  add(quad(LAUNDROMAT_ROOM.x1 - 0.02, 1.95, -13.9, 1.3, 0.95, 'nx', dm.noticeBoard));
  // A basket of someone's washing, left on the table.
  add(between(tableX + 0.1, tableX + 0.62, FLOOR_Y + 0.86, FLOOR_Y + 1.16, -13.2, -12.6, dm.chairGreen));
  // The change machine by the back door.
  add(between(LAUNDROMAT_ROOM.x1 - 0.5, LAUNDROMAT_ROOM.x1, FLOOR_Y, FLOOR_Y + 1.6, -18.5, -17.75, m.interiorTrim));

  // Moulded chairs on a rail, with their backs to the window.
  const chairs = (from: number, count: number, z: number) => {
    const rail = [from - 0.3, from + (count - 1) * 0.55 + 0.3] as const;
    add(between(rail[0], rail[1], FLOOR_Y + 0.1, FLOOR_Y + 0.16, z - 0.04, z + 0.04, m.interiorTrim));
    for (let i = 0; i < count; i++) {
      const x = from + i * 0.55;
      const shell = i % 2 === 0 ? dm.chairBlue : dm.chairGreen;
      add(between(x - 0.03, x + 0.03, FLOOR_Y, FLOOR_Y + 0.42, z - 0.03, z + 0.03, m.interiorTrim));
      add(between(x - 0.22, x + 0.22, FLOOR_Y + 0.42, FLOOR_Y + 0.47, z - 0.22, z + 0.2, shell));
      add(between(x - 0.22, x + 0.22, FLOOR_Y + 0.47, FLOOR_Y + 0.9, z + 0.18, z + 0.24, shell));
    }
  };
  chairs(-16.0, 4, -8.0);
  chairs(-11.2, 3, -8.0);
  // A bin by the door.
  add(cyl(-8.0, FLOOR_Y, -7.95, 0.2, 0.62, dm.chairBlue, 8));
  add(quad(-13.0, 2.95, LAUNDROMAT_ROOM.z0 + 0.02, 0.4, 0.4, 'pz', m.clockFace));
}

/** The window, its glass door, the frames, and the OPEN card hanging inside. */
function glazing({ add, materials: m }: ZoneContext, dm: DowntownMaterials, glass: Material): void {
  const z = LAUNDROMAT.z1 - 0.12;
  for (const x of [-14.8, -12.6, -10.4]) add(between(x - 0.04, x + 0.04, WINDOW.y0, WINDOW.y1, z - 0.05, z + 0.05, m.interiorTrim));
  add(between(DOOR.x0, DOOR.x1, DOOR.y1 - 0.06, DOOR.y1, z - 0.06, z + 0.06, m.interiorTrim));
  add(between(DOOR.x0 + 0.4, DOOR.x0 + 0.6, 1.0, 1.04, z + 0.06, z + 0.1, m.interiorTrim));
  const pane = (x0: number, x1: number, y0: number, y1: number) => {
    const mesh = quad((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, 'pz', glass);
    // After everything solid, since it's see-through.
    mesh.renderOrder = 2;
    add(mesh);
  };
  pane(WINDOW.x0, WINDOW.x1, WINDOW.y0, WINDOW.y1);
  pane(DOOR.x0, DOOR.x1, FLOOR_Y, DOOR.y1 - 0.06);
  add(quad(-9.1, 2.2, z - 0.08, 0.6, 0.3, 'pz', dm.openSign));
  add(between(-9.11, -9.09, 2.35, WINDOW.y1, z - 0.09, z - 0.07, m.interiorTrim));
}

/** The tubes, their light inside, the glass catching it, and a bulb over the back door. */
function lights(ctx: ZoneContext, glassLight: Color): void {
  const { params } = ctx;
  const tubeColor = new Color();
  const color = () => tubeColor.set(params.interiorColor);
  const steady = () => params.interior;
  const failing = (t01: number) => params.interior * flicker.tube(t01, params.loop, params.interiorFlicker);

  const [front, back] = [
    { x: LIGHT_X.front, z: FITTINGS.front, range: 10, brightness: steady },
    // Further, to reach the change machine in the far corner.
    { x: LIGHT_X.back, z: FITTINGS.back, range: 12, brightness: failing },
  ].map(({ x: lightX, z, range, brightness }) => {
    const tube = glowing.ceilingTube();
    for (const x of FITTINGS.xs) ctx.add(between(x - 0.65, x + 0.65, CEILING_Y - 0.07, CEILING_Y, z - 0.18, z + 0.18, tube));
    const light = ctx.lights.add({
      kind: 'tube',
      interior: true,
      pos: [lightX, CEILING_Y - 0.25, z],
      range,
      color,
      // A laundromat is the brightest room on the street: the prototype's painted front
      // glowed almost white, and the real room has to read as brightly from across the road.
      intensity: (t01) => TUBE_STRENGTH * brightness(t01),
    });
    ctx.lights.link(tube, light, { scale: 1.2 });
    return light;
  });

  const ambient = new Color();
  ctx.onFrame((t01) => {
    if (!front || !back) return;
    ctx.lights.shine(front, t01, glassLight).multiplyScalar(0.55);
    glassLight.add(ambient.copy(psxGlobals.uAmbient.value).multiplyScalar(0.6));
  });

  // A bare bulb over the back door, the alley's only light (mercury-pale, like the warehouse's).
  const bulb = glowing.bareBulb();
  ctx.add(between(BACK_DOOR_X - 0.15, BACK_DOOR_X + 0.15, 2.6, 2.8, LAUNDROMAT.z0 - 0.25, LAUNDROMAT.z0, bulb));
  const bulbOn = () => 0.7 * params.lamp;
  ctx.lights.glow(bulb, (_, out) => out.setRGB(0.85, 1, 0.8).multiplyScalar(bulbOn() * 1.3));
  ctx.lights.add({
    kind: 'bulb',
    pos: [BACK_DOOR_X, 2.45, LAUNDROMAT.z0 - 0.6],
    range: 7,
    color: constant(0.8, 1, 0.75),
    intensity: bulbOn,
  });
}
