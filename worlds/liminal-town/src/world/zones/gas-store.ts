import { Color, type Material } from 'three';
import { flicker } from '../../engine/lights';
import { psxGlobals } from '../../engine/psx-material';
import { glassMaterial } from '../../engine/special-materials';
import { boxBetween as between, quad } from '../kit';
import { followRoomFog } from '../room-fog';
import { createStoreMaterials, type StoreMaterials } from './gas-store-materials';
import { COOLERS, buildStoreThings } from './gas-store-things';
import type { ZoneContext } from './zone';

/**
 * The gas station's store as a room you can stand in (step 7.8, DESIGN §12 and §14): three
 * rows of shelves, a wall of lit coolers, a coffee stand and a counter with nobody behind it,
 * its big window looking out at the canopy. From outside it glows through real glass where
 * step 4.2 had a painted picture.
 */

/** The building's outside, as step 4.2 built it. Its front faces the pumps. */
export const STORE = { x0: -164, x1: -148, z0: 30, z1: 38, top: 3.6 } as const;
const WALL = 0.25;
/** The room inside its walls. A partition at its east end shuts off the stock room. */
export const STORE_ROOM = { x0: STORE.x0 + WALL, x1: -150.9, z0: STORE.z0 + WALL, z1: STORE.z1 - WALL } as const;
const FLOOR_Y = 0.15;
const CEILING_Y = 3.0;

const WINDOW = { x0: -162.8, x1: -155.4, y0: 0.6, y1: 2.8 } as const;
export const DOOR = { x0: -154.8, x1: -153.0, y1: 2.3 } as const;
/** The glass and its bars stand in the middle of the front wall. */
const GLASS_Z = STORE.z0 + 0.12;

/** Ceiling fittings in two rows, and one over the counter. The back row's tube is failing. */
const FITTINGS = {
  front: [[-160.0, 31.8], [-157.4, 31.8], [-153.9, 33.6]],
  back: [[-160.0, 35.9], [-157.4, 35.9]],
} as const;

export function buildGasStore(ctx: ZoneContext): void {
  const sm = createStoreMaterials(ctx.textures, ctx.materials, followRoomFog(ctx, STORE));
  shell(ctx, sm);
  const glass = glassMaterial(ctx.textures.glassDrops);
  ctx.weather.addGlass(glass);
  glazing(ctx, sm, glass);
  buildStoreThings(ctx, sm, { ...STORE_ROOM, floor: FLOOR_Y, ceiling: CEILING_Y });
  ctx.weather.addDryVolume([STORE.x0, -1, STORE.z0 + 0.05], [STORE.x1, STORE.top + 0.3, STORE.z1]);
  lights(ctx, sm, glass.uniforms.uGlassLight.value);
}

/** Pale render outside, cream paint in, a tiled ceiling and the stock room's partition. */
function shell({ add, materials: m }: ZoneContext, sm: StoreMaterials): void {
  const out = m.dinerStucco;
  const { x0, x1, z0, z1, top } = STORE;
  const inner = { x0: x0 + WALL, x1: x1 - WALL, z0: z0 + WALL, z1: z1 - WALL };
  type Faces = readonly [Material, Material, Material, Material, Material, Material];
  // Faces in three.js order: +x, −x, top, bottom, +z, −z.
  const faces = (inside: 'px' | 'nx' | 'pz' | 'nz'): Faces => [
    inside === 'px' ? sm.wall : out,
    inside === 'nx' ? sm.wall : out,
    out,
    out,
    inside === 'pz' ? sm.wall : out,
    inside === 'nz' ? sm.wall : out,
  ];
  add(between(x0, x1, 0, top, inner.z1, z1, faces('nz')));
  add(between(x0, inner.x0, 0, top, z0, inner.z1, faces('px')));
  add(between(inner.x1, x1, 0, top, z0, inner.z1, faces('nx')));

  // The front, round the window and the door.
  const front = (fx0: number, fx1: number, y0: number, y1: number) => add(between(fx0, fx1, y0, y1, z0, inner.z0, faces('pz')));
  front(inner.x0, WINDOW.x0, 0, top);
  front(WINDOW.x0, WINDOW.x1, 0, WINDOW.y0);
  front(WINDOW.x0, WINDOW.x1, WINDOW.y1, top);
  front(WINDOW.x1, DOOR.x0, 0, top);
  front(DOOR.x0, DOOR.x1, DOOR.y1, top);
  front(DOOR.x1, inner.x1, 0, top);

  add(between(inner.x0, inner.x1, 0, FLOOR_Y, z0 + 0.02, inner.z1, [out, out, sm.floor, out, out, m.trim]));
  add(between(inner.x0, inner.x1, CEILING_Y, top, inner.z0, inner.z1, [out, out, m.gravel, sm.ceilingTiles, out, out]));
  add(between(STORE_ROOM.x1, STORE_ROOM.x1 + 0.1, FLOOR_Y, CEILING_Y, inner.z0, inner.z1, sm.wall));
}

