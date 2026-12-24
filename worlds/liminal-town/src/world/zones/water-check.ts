import { aimAt } from '../../engine/camera';
import type { Outline } from '../../engine/water';
import { box, ground } from '../kit';
import type { ZoneContext } from './zone';

/**
 * Water check (step 3.3): a test pond with a park lamp and a streetlight on its far shore, so
 * the water's mirrored sky, its lamp streaks and the rain's rings can be judged in any mood.
 * It's on the far-south line with the Model check and the Prop gallery, west of both, where
 * the fog hides it from the town. The park's own pond comes with the park (step 4.5).
 */

export const POND = { x: -190, z: 712, width: 14, length: 9 } as const;
/** The water's height, above the grass it sits in and below its stone edging's top. */
const WATER_Y = 0.04;
const EDGING = { width: 0.32, height: 0.12 } as const;

/** A slightly lopsided oval, so the shore doesn't look drawn with compasses. */
export const POND_OUTLINE: Outline = Array.from({ length: 32 }, (_, i) => {
  const angle = (i / 32) * Math.PI * 2;
  const wobble = 1 + 0.04 * Math.sin(angle * 3 + 0.7) + 0.025 * Math.sin(angle * 5 + 2.1);
  return [POND.x + Math.cos(angle) * (POND.width / 2) * wobble, POND.z + Math.sin(angle) * (POND.length / 2) * wobble] as const;
});

const NORTH_SHORE = POND.z - POND.length / 2;

type Vec3 = [number, number, number];
const round = (value: number, places: number) => Number(value.toFixed(places)) + 0;
const view = (p: Vec3, target: Vec3, fov: number) => {
  const { yaw, pitch } = aimAt(p, target);
  return { p, yaw: round(yaw, 4), pitch: round(pitch, 4), fov };
};

/** The built-in shots under "Water check", with the views presets/shots.json must hold. */
export const WATER_CHECK_SHOTS = [
  {
    id: 'water-check-pond',
    name: 'Pond and lamps',
    // At the near shore, seated height, across the water to both lamps. Any further back and
    // their images would fall on the grass in front of the pond, as they really would.
    ...view([POND.x - 1, 1.3, POND.z + 5.8], [POND.x, 0.9, NORTH_SHORE], 55),
  },
  {
    id: 'water-check-low',
    name: 'Along the pond, low',
    // Low by the east end, looking along the water to the park lamp and its bench.
    ...view([POND.x + 8.5, 0.9, POND.z + 2.5], [POND.x - 3.5, 0.9, NORTH_SHORE], 58),
  },
  {
    id: 'water-check-lake',
    name: 'Lake from the overlook',
    // From the overlook, over its wall (step 4.9), across the water to the mountains.
    ...view([40, 1.7, -328], [40, 0.6, -400], 50),
  },
] as const;

export function buildWaterCheck(ctx: ZoneContext): void {
  const { add, materials: m, props, water } = ctx;
  add(ground(POND.x - 16, POND.x + 16, POND.z - 12, POND.z + 14, 0, m.grass, 1.5));
  add(...water.surface(POND_OUTLINE, { y: WATER_Y, cell: 1 }));

  // Low stone edging round the shore, one block per side of the outline.
  POND_OUTLINE.forEach(([ax, az], i) => {
    const [bx, bz] = POND_OUTLINE[(i + 1) % POND_OUTLINE.length] ?? [ax, az];
    const [mx, mz] = [(ax + bx) / 2, (az + bz) / 2];
    // Pushed out by half its width, so it sits on the shore and not in the water.
    const out = Math.hypot(mx - POND.x, mz - POND.z) || 1;
    const push = EDGING.width / 2;
    const length = Math.hypot(bx - ax, bz - az) + 0.12;
    add(
      box(mx + ((mx - POND.x) / out) * push, 0, mz + ((mz - POND.z) / out) * push, length, EDGING.height, EDGING.width, m.trim, {
        ry: -Math.atan2(bz - az, bx - ax),
      }),
    );
  });

  // DESIGN §14's park hero: a globe lamp beside a bench at the water's edge. Facing south
  // (turn 0), across the pond, as is the streetlight's arm.
  add(props.place('bench', { x: POND.x - 5.6, z: NORTH_SHORE - 1.3 }));
  add(props.place('globe-lamp', { x: POND.x - 3.5, z: NORTH_SHORE - 1.1 }));
  add(props.place('cobra-lamp', { x: POND.x + 4.5, z: NORTH_SHORE - 1.4 }));
  add(props.place('litter-bin', { x: POND.x - 7.4, z: NORTH_SHORE - 1.2 }));
  add(props.place('bush', { x: POND.x + 8.5, z: NORTH_SHORE - 0.4, seed: 3 }));
  add(props.place('rock', { x: POND.x - 8.4, z: POND.z + 2.4, turn: 0.7 }));
}
