import type { Material } from 'three';
import { psxMaterial } from '../engine/psx-material';
import { BLADE_SIZE, boxBetween as between, ground, streetSign, strip } from './kit';
import {
  CROSSWALKS,
  KERB_HEIGHT,
  MAIN_CENTRE_LINE,
  PAINT_Y,
  ROADS,
  ROAD_Y,
  ROUTE_9_NAME,
  SIDEWALKS,
  SIDEWALK_WIDTH,
  STREET_SIGNS,
  TURNING_CIRCLE,
  centreLine,
  type Vec2,
} from './layout';
import { BLADE, labelTexture } from './textures/labels';
import type { ZoneContext } from './zones/zone';

/**
 * Every road in the town (SPEC §9, built from `layout.ts`): asphalt, painted lines, crossings,
 * sidewalks with their kerbs, and street-name signs. Downtown's part is exactly the prototype's.
 */
export function buildRoads(ctx: ZoneContext): void {
  mainAndElm(ctx);
  crossings(ctx);
  sidewalks(ctx);
  mapleCourt(ctx);
  lakeRoad(ctx);
  signs(ctx);
}

/** Splits a run into whole-metre pieces of at most `longest`, so each can be skipped when out of view. */
function pieces(from: number, to: number, longest = 60): [number, number][] {
  const runs: [number, number][] = [];
  for (let start = from; start < to; start += longest) runs.push([start, Math.min(to, start + longest)]);
  return runs;
}

/**
 * Main St and Elm St, in pieces with 1 m squares. Each road keeps the prototype's texture
 * origin, so downtown's asphalt is unchanged and the texture runs on across the joins.
 */
function mainAndElm({ add, materials: m }: ZoneContext): void {
  const half = ROADS.main.width / 2;
  const [west, east] = [ROADS.main.path[0]?.[0] ?? 0, ROADS.main.path[1]?.[0] ?? 0];
  for (const [x0, x1] of pieces(west, east)) {
    add(ground(x0, x1, -half, half, ROAD_Y, m.asphalt, 1, [-160, half]));
  }
  // Elm St stops at Main St's edges, both sides.
  const elmX = ROADS.elm.path[0]?.[0] ?? 0;
  const [north, south] = [ROADS.elm.path[0]?.[1] ?? 0, ROADS.elm.path[1]?.[1] ?? 0];
  const [ex0, ex1] = [elmX - ROADS.elm.width / 2, elmX + ROADS.elm.width / 2];
  for (const [z0, z1] of pieces(north, -half)) add(ground(ex0, ex1, z0, z1, ROAD_Y, m.asphalt, 1, [ex0, -half]));
  for (const [z0, z1] of pieces(half, south)) add(ground(ex0, ex1, z0, z1, ROAD_Y, m.asphalt, 1, [ex0, 160]));

  for (const z of MAIN_CENTRE_LINE.stripes) {
    for (const [from, to] of MAIN_CENTRE_LINE.runs) {
      for (const [x0, x1] of pieces(from, to)) {
        add(ground(x0, x1, z - 0.05, z + 0.05, PAINT_Y, m.yellowPaint, 1, [from, z + 0.05]));
      }
    }
  }
}

/** Zebra stripes across Main St, written exactly as the prototype counted them. */
function crossings({ add, materials: m }: ZoneContext): void {
  for (const { x } of CROSSWALKS) {
    for (let z = -3.4; z <= 3.4; z += 1.1) {
      add(ground(x - 1, x + 1, z - 0.25, z + 0.25, PAINT_Y, m.whitePaint, 1));
    }
  }
}

function sidewalks({ add, materials: m }: ZoneContext): void {
  const kerb = { seg: 1.5, max: 200 };
  for (const { x0, x1, z0, z1 } of SIDEWALKS) add(between(x0, x1, 0, KERB_HEIGHT, z0, z1, m.concrete, kerb));
}

/**
 * Maple Ct: straight south from Main St into a round turning circle, with a sidewalk that
 * follows its kerb all the way round and back.
 */
function mapleCourt({ add, materials: m }: ZoneContext): void {
  const road = ROADS.maple;
  const cx = road.path[0]?.[0] ?? 0;
  const { centre, radius } = TURNING_CIRCLE;
  const half = road.width / 2;
  const mainEdge = ROADS.main.width / 2;
  /** A point on a circle round the turning circle's centre. 0 points back up the road. */
  const rim = (r: number, angle: number): Vec2 => [
    centre[0] + r * Math.sin(angle),
    centre[1] - r * Math.cos(angle),
  ];

  // The road: rows across it every metre, then rows across the circle, closing at its far tip.
  const opening = Math.asin(half / radius);
  const neck = centre[1] - radius * Math.cos(opening);
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  for (let z = mainEdge; z < neck; z++) {
    left.push([cx - half, z]);
    right.push([cx + half, z]);
  }
  const rows = 24;
  for (let k = 0; k <= rows; k++) {
    const angle = opening + ((Math.PI - opening) * k) / rows;
    left.push(rim(radius, -angle));
    right.push(rim(radius, angle));
  }
  add(strip(left, right, ROAD_Y, m.asphalt, { across: 8, origin: [-160, mainEdge] }));

  // The sidewalk: down the west side, round the circle the long way, and up the east side.
  const outer = radius + SIDEWALK_WIDTH;
  const innerStart = opening;
  const outerStart = Math.asin((half + SIDEWALK_WIDTH) / outer);
  const walkStart = mainEdge + SIDEWALK_WIDTH;
  const kerbSide: Vec2[] = [];
  const lawnSide: Vec2[] = [];
  const straight: number[] = [];
  for (let z = walkStart; z < centre[1] - outer * Math.cos(outerStart); z += 1.5) straight.push(z);
  for (const z of straight) {
    kerbSide.push([cx - half, z]);
    lawnSide.push([cx - half - SIDEWALK_WIDTH, z]);
  }
  const around = 56;
  for (let k = 0; k <= around; k++) {
    const share = k / around;
    kerbSide.push(rim(radius, -innerStart - share * (2 * Math.PI - 2 * innerStart)));
    lawnSide.push(rim(outer, -outerStart - share * (2 * Math.PI - 2 * outerStart)));
  }
  for (const z of [...straight].reverse()) {
    kerbSide.push([cx + half, z]);
    lawnSide.push([cx + half + SIDEWALK_WIDTH, z]);
  }
  add(strip(kerbSide, lawnSide, 0, m.concrete, { across: 2, height: KERB_HEIGHT }));
}

