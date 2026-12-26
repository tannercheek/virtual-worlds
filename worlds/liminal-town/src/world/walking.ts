import { Vector3, type Material, type Mesh, type Object3D, type Texture } from 'three';
import type { Legs } from '../engine/camera';
import type { Vec3 } from '../engine/io';
import { SurfaceIndex, hasSolidPart, type NearSurface } from '../engine/surface-index';
import { buildingAt } from './buildings';
import { DoorSwing, LEAF_CLEARANCE } from './door-swing';
import { doorwayAt, keepInDoorway, roomAt, type Doorway } from './doorways';
import { HEAD, OVER, STEP, canSee, hasTop, reachOf, touch, underfoot, type Footing, type Spot, type Touch } from './footing';
import { EYE_HEIGHT, isInside, landingAt, type Landing } from './landing';
import { FILL_HALF, terrain } from './terrain';

/**
 * Walking about the town (step 7.10): the camera stays at eye height over whatever is
 * underfoot, steps up kerbs and stairs, and slides along walls, fences, windows and parked cars
 * instead of going through them. It works from the town as it's drawn, so anything built later
 * is in the way without being listed. Only the way into the walk-in rooms is
 * (`doorways.ts`), and those doors swing open for whoever is walking. A jump (step 7.10b) gets
 * onto what's too high to step up, such as a bench, but not over a fence.
 *
 * This moves the owner's camera about, like flying does. Nothing here is part of a loop.
 */

/** Half the walker's width: wider than the corner of the camera's near edge at any field of view. */
export const BODY = 0.3;
/** Never this far in one go, so nothing thin is stepped over. */
const STRIDE = 0.1;

/** How far a jump lifts the feet, in metres, and what brings them down again. */
export const JUMP = 0.5;
const GRAVITY = 9.8;
const TAKE_OFF = Math.sqrt(2 * GRAVITY * JUMP);
/** The longest moment in the air worked out in one go, in seconds. */
const MOMENT = 1 / 60;
/** Pressing jump this many seconds before landing still counts. */
const PATIENCE = 0.15;
/** Metres a second at which someone half off an edge slides clear of it: slower than walking, so W still climbs on. */
const SLIDE = 1.5;
/** The furthest, in metres, the head leans round a sill or a gutter in one moment on the way up. */
const LEAN = 0.06;
/** How the knees give on landing: a share of the speed, and how quickly it's over. Only the picture dips. */
const LANDING = { give: 0.6, hardest: 4, recovers: 14, over: 0.6 } as const;

/** How quickly the eye follows a change of height, and the bob comes and goes: shares per second. */
const EYE_FOLLOWS = 10;
const BOB_FOLLOWS = 7;
/** Metres up and down, and steps a second, walking and running. */
const BOB = { walk: 0.018, run: 0.03, walkSteps: 1.8, runSteps: 2.6 } as const;

/** Surfaces are gathered this far round, and again once the walker has come this far. */
const GATHER = 2;
const WANDER = 1;

/** How far round to look for somewhere to stand: indoors, only where the eye can see to. */
const ROUND = 16;
const RING = 0.25;
const FURTHEST = { indoors: 3, outdoors: 10 } as const;
/** From closer than this, standing up is a smooth movement. From further the view cuts there. */
const NEARBY = 1.5;

export interface WalkableTown {
  root: Object3D;
  /** The land. Its height is known everywhere, so its triangles aren't looked at. */
  land: Object3D;
  /** Pieces that come and go with a slider. They're in the way, but too small to climb onto. */
  loose: readonly Object3D[];
  /** See-through wire that's still a fence. Everything else that's full of holes is leaves or paint. */
  fenceWire: Texture;
  water: Material;
}

type Uniforms = Record<string, { value: unknown } | undefined>;

export class Walker implements Legs {
  /** How far to raise the picture for the walk's bob, or a landing. Never part of where the camera is. */
  bob = 0;
  /** The doors this walker has opened. */
  readonly doors = new DoorSwing();

