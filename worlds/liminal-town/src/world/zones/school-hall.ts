import { Color, Mesh, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flicker } from '../../engine/lights';
import { psxGlobals } from '../../engine/psx-material';
import { glassMaterial } from '../../engine/special-materials';
import { boxBetween as between, ground, panel, quad, type Facing } from '../kit';
import { fadingRoom } from '../room-fog';
import {
  CEILING_Y,
  CLASSROOM,
  CLASSROOM_WINDOWS,
  CORRIDOR,
  DOORWAY,
  END_WINDOW,
  FLOOR_Y,
  FRONT_DOORS,
  HEAD_Y,
  LOBBY,
  SCHOOL_WING,
  SILL_Y,
  canSeeHall,
} from './school-hall-layout';
import { createHallMaterials, type HallMaterials } from './school-hall-materials';
import { buildHallThings } from './school-hall-things';
import { WING } from './school-layout';
import type { ZoneContext } from './zone';

/**
 * Inside the school (step 7.9, DESIGN §12 and §14): the long corridor with its lockers and shut
 * classroom doors, the lobby behind the glass front doors, and one classroom left open with the
 * chairs up on the desks. Most of the ceiling's tubes are out, so light falls in pools with
 * dark between them.
 *
 * The rooms are thin walls standing inside the wing `school.ts` builds. From inside, the wing's
 * own brick is seen from behind and so isn't drawn (three.js draws front faces only), which is
 * why its painted windows are clear from in here, as the 4th-floor apartment's is (D49).
 */

/** The ceiling's fittings along the corridor. Only the ones in `LIT` still work. */
const FITTINGS = [-9.5, -5, -0.5, 4, 8.5, 13, 17.5, 22, 26.5, 30.5] as const;
const MIDDLE_Z = (CORRIDOR.z0 + CORRIDOR.z1) / 2;
/** The tubes still working: the lobby's, one far down the corridor, and one by the open classroom that's failing. */
export const LIT = {
  lobby: [8, 59.3],
  failing: [-5, MIDDLE_Z],
  farEnd: [22, MIDDLE_Z],
} as const;
/** DESIGN §4.2's mercury vapour, the car park's lamps. */
const MERCURY = new Color('#b9f0c8');

export function buildSchoolHall(outside: ZoneContext): void {
  // Everything indoors fades with the school when it's seen from the car park (D76).
  const ctx = fadingRoom(outside, SCHOOL_WING);
  const hm = createHallMaterials(ctx.textures);
  floorsAndCeilings(ctx, hm);
  corridorWalls(ctx, hm);
  lobbyWalls(ctx, hm);
  classroomWalls(ctx, hm);
  const glass = glassMaterial(ctx.textures.glassDrops);
  ctx.weather.addGlass(glass);
  glazing(ctx, glass);
  buildHallThings(ctx, hm);
  ctx.weather.addDryVolume([SCHOOL_WING.x0, -1, SCHOOL_WING.z0], [SCHOOL_WING.x1, WING.top, SCHOOL_WING.z1]);
  lights(ctx, hm, glass.uniforms.uGlassLight.value);
}

/** Pools of light need more corners than plain walls do: their edges fall mid-floor. */
const FLOOR_SEG = 0.85;

