/** Runs in the page, served by Vite. Walks and jumps about the real town (steps 7.10 and 7.10b). */
import { Box3, Vector3, type Material, type Mesh } from 'three';
import { cutBox } from '../../../src/engine/cut-box';
import { SurfaceIndex } from '../../../src/engine/surface-index';
import type { Shot, Vec3 } from '../../../src/engine/io';
import { BUILDINGS, buildingAt } from '../../../src/world/buildings';
import { DOORWAYS, doorwayAt, roomAt } from '../../../src/world/doorways';
import { EYE_HEIGHT } from '../../../src/world/landing';
import { Doors } from '../../../src/world/doors';
import type { TownMaterials } from '../../../src/world/materials';
import { ALCOVE } from '../../../src/world/zones/motel-layout';
import { ROADS, ZONES, centreLine, distanceToRect, type RoadId, type Vec2 } from '../../../src/world/layout';
import { terrain } from '../../../src/world/terrain';
import { BODY, Walker } from '../../../src/world/walking';
import { readPixels } from './pixels';

/** In a building's walls, or in one that has no room to walk into. The motel's alcove is open to the walk. */
function inTheWalls([x, y, z]: Vec3): boolean {
  if (!buildingAt(x, z) || distanceToRect(x, z, ALCOVE) === 0) return false;
  return !roomAt(x, y, z) && !doorwayAt(x, z, y - EYE_HEIGHT, BODY);
}

function app() {
  const town = window.__town;
  if (!town) throw new Error('The app has no test hooks.');
  return town;
}

/** A second pair of legs, so the tests never disturb the app's own. */
function walkerHere(): Walker {
  const { walkable } = app();
  return new Walker(walkable);
}

const level = (p: Vec3) => ({ p, yaw: 0, pitch: 0 });

const FRAME = 1 / 60;
const SPEED = 2.6;

export interface Walked {
  /** Where the eye ended up. */
  p: Vec3;
  /** How far short of the last place it stopped. */
  short: number;
  /** The eye's lowest and highest heights on the way. */
  low: number;
  high: number;
  /** The biggest jump of the eye in one frame. */
  jump: number;
  /** How far open the doors were as he went through them, at the least. 1 if he went through none. */
  open: number;
}

/** Walks straight from place to place, as holding W does, giving up when it stops getting nearer. Hopping, he jumps all the way. */
function follow(walker: Walker, from: Vec3, places: readonly Vec2[], running = false, hopping = false): Walked {
  let p = from;
  let [low, high, jump, short, open] = [p[1], p[1], 0, 0, 1];
  for (const [x, z] of places) {
    let nearest = Infinity;
    let since = 0;
    for (;;) {
      const [dx, dz] = [x - p[0], z - p[2]];
      short = Math.hypot(dx, dz);
      if (short < 0.05 || since > 45) break;
      since = short < nearest - 0.005 ? 0 : since + 1;
      nearest = Math.min(nearest, short);
      const step = Math.min(short, (running ? 6 : SPEED) * FRAME) / short;
      if (hopping) walker.jump();
      const next = walker.walk(p, dx * step, dz * step, running, FRAME);
      jump = Math.max(jump, Math.hypot(next[0] - p[0], next[2] - p[2]), Math.abs(next[1] - p[1]));
      p = next;
      low = Math.min(low, p[1]);
      high = Math.max(high, p[1]);
      const door = DOORWAYS.find((one) => doorwayAt(p[0], p[2], one.floor, BODY) === one && Math.abs(p[1] - EYE_HEIGHT - one.floor) < 1);
      if (door) open = Math.min(open, walker.doors.ajar.find((swing) => swing.door === door)?.share ?? 0);
    }
    if (short > 0.3) break;
  }
  return { p, short, low, high, jump, open };
}

/** Stands at a place at eye height over the ground, then walks to each of the others. */
export function walkTo(from: Vec2, places: readonly Vec2[], running = false, hopping = false): Walked {
  const walker = walkerHere();
  const { p } = walker.stand(level([from[0], terrain().heightAt(from[0], from[1]) + EYE_HEIGHT, from[1]]));
  return follow(walker, p, places, running, hopping);
}

/** Walks on from exactly this view, as after opening a shot. */
export function walkFrom(eye: Vec3, places: readonly Vec2[]): Walked {
  return follow(walkerHere(), eye, places);
}

export const standAt = (eye: Vec3) => walkerHere().stand(level(eye));

