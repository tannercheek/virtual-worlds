import type { Shot } from '../../src/engine/io';
import { aimAt } from '../../src/engine/camera';

/** Yaw for each way the camera can face: 0 looks north, and it grows turning left. */
const NORTH = 0;
const WEST = Math.PI / 2;
const SOUTH = Math.PI;
const EAST = -Math.PI / 2;

const view = (id: string, name: string, p: Shot['p'], yaw: number, pitch = 0, fov = 50): Shot => ({
  id,
  name,
  area: 'downtown',
  p,
  yaw,
  pitch,
  fov,
});

/** From downtown out along each road, and one high over the forest (step 2.2). */
export const ROAD_VIEWS: Shot[] = [
  view('route-9-west', 'Route 9, leaving town', [-84, 1.7, 2], WEST),
  view('route-9-gas', 'Route 9 at the gas station plot', [-118, 1.7, -2], WEST + 0.22),
  view('route-9-forest', 'Route 9 in the forest', [-300, 1.7, -5], NORTH + 0.35),
  view('main-east', 'Main St into the suburbs', [88, 1.7, 2], EAST),
  view('maple-court', 'Maple Ct from Main St', [170, 1.7, -8], SOUTH, -0.04),
  view('elm-north', 'Elm St north, apartments and park', [-34, 1.7, -45], NORTH),
  view('elm-south', 'Elm St south, past the school', [-34, 1.7, 30], SOUTH),
  view('lake-road', 'Lake Rd through the pines', [-34, 1.7, -192], NORTH - 0.3),
  view('overlook', 'The end of Lake Rd, at the overlook', [38, 1.7, -288], NORTH),
  view('treetops', 'Over the treetops, by the motel plot', [-100, 22, 25], 0, 0, 55),
  view('high-forest', 'High over the forest', [-260, 70, 240], 0, 0, 55),
];

// The two views from above look down across the forest towards the town.
const aim = (id: string, target: Shot['p']) => {
  const found = ROAD_VIEWS.find((candidate) => candidate.id === id);
  if (found) Object.assign(found, aimAt(found.p, target));
};
aim('treetops', [-150, 0, -20]);
aim('high-forest', [0, 0, 0]);