function floorsAndCeilings({ add, materials: m }: ZoneContext, hm: HallMaterials): void {
  // Each runs on under the walls, so no crack opens at the skirting; the doorway's joins them.
  const rooms = [
    CORRIDOR,
    { ...LOBBY, z1: SCHOOL_WING.z1 },
    CLASSROOM,
    { x0: DOORWAY.x0, x1: DOORWAY.x1, z0: CORRIDOR.z1, z1: CLASSROOM.z0 },
  ];
  for (const { x0, x1, z0, z1 } of rooms) {
    add(ground(x0, x1, z0, z1, FLOOR_Y, hm.floor, FLOOR_SEG, [0, 0]));
    add(between(x0, x1, CEILING_Y, CEILING_Y + 0.06, z0, z1, m.ceilingTiles, { seg: 1.2 }));
  }
  // Metal strips where two floors meet. The wobble opens hairline cracks along such a join.
  add(between(LOBBY.x0, LOBBY.x1, FLOOR_Y, FLOOR_Y + 0.016, CORRIDOR.z1 - 0.04, CORRIDOR.z1 + 0.04, m.interiorTrim));
  add(between(DOORWAY.x0, DOORWAY.x1, FLOOR_Y, FLOOR_Y + 0.016, CORRIDOR.z1 - 0.04, CLASSROOM.z0 + 0.04, m.interiorTrim));
  // A ceiling tile that came down, and nobody put back.
  add(between(0.4, 1.0, CEILING_Y - 0.015, CEILING_Y, 56.0, 56.6, m.interiorDark));
}

/** Measured from one place, so the painted band runs level through every room. */
const wallFrom = { seg: 1.2, origin: [0, FLOOR_Y] } as const;
const FULL = [FLOOR_Y, CEILING_Y] as const;

/** One wall with holes in it: the pieces beside, under and over each opening. */
function wallWith(
  { add }: ZoneContext,
  material: Material,
  facing: Facing,
  at: number,
  [from, to]: readonly [number, number],
  holes: readonly { along: readonly [number, number]; y: readonly [number, number] }[],
): void {
  let start = from;
  for (const { along, y } of holes) {
    add(panel(facing, at, [start, along[0]], FULL, material, wallFrom));
    if (y[0] > FLOOR_Y) add(panel(facing, at, along, [FLOOR_Y, y[0]], material, wallFrom));
    if (y[1] < CEILING_Y) add(panel(facing, at, along, [y[1], CEILING_Y], material, wallFrom));
    start = along[1];
  }
  add(panel(facing, at, [start, to], FULL, material, wallFrom));
}

function corridorWalls(ctx: ZoneContext, hm: HallMaterials): void {
  const { add, materials: m } = ctx;
  const { x0, x1, z0, z1 } = CORRIDOR;
  wallWith(ctx, hm.wall, 'pz', z0, [x0, x1], []);
  wallWith(ctx, hm.wall, 'nx', x1, [z0, z1], []);
  wallWith(ctx, hm.wall, 'px', x0, [z0, z1], [{ along: END_WINDOW, y: [SILL_Y, HEAD_Y] }]);
  wallWith(ctx, hm.wall, 'nz', z1, [x0, LOBBY.x0], [{ along: [DOORWAY.x0, DOORWAY.x1], y: [FLOOR_Y, DOORWAY.top] }]);
  wallWith(ctx, hm.wall, 'nz', z1, [LOBBY.x1, x1], []);
  // The beam over the lobby's opening.
  add(between(LOBBY.x0, LOBBY.x1, 2.62, CEILING_Y, z1 - 0.1, z1 + 0.15, m.ceilingTiles));

  // The end window, lined back to the brick, with a bar down its middle.
  const [w0, w1] = END_WINDOW;
  const [out, inn] = [WING.x0 + 0.01, x0 + 0.04];
  for (const z of [w0, w1]) add(between(out, inn, SILL_Y, HEAD_Y, z - 0.04, z + 0.04, m.interiorTrim));
  for (const y of [SILL_Y, HEAD_Y]) add(between(out, inn, y - 0.04, y + 0.04, w0 - 0.04, w1 + 0.04, m.interiorTrim));
  add(between(out + 0.02, out + 0.08, SILL_Y, HEAD_Y, MIDDLE_Z - 0.03, MIDDLE_Z + 0.03, m.interiorDark));
}