/** Straight at every wall of every building, every couple of metres along it. */
export function intoEveryWall(): { tries: number; buildings: string[]; through: string[] } {
  const through: string[] = [];
  const reached = new Set<string>();
  let tries = 0;
  for (const { id, rect } of BUILDINGS) {
    const middles = (from: number, to: number): number[] => {
      const count = Math.max(1, Math.round((to - from) / 2));
      return Array.from({ length: count }, (_, i) => from + ((i + 0.5) * (to - from)) / count);
    };
    const starts: { from: Vec2; to: Vec2 }[] = [
      ...middles(rect.x0, rect.x1).flatMap((x) => [
        { from: [x, rect.z0 - 1.5] as Vec2, to: [x, rect.z0 + 2.5] as Vec2 },
        { from: [x, rect.z1 + 1.5] as Vec2, to: [x, rect.z1 - 2.5] as Vec2 },
      ]),
      ...middles(rect.z0, rect.z1).flatMap((z) => [
        { from: [rect.x0 - 1.5, z] as Vec2, to: [rect.x0 + 2.5, z] as Vec2 },
        { from: [rect.x1 + 1.5, z] as Vec2, to: [rect.x1 - 2.5, z] as Vec2 },
      ]),
    ];
    for (const { from, to } of starts) {
      // Another building stands against this wall.
      if (buildingAt(...from)) continue;
      tries++;
      const { p } = walkTo(from, [to]);
      if (distanceToRect(p[0], p[2], rect) < 1.5) reached.add(id);
      if (inTheWalls(p)) through.push(`${id} from ${from.map((n) => n.toFixed(1)).join(', ')} -> ${p.map((n) => n.toFixed(2)).join(', ')}`);
    }
  }
  return { tries, buildings: BUILDINGS.map(({ id }) => id).filter((id) => !reached.has(id)), through };
}

/** Straight at every panel of chain-link in the town, from both sides. */
export function intoEveryFence(): { tries: number; through: string[] } {
  const { root, fenceWire } = app().walkable;
  const isWire = ({ material }: Mesh): boolean =>
    [material].flat().some((one) => (one as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms?.uMap?.value === fenceWire);
  const panels = new SurfaceIndex(root, new Set(), isWire).near(0, 0, 440);
  const through: string[] = [];
  let tries = 0;
  for (const { triangle, middle, y0, y1 } of panels) {
    // Not a shopping cart's side or a hoop's net: a fence stands from the ground to over a metre.
    if (y0 > 0.6 || y1 < 0.9 || triangle.getArea() < 0.5) continue;
    const out = triangle.getNormal(new Vector3()).setY(0).normalize();
    for (const side of [1, -1]) {
      const from: Vec2 = [middle.x + out.x * side, middle.z + out.z * side];
      const start = standAt([from[0], terrain().heightAt(...from) + EYE_HEIGHT, from[1]]).p;
      // Something stands beside it here.
      if (Math.hypot(start[0] - from[0], start[2] - from[1]) > 0.05) continue;
      tries++;
      const { p } = walkTo(from, [[middle.x - out.x * side, middle.z - out.z * side]]);
      if (((p[0] - middle.x) * out.x + (p[2] - middle.z) * out.z) * side < 0.2) through.push(`${middle.x.toFixed(1)}, ${middle.z.toFixed(1)}`);
    }
  }
  return { tries, through };
}

/**
 * Jumps at every board and picket fence, and every chain-link one, from both sides, from several
 * distances, walking and running. Where he got over.
 */
export function jumpAtEveryFence(): { pickets: number; boards: number; wire: number; over: string[] } {
  const { root, fenceWire } = app().walkable;
  const count = { pickets: 0, boards: 0, wire: 0 };
  const over: string[] = [];
  const done = new Set<string>();
  const across = new Vector3();
  for (const { triangle, middle, mesh, y0, y1 } of new SurfaceIndex(root, new Set(), () => true).near(0, 0, 440)) {
    const out = triangle.getNormal(new Vector3());
    if (Math.abs(out.y) > 0.05) continue;
    across.set(-out.z, 0, out.x);
    const along = [triangle.a, triangle.b, triangle.c].map((corner) => corner.dot(across));
    const [wide, tall] = [Math.max(...along) - Math.min(...along), y1 - y0];
    const isWire = [mesh.material].flat().some((one) => (one as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms?.uMap?.value === fenceWire);
    const boardsOf = (width: number, from: number, to: number): boolean => y0 < 0.3 && Math.abs(wide - width) < 0.005 && tall > from && tall < to;
    let kind: keyof typeof count | undefined;
    // Not a shopping cart's side, as in `intoEveryFence`.
    if (isWire && y0 < 0.6 && y1 > 0.9 && triangle.getArea() > 0.5) kind = 'wire';
    else if (boardsOf(0.09, 0.94, 1.01)) kind = 'pickets';
    // Their boards are cut in two for the lighting.
    else if (boardsOf(0.14, 0.87, 0.91)) kind = 'boards';
    // One about every 2 metres.
    const name = `${kind} ${Math.round(middle.x / 2) * 2}, ${Math.round(middle.z / 2) * 2}`;
    if (!kind || done.has(name)) continue;
    done.add(name);
    count[kind]++;
    for (const side of [1, -1]) {
      for (const [back, running] of [[1, false], [1.35, false], [1.7, false], [2, true], [2.6, true]] as const) {
        const from: Vec2 = [middle.x + out.x * side * back, middle.z + out.z * side * back];
        const start = standAt([from[0], terrain().heightAt(...from) + EYE_HEIGHT, from[1]]).p;
        if (Math.hypot(start[0] - from[0], start[2] - from[1]) > 0.05) continue;
        const { p } = walkTo(from, [[middle.x - out.x * side, middle.z - out.z * side]], running, true);
        if (((p[0] - middle.x) * out.x + (p[2] - middle.z) * out.z) * side < 0.2) over.push(`${name} from ${from.map((n) => n.toFixed(1)).join(', ')} -> ${p.map((n) => n.toFixed(2)).join(', ')}`);
      }
    }
  }
  return { ...count, over };
}

/** Jumps towards the middle of something from all round. The highest he stood, over the ground, once he'd come to rest. */
export function jumpOnto([x, z]: Vec2, from = 3): number {
  const ground = terrain().heightAt(x, z);
  return Math.max(
    ...Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2;
      const walker = walkerHere();
      const { p } = walker.stand(level([x + Math.sin(angle) * from, ground + EYE_HEIGHT, z + Math.cos(angle) * from]));
      let end = follow(walker, p, [[x, z]], false, true).p;
      for (let rest = 0; rest < 90; rest++) end = walker.walk(end, 0, 0, false, FRAME);
      return end[1] - EYE_HEIGHT - ground;
    }),
  );
}