  private readonly root: Object3D;
  private readonly town: SurfaceIndex;
  private readonly loose: readonly SurfaceIndex[];
  private readonly water: Material;
  private at: Spot = { x: 0, z: 0, feet: 0, floor: 0 };
  /** Metres a second upwards while in the air. Unset with both feet on the ground. */
  private speed: number | undefined;
  /** Come to rest in the air, between things too close together to drop past. */
  private isWedged = false;
  /** Seconds for which a jump that was asked for still counts. */
  private asked = 0;
  private landed = { speed: 0, ago: LANDING.over as number };
  /** Where the eye was left. If it's elsewhere now, something else moved the camera. */
  private eye: Vec3 | undefined;
  private bobShare = 0;
  private bobPlace = 0;
  private gathered: { x: number; z: number; floors: NearSurface[]; loose: NearSurface[]; walls: NearSurface[] } | undefined;

  constructor({ root, land, loose, fenceWire, water }: WalkableTown) {
    const isSolid = (material: Material): boolean => {
      const { uniforms } = material as Material & { uniforms?: Uniforms };
      if (!(Number(uniforms?.uAlphaTest?.value) > 0)) return true;
      return uniforms?.uMap?.value === fenceWire;
    };
    const counts = (mesh: Mesh): boolean => hasSolidPart(mesh) || [mesh.material].flat().some(isSolid);
    this.town = new SurfaceIndex(root, new Set([land, ...loose]), counts);
    this.loose = loose.map((layer) => new SurfaceIndex(layer, new Set(), counts));
    this.water = water;
    this.root = root;
  }

  /**
   * Where to stand to walk on from here: the same place at eye height, or a step aside if
   * there's no room. From over a building, or inside its walls, that's outside its door. The
   * way the camera looks is kept, but levelled if it came down from up in the air.
   */
  stand({ p: eye, yaw, pitch }: Landing): Landing {
    const [x, y, z] = eye;
    this.speed = undefined;
    const spot = this.footing(x, y, z);
    const p: Vec3 | undefined = spot && [spot.x, spot.feet + EYE_HEIGHT, spot.z];
    const landing: Landing = p
      ? { p, yaw, pitch: isNear(p, eye) ? pitch : 0 }
      : landingAt(x, z, yaw, { root: this.root, ignore: new Set() });
    const feet = landing.p[1] - EYE_HEIGHT;
    this.at = spot ?? { x: landing.p[0], z: landing.p[2], feet, floor: feet };
    this.eye = landing.p;
    return landing;
  }

  /** Jumps at the next step, or on landing if that's in a moment. */
  jump(): void {
    this.asked = PATIENCE;
  }

  walk(eye: Vec3, x: number, z: number, running: boolean, seconds: number): Vec3 {
    const tries = Math.hypot(x, z);
    if (!this.isMine(eye)) {
      // A shot just opened stays exactly as it was framed until the owner sets off.
      if (tries === 0 && this.asked === 0) {
        this.settleBob(0, running, seconds);
        this.doors.shut();
        return eye;
      }
      this.standUpFrom(eye);
    }
    if (this.asked > 0 && (this.speed === undefined || this.isWedged)) {
      this.speed = TAKE_OFF;
      this.asked = 0;
    }
    this.asked = Math.max(0, this.asked - seconds);

    const from = { ...this.at };
    // How far the eye goes up and down with a jump, exactly. Other changes of height it eases into.
    let carried = 0;
    const strides = Math.max(Math.ceil(tries / STRIDE), this.speed === undefined ? 0 : Math.ceil(seconds / MOMENT));
    for (let i = 0; i < strides; i++) {
      const next = tries > 0 ? this.stride(x / strides, z / strides) : undefined;
      if (next) this.at = next;
      // Stepped off an edge.
      if (this.at.feet > this.at.floor) this.speed ??= 0;
      if (this.speed !== undefined) carried += this.fall(this.speed, seconds / strides);
      else if (!next) break;
    }
    const went = Math.hypot(this.at.x - from.x, this.at.z - from.z);
    // Pushing against a wall isn't walking, and nor is flying through the air.
    this.settleBob(tries > 0 && this.speed === undefined ? Math.min(1, went / tries) : 0, running, seconds);
    this.bob -= this.give(seconds);
    this.doors.step({ ...this.at, feet: this.at.floor }, running, seconds);

    const height = this.at.feet + EYE_HEIGHT;
    const was = (this.eye?.[1] ?? height) + carried;
    const behind = (height - was) * Math.exp(-EYE_FOLLOWS * seconds);
    this.eye = [this.at.x, Math.abs(behind) < 1e-3 ? height : height - behind, this.at.z];
    return this.eye;
  }