/** The window and the pair of glass doors, their bars, and the ICE sign hanging inside. */
function glazing({ add, materials: m }: ZoneContext, sm: StoreMaterials, glass: Material): void {
  const z = GLASS_Z;
  const bar = m.darkMetal;
  for (const x of [-160.9, -159.1, -157.3]) add(between(x - 0.04, x + 0.04, WINDOW.y0, WINDOW.y1, z - 0.05, z + 0.05, bar));
  add(between(WINDOW.x0 - 0.1, WINDOW.x1 + 0.1, WINDOW.y0 - 0.1, WINDOW.y0, STORE.z0 - 0.12, STORE.z0 + 0.02, m.trim));
  const middle = (DOOR.x0 + DOOR.x1) / 2;
  for (const x of [DOOR.x0 + 0.04, middle, DOOR.x1 - 0.04]) add(between(x - 0.05, x + 0.05, FLOOR_Y, DOOR.y1, z - 0.04, z + 0.04, bar));
  add(between(DOOR.x0, DOOR.x1, DOOR.y1 - 0.08, DOOR.y1, z - 0.04, z + 0.04, bar));
  add(between(DOOR.x0, DOOR.x1, FLOOR_Y, FLOOR_Y + 0.14, z - 0.04, z + 0.04, bar));
  // A push-bar on each side of each door.
  for (const side of [-0.08, 0.08]) {
    add(between(DOOR.x0 + 0.12, middle - 0.1, 1.1, 1.15, z + side - 0.015, z + side + 0.015, m.metal));
    add(between(middle + 0.1, DOOR.x1 - 0.12, 1.1, 1.15, z + side - 0.015, z + side + 0.015, m.metal));
  }
  const pane = (x0: number, x1: number, y0: number, y1: number) => {
    const mesh = quad((x0 + x1) / 2, (y0 + y1) / 2, z, x1 - x0, y1 - y0, 'nz', glass);
    // After everything solid, since it's see-through.
    mesh.renderOrder = 2;
    add(mesh);
  };
  pane(WINDOW.x0, WINDOW.x1, WINDOW.y0, WINDOW.y1);
  pane(DOOR.x0, DOOR.x1, FLOOR_Y, DOOR.y1 - 0.08);
  add(quad(-156.3, 2.3, z + 0.08, 0.7, 0.35, 'nz', sm.iceSign));
  for (const x of [-156.55, -156.05]) add(between(x - 0.01, x + 0.01, 2.47, WINDOW.y1, z + 0.07, z + 0.09, sm.interiorTrim));
}

/**
 * Four lights, as many indoor ones as a view can have (MAX_IN): the front tubes, the failing
 * back ones, the tube over the counter, and the coolers' own cold glow.
 */
function lights(ctx: ZoneContext, sm: StoreMaterials, glassLight: Color): void {
  const { params } = ctx;
  const tubeColor = new Color();
  const color = () => tubeColor.set(params.interiorColor);
  const steady = () => params.interior;
  const failing = (t01: number) => params.interior * flicker.tube(t01, params.loop, params.interiorFlicker, 78);

  const { frontTubes, backTubes } = sm;
  const fit = (tube: Material, at: readonly (readonly [number, number])[]) => {
    for (const [x, z] of at) ctx.add(between(x - 0.65, x + 0.65, CEILING_Y - 0.07, CEILING_Y, z - 0.18, z + 0.18, tube));
  };
  const inside = { kind: 'tube', interior: true, color } as const;
  fit(frontTubes, FITTINGS.front);
  fit(backTubes, FITTINGS.back);
  // One light west of the shelves and by the window, the others east of them or behind, so every
  // side of every row is lit by one of them. A light in the middle left the outer sides black.
  const front = ctx.lights.add({ ...inside, pos: [-162.0, CEILING_Y - 0.3, 31.3], range: 12, intensity: () => 2.3 * steady() });
  const back = ctx.lights.add({ ...inside, pos: [-157.4, CEILING_Y - 0.3, 35.5], range: 9, intensity: (t01) => 1.7 * failing(t01) });
  ctx.lights.add({ ...inside, pos: [-152.0, CEILING_Y - 0.3, 33.6], range: 8, intensity: () => 2.2 * steady() });
  ctx.lights.link(frontTubes, front, { scale: 0.75 });
  ctx.lights.link(backTubes, back, { scale: 0.95 });

  const cold = new Color('#d8f0e0');
  const coolers = ctx.lights.add({
    kind: 'sign',
    interior: true,
    pos: [(COOLERS.x0 + COOLERS.x1) / 2, 1.4, COOLERS.front - 0.7],
    range: 4.5,
    color: () => cold,
    intensity: () => 0.9 * params.interior,
  });
  ctx.lights.link(sm.coolerLit, coolers, { scale: 1.1 });
  ctx.lights.glow(sm.securityScreen, (_, out) => out.set('#8fb0ff').lerp(cold, 0.6).multiplyScalar(0.8 * params.interior));

  // Spilling through the window onto the walk (DESIGN §5), as the painted window's did.
  ctx.lights.add({ kind: 'tube', pos: [-159, 2.4, STORE.z0 - 1.4], range: 8, color, intensity: () => 1.25 * params.interior });

  // Raindrops on the glass catch the room's light and the sky's.
  const ambient = new Color();
  ctx.onFrame((t01) => {
    ctx.lights.shine(front, t01, glassLight).multiplyScalar(0.5);
    glassLight.add(ambient.copy(psxGlobals.uAmbient.value).multiplyScalar(0.6));
  });
}