/** Straight at the middle of something from all round. How near the walks came to it. */
export function towards([x, z]: Vec2, from = 4): number {
  return Math.min(
    ...Array.from({ length: 12 }, (_, i) => {
      const angle = (i / 12) * Math.PI * 2;
      const { p } = walkTo([x + Math.sin(angle) * from, z + Math.cos(angle) * from], [[x, z]]);
      return Math.hypot(p[0] - x, p[2] - z);
    }),
  );
}

export interface DoorLook {
  id: string;
  way: number;
  /** Shares of the picture that change as it leaves its frame, at all and by a lot. */
  changed: number;
  jolt: number;
  /** And once it's open. */
  opened: number;
  whole: boolean;
}

/** Every door from both sides: shut, just off its latch, and open. */
export function everyDoor(): DoorLook[] {
  const { fly, drawAt, walkable } = app();
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!canvas) throw new Error('There is no picture.');
  const geometries = (): unknown[] => {
    const all: unknown[] = [];
    walkable.root.traverse((object) => all.push(object, (object as Partial<Mesh>).geometry));
    return all;
  };
  return DOORWAYS.flatMap((door) =>
    ([1, -1] as const).map((way) => {
      const across = (door.along[0] + door.along[1]) / 2;
      const on = way > 0 ? door.through[0] - 2.8 : door.through[1] + 2.8;
      const south = way > 0 ? Math.PI : 0;
      const p: Vec3 = door.axis === 'z' ? [across, door.floor + EYE_HEIGHT, on] : [on, door.floor + EYE_HEIGHT, across];
      fly.setView({ p, yaw: door.axis === 'z' ? south : way > 0 ? -Math.PI / 2 : Math.PI / 2, pitch: 0, fov: 55 });
      const picture = (share: number): Uint8Array => {
        drawAt(0.3, share > 0 ? [{ door, share, way }] : []);
        return Uint8Array.from(readPixels(canvas));
      };
      const differ = (a: Uint8Array, b: Uint8Array, by: number): number => {
        let count = 0;
        for (let i = 0; i < a.length; i += 4) if ([0, 1, 2].some((k) => Math.abs((a[i + k] ?? 0) - (b[i + k] ?? 0)) > by)) count++;
        return count / (a.length / 4);
      };
      const shut = picture(0);
      const before = geometries();
      const latch = picture(0.001);
      const open = picture(1);
      const after = geometries();
      return {
        id: door.id,
        way,
        changed: differ(shut, latch, 0),
        jolt: differ(shut, latch, 24),
        opened: differ(shut, open, 24),
        whole: after.length === before.length && after.every((one, i) => one === before[i]) && differ(shut, picture(0), 0) === 0,
      };
    }),
  );
}