/** Lake Rd: winding from the end of Elm St to the overlook, with a dashed centre line. */
function lakeRoad({ add, materials: m }: ZoneContext): void {
  const road = ROADS.lake;
  const line = centreLine(road);
  const half = road.width / 2;
  const across = sideways(line, road.path);
  const left = line.map(([x, z], i) => [x - (across[i]?.[0] ?? 0) * half, z - (across[i]?.[1] ?? 0) * half] as Vec2);
  const right = line.map(([x, z], i) => [x + (across[i]?.[0] ?? 0) * half, z + (across[i]?.[1] ?? 0) * half] as Vec2);
  // Elm St's texture origin, so the asphalt runs on from it without a seam.
  add(strip(left, right, ROAD_Y, m.asphalt, { across: 8, origin: [-40, -4] }));

  // 3 m dashes with 9 m gaps, clear of the junction and the road's end.
  const along = distances(line);
  const total = along[along.length - 1] ?? 0;
  for (let start = 6; start + 3 < total - 4; start += 12) {
    const edges = [start, start + 1.5, start + 3].map((s) => pointAt(line, across, along, s));
    const paint = 0.06;
    add(
      strip(
        edges.map(({ at, side }) => [at[0] - side[0] * paint, at[1] - side[1] * paint] as Vec2),
        edges.map(({ at, side }) => [at[0] + side[0] * paint, at[1] + side[1] * paint] as Vec2),
        PAINT_Y,
        m.yellowPaint,
      ),
    );
  }
}

/**
 * The unit direction across the road at each point, pointing to its right as you drive along
 * it. The ends follow the first and last bends exactly, so the road meets Elm St square on.
 */
function sideways(line: readonly Vec2[], path: readonly Vec2[]): Vec2[] {
  const unit = (dx: number, dz: number): Vec2 => {
    const length = Math.hypot(dx, dz) || 1;
    return [-dz / length, dx / length];
  };
  const along = (a: Vec2 | undefined, b: Vec2 | undefined) => unit((b?.[0] ?? 0) - (a?.[0] ?? 0), (b?.[1] ?? 0) - (a?.[1] ?? 0));
  return line.map((_, i) => {
    if (i === 0) return along(path[0], path[1]);
    if (i === line.length - 1) return along(path[path.length - 2], path[path.length - 1]);
    return along(line[i - 1], line[i + 1]);
  });
}

/** How far along the line each point is. */
function distances(line: readonly Vec2[]): number[] {
  let total = 0;
  return line.map(([x, z], i) => {
    const [px, pz] = line[i - 1] ?? [x, z];
    total += Math.hypot(x - px, z - pz);
    return total;
  });
}

/** The point `s` metres along the line, and the way across the road there. */
function pointAt(
  line: readonly Vec2[],
  across: readonly Vec2[],
  along: readonly number[],
  s: number,
): { at: Vec2; side: Vec2 } {
  let i = 0;
  while (i < along.length - 2 && (along[i + 1] ?? 0) < s) i++;
  const [s0, s1] = [along[i] ?? 0, along[i + 1] ?? 0];
  const t = s1 > s0 ? (s - s0) / (s1 - s0) : 0;
  const mix = (a: Vec2 | undefined, b: Vec2 | undefined): Vec2 => [
    (a?.[0] ?? 0) + ((b?.[0] ?? 0) - (a?.[0] ?? 0)) * t,
    (a?.[1] ?? 0) + ((b?.[1] ?? 0) - (a?.[1] ?? 0)) * t,
  ];
  return { at: mix(line[i], line[i + 1]), side: mix(across[i], across[i + 1]) };
}

function signs({ add, materials: m }: ZoneContext): void {
  const labels = new Map<string, Material>();
  const label = (name: string): Material => {
    let material = labels.get(name);
    if (!material) {
      material = psxMaterial({ map: labelTexture(name, BLADE), tile: BLADE_SIZE });
      labels.set(name, material);
    }
    return material;
  };
  for (const { at, blades } of STREET_SIGNS) {
    const named = blades.map(({ road, along }) => ({
      along,
      label: label(road === 'route9' ? ROUTE_9_NAME : ROADS[road].name),
    }));
    add(streetSign(at[0], at[1], named, m.darkMetal, m.paintedGreen));
  }
}
