import type { Shot } from '../../src/engine/io';

/**
 * Views for judging the sky (step 3.2): from the lake overlook north over the water, and
 * south back down the road; from Elm St towards the water tower; and east towards the radio
 * mast; and downtown, where buildings must hide all of it. They're views only, so a test can draw them in any mood.
 */
const view = (id: string, name: string, p: [number, number, number], yaw: number, pitch: number, fov = 55): Shot => ({
  id,
  name,
  area: 'sky',
  p,
  yaw,
  pitch,
  fov,
});

const NORTH = 0;
const EAST = -Math.PI / 2;
const SOUTH = Math.PI;

export const SKY_VIEWS = {
  /** From the overlook's wall, over the lake to the mountains. */
  north: view('sky-north', 'Overlook, looking north', [40, 1.7, -300], NORTH, 0.04),
  /** The other way: the road home, with treelines all round. */
  south: view('sky-south', 'Overlook, looking south', [40, 1.7, -300], SOUTH, 0.04),
  /** From Elm St, 150 metres short of the water tower, which stands above the pines. */
  tower: view('sky-tower', 'Elm St, the water tower ahead', [-36, 1.7, -30], Math.atan2(24, 150), 0.1, 45),
  /** From the end of Main St, the mast far off on the east horizon. */
  mast: view('sky-mast', 'Main St, the radio mast far east', [200, 1.7, 0], EAST, 0.06, 45),
  /** Downtown, looking west: buildings 15 to 85 m off cover the whole horizon. */
  town: view('sky-town', 'Downtown, buildings across the horizon', [-30, 1.7, 15], 1.5, 0.02, 45),
} as const;