function lobbyWalls(ctx: ZoneContext, hm: HallMaterials): void {
  const { add, materials: m } = ctx;
  const { x0, x1, z0, z1 } = LOBBY;
  wallWith(ctx, hm.wall, 'px', x0, [z0, z1], []);
  wallWith(ctx, hm.wall, 'nx', x1, [z0, z1], []);
  wallWith(ctx, hm.wall, 'nz', z1, [x0, FRONT_DOORS.x0], []);
  wallWith(ctx, hm.wall, 'nz', z1, [FRONT_DOORS.x1, x1], []);
  // The doorway's two sides, back to the brick.
  add(panel('px', FRONT_DOORS.x0, [z1, SCHOOL_WING.z1], FULL, m.interiorTrim, wallFrom));
  add(panel('nx', FRONT_DOORS.x1, [z1, SCHOOL_WING.z1], FULL, m.interiorTrim, wallFrom));
}

function classroomWalls(ctx: ZoneContext, hm: HallMaterials): void {
  const { add, materials: m } = ctx;
  const { x0, x1, z0, z1 } = CLASSROOM;
  wallWith(ctx, hm.wall, 'px', x0, [z0, z1], []);
  wallWith(ctx, hm.wall, 'nx', x1, [z0, z1], []);
  wallWith(ctx, hm.wall, 'pz', z0, [x0, x1], [{ along: [DOORWAY.x0, DOORWAY.x1], y: [FLOOR_Y, DOORWAY.top] }]);
  wallWith(ctx, hm.wall, 'nz', z1, [x0, x1], CLASSROOM_WINDOWS.map((along) => ({ along, y: [SILL_Y, HEAD_Y] as const })));

  // The door's frame, through the wall's thickness.
  const [d0, d1] = [CORRIDOR.z1 - 0.03, z0 + 0.03];
  for (const x of [DOORWAY.x0 - 0.02, DOORWAY.x1 + 0.02]) add(between(x - 0.05, x + 0.05, FLOOR_Y, DOORWAY.top + 0.05, d0, d1, m.interiorTrim));
  add(between(DOORWAY.x0 + 0.03, DOORWAY.x1 - 0.03, DOORWAY.top - 0.03, DOORWAY.top + 0.05, d0, d1, m.interiorTrim));

  // The windows' linings and bars. The brick outside is a quarter of a metre further out.
  const [inn, out] = [z1 - 0.04, WING.z1 - 0.01];
  for (const [w0, w1] of CLASSROOM_WINDOWS) {
    for (const x of [w0, w1]) add(between(x - 0.04, x + 0.04, SILL_Y, HEAD_Y, inn, out, m.interiorTrim));
    for (const y of [SILL_Y, HEAD_Y]) add(between(w0 - 0.04, w1 + 0.04, y - 0.04, y + 0.04, inn, out, m.interiorTrim));
    const middle = (w0 + w1) / 2;
    add(between(middle - 0.03, middle + 0.03, SILL_Y, HEAD_Y, out - 0.08, out - 0.02, m.interiorDark));
    add(between(w0 + 0.04, w1 - 0.04, HEAD_Y - 0.55, HEAD_Y - 0.49, out - 0.08, out - 0.02, m.interiorDark));
  }
}

