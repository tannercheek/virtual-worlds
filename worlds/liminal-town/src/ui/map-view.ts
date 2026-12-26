import type { MapArea } from '../engine/map-camera';
import type { Size } from '../engine/renderer';

/**
 * The town map's sums (step 7.4), with nothing drawn: which part of the town the map shows,
 * and where a place in the town is on it. North is at the top.
 */

/** The point in the middle of the map, in the town's metres, and pixels for each metre. */
export interface MapView {
  x: number;
  z: number;
  scale: number;
}

/** A place on the map, in pixels from its top left corner. */
export interface MapPoint {
  x: number;
  y: number;
}

/** What the map opens on: every area, with a little of the forest and the lake round them. */
export const TOWN_AREA: MapArea = { x0: -245, x1: 270, z0: -345, z1: 150 };
/** As far as it goes: the world square, and north to the lake's far shore (SPEC §9). */
export const MAP_EDGE: MapArea = { x0: -450, x1: 450, z0: -700, z1: 450 };
/** Close enough to pick one side of a street from the other. */
export const CLOSEST = 10;

/** The largest scale at which all of `area` shows. */
function fitScale(area: MapArea, size: Size): number {
  return Math.min(size.width / (area.x1 - area.x0), size.height / (area.z1 - area.z0));
}

export function viewOf(area: MapArea, size: Size): MapView {
  return { x: (area.x0 + area.x1) / 2, z: (area.z0 + area.z1) / 2, scale: fitScale(area, size) };
}

/** Holds the view inside the map's edge, or centred on it where the map is the bigger one. */
export function keepInside(view: MapView, size: Size): MapView {
  const scale = Math.min(CLOSEST, Math.max(fitScale(MAP_EDGE, size), view.scale));
  const hold = (at: number, from: number, to: number, shown: number): number =>
    shown >= to - from ? (from + to) / 2 : Math.max(from + shown / 2, Math.min(to - shown / 2, at));
  return {
    x: hold(view.x, MAP_EDGE.x0, MAP_EDGE.x1, size.width / scale),
    z: hold(view.z, MAP_EDGE.z0, MAP_EDGE.z1, size.height / scale),
    scale,
  };
}

export function areaShown(view: MapView, size: Size): MapArea {
  const [halfWidth, halfDepth] = [size.width / view.scale / 2, size.height / view.scale / 2];
  return { x0: view.x - halfWidth, x1: view.x + halfWidth, z0: view.z - halfDepth, z1: view.z + halfDepth };
}

export function toMap(view: MapView, size: Size, x: number, z: number): MapPoint {
  return { x: size.width / 2 + (x - view.x) * view.scale, y: size.height / 2 + (z - view.z) * view.scale };
}

export function toTown(view: MapView, size: Size, point: MapPoint): { x: number; z: number } {
  return {
    x: view.x + (point.x - size.width / 2) / view.scale,
    z: view.z + (point.y - size.height / 2) / view.scale,
  };
}

/** `times` closer, with the place under `point` staying under it. */
export function zoomAt(view: MapView, size: Size, point: MapPoint, times: number): MapView {
  const { scale } = keepInside({ ...view, scale: view.scale * times }, size);
  const { x, z } = toTown(view, size, point);
  const closer = { x: x - (point.x - size.width / 2) / scale, z: z - (point.y - size.height / 2) / scale, scale };
  return keepInside(closer, size);
}

export const onMap = (x: number, z: number): boolean =>
  x >= MAP_EDGE.x0 && x <= MAP_EDGE.x1 && z >= MAP_EDGE.z0 && z <= MAP_EDGE.z1;

/**
 * Marks that would cover each other are pushed apart until they're `gap` pixels from middle to
 * middle, so every one can be clicked. Two shots can stand a metre apart, and no useful zoom
 * would part them. Marks with room to themselves stay exactly where they are.
 */
export function spreadMarks(points: readonly MapPoint[], gap: number): MapPoint[] {
  const spread = points.map(({ x, y }) => ({ x, y }));
  for (let round = 0; round < 200; round++) {
    let touching = false;
    for (let i = 0; i < spread.length; i++) {
      for (let j = i + 1; j < spread.length; j++) {
        const [a, b] = [spread[i] as MapPoint, spread[j] as MapPoint];
        let [dx, dy] = [b.x - a.x, b.y - a.y];
        let apart = Math.hypot(dx, dy);
        if (apart >= gap - 0.01) continue;
        touching = true;
        // Two in exactly the same place part sideways, each pair at its own slant.
        if (apart < 0.01) [dx, dy, apart] = [Math.cos(i + j), Math.sin(i + j), 1];
        const push = (gap - Math.hypot(b.x - a.x, b.y - a.y)) / 2 / apart;
        a.x -= dx * push;
        a.y -= dy * push;
        b.x += dx * push;
        b.y += dy * push;
      }
    }
    if (!touching) break;
  }
  return spread;
}