  private isMine([x, y, z]: Vec3): boolean {
    return this.eye !== undefined && this.eye[0] === x && this.eye[1] === y && this.eye[2] === z;
  }

  /** Gets up from wherever a shot was framed, such as the diner's booth. */
  private standUpFrom(eye: Vec3): void {
    const { p } = this.stand({ p: eye, yaw: 0, pitch: 0 });
    if (isNear(p, eye)) this.eye = [p[0], eye[1], p[2]];
  }

  private settleBob(moving: number, running: boolean, seconds: number): void {
    this.bobShare = moving - (moving - this.bobShare) * Math.exp(-BOB_FOLLOWS * seconds);
    if (moving === 0 && this.bobShare < 0.02) {
      // Each walk starts from the same foot, level.
      this.bobShare = 0;
      this.bobPlace = 0;
    }
    this.bobPlace = (this.bobPlace + (running ? BOB.runSteps : BOB.walkSteps) * seconds) % 1;
    this.bob = this.bobShare * (running ? BOB.run : BOB.walk) * Math.sin(this.bobPlace * Math.PI * 2);
  }

  /** How far the picture sinks just after landing. */
  private give(seconds: number): number {
    const { speed, ago } = this.landed;
    if (ago >= LANDING.over) return 0;
    this.landed.ago += seconds;
    return LANDING.give * Math.min(speed, LANDING.hardest) * ago * Math.exp(-LANDING.recovers * ago);
  }

  /* ---------------------------------------------------------------- in the air */

  /** Rises or falls for a moment, and lands. Says how far the eye goes with it. */
  private fall(speed: number, seconds: number): number {
    const { at } = this;
    const next = at.feet + speed * seconds - (GRAVITY * seconds * seconds) / 2;
    this.speed = speed - GRAVITY * seconds;
    this.isWedged = false;
    // In a doorway there's only its top to meet: the town's own doors are always shut (`doors.ts`).
    const door = doorwayAt(at.x, at.z, at.floor, BODY);
    if (next > at.feet) {
      const over = door ? next + HEAD > door.leaves.top : !this.leansClear(next);
      if (over) this.speed = 0;
      return over ? 0 : this.lift(next);
    }
    if (next <= at.floor) {
      this.landed = { speed: -this.speed, ago: 0 };
      this.speed = undefined;
      // Onto something, with the feet still drawn up, it's a step up.
      const isUp = at.floor > at.feet;
      const down = this.lift(at.floor);
      return isUp ? 0 : down;
    }
    const edge = door ? undefined : this.touching(at.x, at.z, next, at.floor, true);
    if (!edge) return this.lift(next);
    const slid = this.slideFrom(edge, SLIDE * seconds);
    const then = slid && this.touching(slid.x, slid.z, next, slid.floor, true);
    if (slid && !then) {
      // Down the slope of a windscreen, say.
      this.at = slid;
      return this.lift(next);
    }
    // Half off a table: held up until clear of it. Between two, away from one is only nearer the other.
    this.speed = 0;
    this.isWedged = !then || then.distance <= edge.distance;
    if (slid && !this.isWedged) this.at = slid;
    return 0;
  }

  private lift(feet: number): number {
    const moved = feet - this.at.feet;
    this.at = { ...this.at, feet };
    return moved;
  }