/** The front doors' glass with a CLOSED card hung in it, the classroom's windows and the end one. */
function glazing({ add, materials: m }: ZoneContext, glass: Material): void {
  const pane = (facing: Facing, at: number, [a0, a1]: readonly [number, number], [y0, y1]: readonly [number, number]) => {
    const [middle, y] = [(a0 + a1) / 2, (y0 + y1) / 2];
    const mesh = facing === 'nz' ? quad(middle, y, at, a1 - a0, y1 - y0, facing, glass) : quad(at, y, middle, a1 - a0, y1 - y0, facing, glass);
    mesh.updateMatrix();
    return mesh.geometry.applyMatrix4(mesh.matrix);
  };
  const z = SCHOOL_WING.z1 - 0.06;
  // One pane behind all three classroom windows, as the wall between them hides the rest of it.
  const [first, last] = [CLASSROOM_WINDOWS[0]?.[0] ?? 0, CLASSROOM_WINDOWS.at(-1)?.[1] ?? 0];
  // See-through things aren't merged with the rest, so these are joined here: one draw call.
  const panes = new Mesh(
    mergeGeometries([
      pane('nz', z, [FRONT_DOORS.x0, FRONT_DOORS.x1], FULL),
      pane('nz', WING.z1 - 0.12, [first, last], [SILL_Y, HEAD_Y]),
      pane('px', WING.x0 + 0.12, END_WINDOW, [SILL_Y, HEAD_Y]),
    ]),
    glass,
  );
  // After everything solid, since it's see-through.
  panes.renderOrder = 2;
  add(panes);

  // It reads right from the walk, so it's backwards from in here (DESIGN §12).
  const cardX = FRONT_DOORS.x0 + 0.95;
  add(quad(cardX, 1.75, z - 0.05, 0.5, 0.25, 'pz', m.closedSign));
  add(between(cardX - 0.01, cardX + 0.01, 1.87, 2.05, z - 0.06, z - 0.04, m.interiorTrim));
  // Push-bars on the inside.
  const middle = (FRONT_DOORS.x0 + FRONT_DOORS.x1) / 2;
  for (const x of [middle - 0.8, middle + 0.8]) add(between(x - 0.6, x + 0.6, FLOOR_Y + 1.0, FLOOR_Y + 1.06, z - 0.1, z - 0.04, m.chrome));
}

function lights(ctx: ZoneContext, hm: HallMaterials, glassLight: Color): void {
  const { params, add } = ctx;
  const tubeColor = new Color();
  const color = () => tubeColor.set(params.interiorColor);
  const steady = () => params.interior;
  const failing = (t01: number) => params.interior * flicker.tube(t01, params.loop, params.interiorFlicker, 79);

  for (const x of FITTINGS) {
    const tube = x === LIT.failing[0] ? hm.failingTube : x === LIT.farEnd[0] ? hm.steadyTubes : hm.paper;
    add(between(x - 0.65, x + 0.65, CEILING_Y - 0.07, CEILING_Y, MIDDLE_Z - 0.18, MIDDLE_Z + 0.18, tube));
  }
  const [lobbyX, lobbyZ] = LIT.lobby;
  add(between(lobbyX - 0.65, lobbyX + 0.65, CEILING_Y - 0.07, CEILING_Y, lobbyZ - 0.18, lobbyZ + 0.18, hm.steadyTubes));
  // The classroom's are switched off.
  for (const x of [-3.4, -0.4]) add(between(x - 0.65, x + 0.65, CEILING_Y - 0.07, CEILING_Y, 59.4, 59.76, hm.paper));

  const light = ([x, z]: readonly [number, number], range: number, intensity: (t01: number) => number) =>
    ctx.lights.add({ kind: 'tube', interior: true, pos: [x, CEILING_Y - 0.3, z], range, color, intensity, seenFrom: canSeeHall });
  const lobby = light(LIT.lobby, 8.5, () => 2.0 * steady());
  // Far enough to reach through the open door to the classroom's window wall.
  const going = light(LIT.failing, 9.5, (t01) => 1.9 * failing(t01));
  light(LIT.farEnd, 7, () => 2.0 * steady());
  // The classroom has no light of its own but what comes in off the lamp by the flagpole,
  // through its windows. Four in all, as many indoor lights as a view can have (MAX_IN).
  ctx.lights.add({
    kind: 'streetlight',
    interior: true,
    pos: [-2.4, 2.7, WING.z1 + 0.6],
    range: 7.5,
    color: () => MERCURY,
    intensity: () => 2.2 * params.lamp,
    seenFrom: canSeeHall,
  });
  ctx.lights.link(hm.steadyTubes, lobby, { scale: 0.75 });
  ctx.lights.link(hm.failingTube, going, { scale: 0.75 });

  // Raindrops on the glass catch the room's light and the sky's.
  const ambient = new Color();
  ctx.onFrame((t01) => {
    ctx.lights.shine(lobby, t01, glassLight).multiplyScalar(0.4);
    glassLight.add(ambient.copy(psxGlobals.uAmbient.value).multiplyScalar(0.6));
  });
}