/** What's still hanging in the way through an open door, by material: its glass and frame aside, that should be nothing. */
export function leftInDoorways(): string[] {
  const { walkable, params } = app();
  const doors = new Doors({ root: walkable.root, loose: walkable.loose }, {} as TownMaterials);
  return DOORWAYS.flatMap((door) =>
    ([1, -1] as const).flatMap((way) => {
      const left: string[] = [];
      const middle = (door.along[0] + door.along[1]) / 2;
      const corner = (across: number, y: number, on: number) => (door.axis === 'z' ? new Vector3(across, y, on) : new Vector3(on, y, across));
      const passage = new Box3(corner(middle - 0.12, door.floor + 0.3, door.through[0] - 0.5), corner(middle + 0.12, door.floor + 1.9, door.through[1] + 0.5));
      doors.during([{ door, share: 1, way }], () =>
        walkable.root.traverse((object) => {
          if ((object as Partial<Mesh>).isMesh && cutBox(object as Mesh, passage)) left.push(`${door.id} ${way}: ${object.name || object.parent?.name || 'something'} (${params.holiday})`);
        }),
      );
      return left;
    }),
  );
}

/** The diner's door, open and shut, before and after the clutter and the wreath are built again round it. How many values differ. */
export function rebuiltAroundADoor(): { open: number; shut: number } {
  const { drawAt, fly, params } = app();
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  const door = DOORWAYS.find(({ id }) => id === 'diner');
  if (!canvas || !door) throw new Error('There is no picture, or no door.');
  fly.setView({ p: [4, door.floor + EYE_HEIGHT, 4.4], yaw: Math.PI, pitch: 0, fov: 55 });
  const picture = (share: number): Uint8Array => {
    drawAt(0.3, share > 0 ? [{ door, share, way: 1 }] : []);
    return Uint8Array.from(readPixels(canvas));
  };
  const before = { open: picture(1), shut: picture(0) };
  const { clutter, holiday } = params;
  picture(1);
  params.clutter = 0.4;
  picture(1);
  params.holiday = '';
  picture(0.5);
  Object.assign(params, { clutter, holiday });
  // The frame it's rebuilt in still has the old one taken out.
  picture(1);
  const after = { open: picture(1), shut: picture(0) };
  const differ = (a: Uint8Array, b: Uint8Array): number => a.reduce((sum, value, i) => sum + (value === b[i] ? 0 : 1), 0);
  return { open: differ(before.open, after.open), shut: differ(before.shut, after.shut) };
}

export interface FromShot {
  id: string;
  /** How far aside he had to step to stand up. */
  aside: number;
  /** How far he got, trying every way. */
  got: number;
  height: number;
  inTheWalls: boolean;
}

/** Opens every shot, stands up where it was framed, and sets off every way. */
export function fromEveryShot(shots: readonly Shot[]): FromShot[] {
  return shots.map(({ id, p }) => {
    const walker = walkerHere();
    const stood = walker.stand(level(p)).p;
    const ends = Array.from({ length: 8 }, (_, i) => {
      const angle = (i / 8) * Math.PI * 2;
      return walkFrom(p, [[stood[0] + Math.sin(angle) * 1.5, stood[2] + Math.cos(angle) * 1.5]]).p;
    });
    return {
      id,
      aside: Math.hypot(stood[0] - p[0], stood[2] - p[2]),
      got: Math.max(...ends.map((end) => Math.hypot(end[0] - stood[0], end[2] - stood[2]))),
      height: stood[1],
      inTheWalls: [stood, ...ends].some(inTheWalls),
    };
  });
}

export interface RoadWalk extends Walked {
  id: RoadId;
  metres: number;
  /** The furthest the eye was from 1.6 m over the road, away from its ends. */
  off: number;
}