  /** Whether the head can go up to here: round the edge of a sill, but not through a ceiling. */
  private leansClear(feet: number): boolean {
    const overhead = (): Touch | undefined => {
      const { x, z, feet: now, floor } = this.at;
      const { walls } = this.around(x, z);
      // From a little lower, so nothing level is missed between one moment and the next.
      return touch(walls, x, z, Math.max(now, floor) + HEAD - 0.01, Math.max(feet, floor) + HEAD, BODY);
    };
    const edge = overhead();
    if (!edge) return true;
    const slid = this.slideFrom(edge, LEAN);
    if (slid) this.at = slid;
    return slid !== undefined && !overhead();
  }

  /** The place up to `furthest` metres away from something, if there's room there. */
  private slideFrom({ x, z, distance, room }: Touch, furthest: number): Spot | undefined {
    if (distance < 1e-6) return undefined;
    const { at } = this;
    const far = Math.min(room + 1e-5 - distance, furthest) / distance;
    // Getting off something, how much of a top it has doesn't matter any more.
    const spot = this.clear(at.x + (at.x - x) * far, at.z + (at.z - z) * far, at, false);
    return spot && Math.hypot(spot.x - at.x, spot.z - at.z) <= furthest + 0.02 ? spot : undefined;
  }

  /* ---------------------------------------------------------------- along the ground */

  /** The next place, a short step this way, or undefined if there's no way on. */
  private stride(x: number, z: number): Spot | undefined {
    const { at } = this;
    const [toX, toZ] = [at.x + x, at.z + z];
    const door = doorwayAt(toX, toZ, at.floor, BODY);
    if (door) return this.inDoorway(door, toX, toZ);

    const length = Math.hypot(x, z);
    const reached = this.clear(toX, toZ, at);
    // Never pushed further than it was going: that would be a jump round a corner.
    if (reached && Math.hypot(reached.x - at.x, reached.z - at.z) <= length + 0.02) return reached;

    const inside = doorwayAt(at.x, at.z, at.floor, BODY);
    if (inside) {
      const kept = keepInDoorway(inside, toX, toZ);
      const still = doorwayAt(kept.x, kept.z, at.floor, BODY);
      return still && this.inDoorway(still, kept.x, kept.z);
    }
    // Along the water's edge, or a wall that a straight step couldn't slide on.
    for (const [alongX, alongZ] of [[x, 0], [0, z]] as const) {
      if (Math.hypot(alongX, alongZ) < length * 0.05) continue;
      const slid = this.clear(at.x + alongX, at.z + alongZ, at);
      if (slid && Math.hypot(slid.x - at.x, slid.z - at.z) <= length + 0.02) return slid;
    }
    return undefined;
  }

  private inDoorway({ floor, leaves }: Doorway, x: number, z: number): Spot {
    if (this.speed === undefined) return { x, z, feet: floor, floor };
    // Jumping through one, the head is ducked under its top.
    return { x, z, feet: Math.min(this.at.feet, leaves.top - HEAD), floor };
  }

  /**
   * The place itself, pushed clear of what's beside it. Undefined if it can't be, or there's no
   * floor. In the air, and off an edge too high to step down, the feet stay where they were.
   */
  private clear(x: number, z: number, from: Footing, minds = this.speed !== undefined): Spot | undefined {
    for (let push = 0; push < 8; push++) {
      const floor = this.floorAt(x, z, from);
      if (floor === undefined) return undefined;
      const feet = this.speed !== undefined || floor < from.feet - STEP ? from.feet : floor;
      const contact = this.touching(x, z, feet, floor, minds);
      if (!contact) return { x, z, feet, floor };
      if (contact.distance < 1e-6) return undefined;
      const out = (contact.room + 1e-5 - contact.distance) / contact.distance;
      x += (x - contact.x) * out;
      z += (z - contact.z) * out;
    }
    return undefined;
  }

  /** What's in the way of someone here with their feet at this height. `minds` low things with no top to get onto. */
  private touching(x: number, z: number, feet: number, floor: number, minds: boolean): Touch | undefined {
    const [reach, high] = [reachOf({ feet, floor }), Math.max(feet, floor) + HEAD];
    const { walls } = this.around(x, z);
    const solid = touch(walls, x, z, reach, high, BODY) ?? touch(this.doors.inTheWay, x, z, reach, high, LEAF_CLEARANCE);
    if (!minds) return solid;
    // In the air, lower things are got onto. On a fence there's nothing to get onto.
    const low = Math.max(feet + OVER, floor + STEP);
    const edge = low < reach ? touch(walls, x, z, low, reach, BODY) : undefined;
    if (!edge || (solid && solid.distance <= edge.distance)) return solid;
    return hasTop(walls, edge, x, z, low, reach) ? solid : edge;
  }