/** The whole length of every road, in its right-hand lane, eye height measured all the way. */
export function alongEveryRoad(): RoadWalk[] {
  return Object.values(ROADS).map((road) => {
    const line = centreLine(road, 3);
    const lane = line.map(([x, z], i): Vec2 => {
      const [ax, az] = line[Math.max(0, i - 1)] ?? [x, z];
      const [bx, bz] = line[Math.min(line.length - 1, i + 1)] ?? [x, z];
      const length = Math.hypot(bx - ax, bz - az) || 1;
      return [x - ((bz - az) / length) * 1.2, z + ((bx - ax) / length) * 1.2];
    });
    const walked = walkTo(lane[0] as Vec2, lane, true);
    const metres = lane.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - (lane[i]?.[0] ?? x), z - (lane[i]?.[1] ?? z)), 0);
    const over = 0.02 + EYE_HEIGHT;
    return { id: road.id, metres, ...walked, off: Math.max(walked.high - over, over - walked.low) };
  });
}

export interface Wander {
  walks: number;
  metres: number;
  /** Ended up in a building without a room, or under the ground. */
  inside: string[];
  /** Places where no direction led anywhere. */
  stuck: string[];
  jumps: string[];
  /** The slowest single step, and the average, in milliseconds. */
  worst: number;
  average: number;
  /** The highest places stood on, in metres over the ground. */
  highest: { over: number; at: string }[];
}

/** Sets off every way from a grid of places over every area, turning at each wall. Hopping, he jumps all the way. */
export function wanderEverywhere(step: number, hopping = false): Wander {
  const walker = walkerHere();
  const result: Wander = { walks: 0, metres: 0, inside: [], stuck: [], jumps: [], worst: 0, average: 0, highest: [] };
  let [frames, time] = [0, 0];
  const place = (p: Vec3): string => p.map((n) => n.toFixed(2)).join(', ');
  for (const { id, bounds } of ZONES) {
    for (let x = bounds.x0 + 2.1; x < bounds.x1; x += step) {
      for (let z = bounds.z0 + 2.1; z < bounds.z1; z += step) {
        const name = `${id} ${x.toFixed(1)}, ${z.toFixed(1)}`;
        let { p } = walker.stand(level([x, terrain().heightAt(x, z) + EYE_HEIGHT, z]));
        const start = p;
        const setOff = (angle: number, count: number): void => {
          for (let i = 0; i < count; i++) {
            if (hopping) walker.jump();
            const before = performance.now();
            const next = walker.walk(p, Math.sin(angle) * 0.05, Math.cos(angle) * 0.05, false, FRAME);
            const took = performance.now() - before;
            result.worst = Math.max(result.worst, took);
            time += took;
            frames++;
            const far = Math.hypot(next[0] - p[0], next[2] - p[2]);
            result.metres += far;
            // Jumping up past a sill, he leans clear of it too.
            if (far > (hopping ? 0.115 : 0.09) || Math.abs(next[1] - p[1]) > 0.12) result.jumps.push(`${name}: ${p.join(', ')} -> ${next.join(', ')}`);
            p = next;
          }
        };
        const comeDown = (): void => {
          for (let i = 0; i < 120; i++) {
            const next = walker.walk(p, 0, 0, false, FRAME);
            if (next.every((value, k) => value === p[k])) return;
            p = next;
          }
          result.stuck.push(`${name}: never comes to rest at ${place(p)}`);
        };
        let furthest = 0;
        for (let way = 0; way < 6; way++) {
          // A turn of a bit over a third, so it covers the ground all round.
          setOff(way * 2.3 + x + z, 90);
          if (hopping) comeDown();
          furthest = Math.max(furthest, Math.hypot(p[0] - start[0], p[2] - start[2]));
          const feet = p[1] - EYE_HEIGHT;
          if (inTheWalls(p)) result.inside.push(`${name} -> ${place(p)}`);
          if (feet < terrain().heightAt(p[0], p[2]) - 0.1) result.inside.push(`${name} -> under the ground at ${p.join(', ')}`);
          result.highest.push({ over: feet - terrain().heightAt(p[0], p[2]), at: place(p) });
        }
        if (hopping) {
          // Wherever that ended, there's a way out of it.
          const end = p;
          furthest = 0;
          for (let way = 0; way < 8 && furthest < 1; way++) {
            setOff((way * 3 * Math.PI) / 4, 45);
            furthest = Math.max(furthest, Math.hypot(p[0] - end[0], p[2] - end[2]));
          }
          if (furthest < 1) result.stuck.push(`${name}: trapped at ${place(end)}`);
        } else if (furthest < 1) result.stuck.push(`${name} at ${place(start)}`);
        result.walks++;
      }
    }
  }
  result.average = time / frames;
  result.highest = result.highest.sort((a, b) => b.over - a.over).slice(0, 40);
  return result;
}