  /** What's underfoot, if it can be got onto from here: not water, nor anything too high. */
  private floorAt(x: number, z: number, from: Footing): number | undefined {
    if (Math.max(Math.abs(x), Math.abs(z)) > FILL_HALF - 5) return undefined;
    const reach = reachOf(from);
    const { floors, loose } = this.around(x, z);
    // A room is never dropped out of, even one four floors up.
    let floor = roomAt(x, reach, z)?.floor ?? terrain().heightAt(x, z);
    let isWater = false;
    for (const { height, mesh } of underfoot(floors, x, reach, z)) {
      if (height <= floor) continue;
      floor = height;
      isWater = mesh.material === this.water;
    }
    // Someone put down on the lake by the town map can still walk off it.
    if (isWater && Math.abs(floor - from.floor) > 1e-3) return undefined;
    // Clutter is stepped over, or in the way. What's in the way can be jumped onto.
    const solid = floor;
    if (this.speed !== undefined || from.feet > solid + STEP) {
      for (const { height } of underfoot(loose, x, reach, z)) if (height > solid + STEP) floor = Math.max(floor, height);
    }
    return floor;
  }

  private around(x: number, z: number): { floors: NearSurface[]; loose: NearSurface[]; walls: NearSurface[] } {
    if (!this.gathered || Math.hypot(this.gathered.x - x, this.gathered.z - z) > WANDER) {
      const floors = this.town.near(x, z, GATHER);
      const loose = this.loose.flatMap((layer) => layer.near(x, z, GATHER));
      const walls = [...floors, ...loose].filter(({ mesh }) => mesh.material !== this.water);
      this.gathered = { x, z, floors, loose, walls };
    }
    return this.gathered;
  }

  /* ---------------------------------------------------------------- somewhere to stand */

  private footing(x: number, y: number, z: number): Spot | undefined {
    const room = roomAt(x, y, z);
    // Whatever furniture the eye is over, such as the diner's seat or the motel's bed.
    if (room) return this.nearestSpot(x, z, room.floor, FURTHEST.indoors, y);
    const door = doorwayAt(x, z, y - EYE_HEIGHT, BODY);
    if (door) return { x, z, feet: door.floor, floor: door.floor };
    if (buildingAt(x, z)) return undefined;
    // A little up from the ground, so that a porch or a portico is stood on, not in.
    return this.nearestSpot(x, z, terrain().heightAt(x, z) + 0.25, FURTHEST.outdoors);
  }

  private nearestSpot(x: number, z: number, feet: number, furthest: number, eye?: number): Spot | undefined {
    const wide = [this.town, ...this.loose].flatMap((index) => index.near(x, z, furthest + 1));
    for (let away = 0; away <= furthest; away += RING) {
      for (let i = 0; i < (away === 0 ? 1 : ROUND); i++) {
        const angle = (i / ROUND) * Math.PI * 2;
        const [toX, toZ] = [x + Math.sin(angle) * away, z + Math.cos(angle) * away];
        if (eye === undefined ? buildingAt(toX, toZ) : !canSee(wide, x, eye, z, toX, toZ)) continue;
        const spot = this.clear(toX, toZ, { feet, floor: feet });
        if (!spot || Math.hypot(spot.x - toX, spot.z - toZ) > RING) continue;
        // In the middle of a van there's nothing within arm's reach, but its sides are all round.
        if (isInside(new Vector3(spot.x, spot.feet + 0.9, spot.z), wide)) continue;
        return spot;
      }
    }
    return undefined;
  }
}

const isNear = (a: Vec3, b: Vec3): boolean => Math.hypot(a[0] - b[0], a[2] - b[2]) < NEARBY && Math.abs(a[1] - b[1]) < NEARBY;
