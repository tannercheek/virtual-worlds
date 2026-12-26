import type { Mesh } from 'three';
import { mulberry32, type Rng } from '../../engine/clock';
import { box, boxBetween as between, cyl, quad } from '../kit';
import type { StoreMaterials } from './gas-store-materials';
import { CARTONS_ACROSS } from './gas-store-textures';
import type { ZoneContext } from './zone';

/**
 * What stands in the gas station's store (step 7.8, DESIGN §12): shelves, coolers, a coffee
 * stand and the counter, and what somebody was in the middle of: a basket of shopping left by
 * the till, a floor half mopped. Part of the room, not the Clutter layer, like the
 * laundromat's things. Nothing stands within a metre of the doors.
 */

/** Where the room's floor and walls are, from `gas-store.ts`. */
export interface StoreRoom {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  floor: number;
  ceiling: number;
}

/** The coolers along the back wall, west to east. One has a dead tube. */
export const COOLERS = { x0: -163.75, x1: -157.66, front: 37.0, doors: 7, dead: 5 } as const;
/** The rows of shelves: their middles along x, and how far they run towards the coolers. */
export const SHELVES = { xs: [-161.3, -158.7, -156.1], z0: 32.1, z1: 35.4, half: 0.45, height: 1.35 } as const;
const COUNTER = { x0: -152.95, x1: -152.3, z0: 31.7, z1: 35.2, height: 0.95 } as const;
const COFFEE = { depth: 0.6, z0: 31.9, z1: 34.5, height: 0.9 } as const;

export function buildStoreThings(ctx: ZoneContext, sm: StoreMaterials, room: StoreRoom): void {
  const rng = mulberry32(0x7808);
  for (const x of SHELVES.xs) shelves(ctx, sm, room, x, rng);
  coolers(ctx, sm, room);
  counter(ctx, sm, room);
  onTheCounter(ctx, sm, room);
  behindTheCounter(ctx, sm, room, rng);
  coffeeStand(ctx, sm, room);
  byTheBackWall(ctx, sm, room);
  underTheWindow(ctx, sm, room);
}

/** One packet, `design` 0–15, standing on `y`. Every design shares one material. */
function carton(sm: StoreMaterials, design: number, x: number, y: number, z: number, w: number, h: number, d: number): Mesh {
  const mesh = box(x, y, z, w, h, d, sm.cartons);
  const uv = mesh.geometry.getAttribute('uv');
  const [column, row] = [design % CARTONS_ACROSS, Math.floor(design / CARTONS_ACROSS) % CARTONS_ACROSS];
  // Half a texel in from the design's edges, so its neighbours never show.
  const inset = 1 / 16;
  const within = (cell: number, along: number) => (cell + inset + along * (1 - 2 * inset)) / CARTONS_ACROSS;
  // A box this small has four corners a face, in the order top left, top right, bottom left, bottom right.
  for (let i = 0; i < uv.count; i++) uv.setXY(i, within(column, i % 2), within(row, i % 4 < 2 ? 1 : 0));
  return mesh;
}

/** A row of shelves, open on both sides, the goods in runs of the same thing with gaps between. */
function shelves({ add }: ZoneContext, sm: StoreMaterials, room: StoreRoom, x: number, rng: Rng): void {
  const { z0, z1, half, height } = SHELVES;
  const y = room.floor;
  add(between(x - half, x + half, y, y + 0.12, z0, z1, sm.interiorDark));
  add(between(x - 0.03, x + 0.03, y + 0.12, y + height, z0, z1, sm.enamel));
  for (const z of [z0, z1]) add(between(x - half, x + half, y + 0.12, y + height, z - 0.02, z + 0.02, sm.enamel));
  for (const level of [0.12, 0.54, 0.94]) {
    const reach = half - (level > 0.5 ? 0.06 : 0);
    add(between(x - reach, x + reach, y + level, y + level + 0.03, z0, z1, sm.enamel));
    for (const side of [-1, 1]) {
      for (let z = z0 + 0.06; z < z1 - 0.3; ) {
        const design = Math.floor(rng() * CARTONS_ACROSS ** 2);
        const [w, h, d] = [0.1 + rng() * 0.09, 0.15 + rng() * 0.13, 0.2 + rng() * 0.08];
        const run = 2 + Math.floor(rng() * 3);
        for (let i = 0; i < run && z + w < z1 - 0.04; i++) {
          // Some have been bought, and nobody has filled the gap.
          if (rng() > 0.17) add(carton(sm, design, x + side * (reach - 0.02 - d / 2 - rng() * 0.04), y + level + 0.03, z + w / 2, d, h, w - 0.015));
          z += w;
        }
      }
    }
  }
}

/** Seven glass doors along the back wall, lit from inside, all but one. */
function coolers({ add }: ZoneContext, sm: StoreMaterials, room: StoreRoom): void {
  const { x0, x1, front, doors, dead } = COOLERS;
  const y = room.floor;
  const width = (x1 - x0) / doors;
  add(between(x0, x1, y, y + 0.12, front + 0.04, room.z1, sm.interiorDark));
  add(between(x0, x1, y + 0.12, y + 2.12, front + 0.03, room.z1, sm.interiorDark));
  add(between(x0, x1, y + 2.12, y + 2.45, front, room.z1, sm.enamel));
  for (let i = 0; i < doors; i++) {
    const x = x0 + width * (i + 0.5);
    add(quad(x, y + 1.12, front, width - 0.06, 2.0, 'nz', i === dead ? sm.coolerDead : sm.coolerLit));
    add(between(x + width / 2 - 0.13, x + width / 2 - 0.1, y + 0.85, y + 1.35, front - 0.06, front - 0.02, sm.chrome));
  }
  for (let i = 0; i <= doors; i++) {
    const x = Math.min(Math.max(x0 + width * i, x0 + 0.03), x1 - 0.03);
    add(between(x - 0.03, x + 0.03, y + 0.12, y + 2.12, front - 0.03, front + 0.04, sm.enamel));
  }
}

function counter({ add }: ZoneContext, sm: StoreMaterials, room: StoreRoom): void {
  const { x0, x1, z0, z1, height } = COUNTER;
  const y = room.floor;
  add(between(x0 + 0.05, x1, y, y + height - 0.05, z0, z1, sm.counterWood));
  add(between(x0, x1 + 0.03, y + height - 0.05, y + height, z0 - 0.04, z1 + 0.04, sm.formica));
}

/** The till, a small rack, a paper and a cup, and a basket of shopping nobody paid for. */
function onTheCounter(ctx: ZoneContext, sm: StoreMaterials, room: StoreRoom): void {
  const { add } = ctx;
  const y = room.floor + COUNTER.height;
  const x = (COUNTER.x0 + COUNTER.x1) / 2;
  // The till faces whoever should be behind it, its little display the customer.
  add(between(x - 0.18, x + 0.24, y, y + 0.13, 32.75, 33.17, sm.interiorDark));
  add(between(x - 0.18, x + 0.04, y + 0.13, y + 0.3, 32.78, 33.14, sm.interiorTrim));
  add(between(x + 0.04, x + 0.2, y + 0.13, y + 0.17, 32.8, 33.12, sm.paper));
  add(between(x - 0.13, x - 0.08, y + 0.3, y + 0.42, 32.94, 32.98, sm.interiorDark));
  add(between(x - 0.14, x - 0.07, y + 0.42, y + 0.52, 32.85, 33.07, sm.interiorDark));

  basket(ctx, sm, x - 0.04, y, 33.75);
  add(carton(sm, 6, x - 0.12, y + 0.03, 33.66, 0.14, 0.26, 0.12));
  add(carton(sm, 1, x + 0.05, y + 0.03, 33.78, 0.16, 0.21, 0.18));
  add(carton(sm, 8, x - 0.12, y + 0.03, 33.88, 0.1, 0.17, 0.1));
  // One thing already taken out.
  add(carton(sm, 3, x + 0.12, y, 33.34, 0.15, 0.2, 0.1));

  add(cyl(x + 0.16, y, 34.4, 0.04, 0.12, sm.paper, 8));
  add(between(x - 0.16, x + 0.1, y, y + 0.025, 34.6, 34.95, sm.paper));
  // A stepped rack of small packets at the front edge.
  for (let step = 0; step < 3; step++) {
    const [rx, ry] = [x - 0.2 + step * 0.1, y + step * 0.09];
    add(between(rx - 0.05, rx + 0.05, y, ry + 0.02, 31.8, 32.45, sm.enamel));
    for (let i = 0; i < 6; i++) if ((i + step * 2) % 5 !== 3) add(carton(sm, step * 5 + 2, rx, ry + 0.02, 31.87 + i * 0.105, 0.07, 0.08, 0.09));
  }
}

/** A wire-red basket with its handle folded down. */
function basket({ add }: ZoneContext, sm: StoreMaterials, x: number, y: number, z: number): void {
  const [w, d, h, wall] = [0.17, 0.24, 0.2, 0.012];
  add(between(x - w, x + w, y, y + 0.02, z - d, z + d, sm.basket));
  for (const s of [-1, 1]) {
    add(between(x + s * w - wall, x + s * w + wall, y, y + h, z - d, z + d, sm.basket));
    add(between(x - w, x + w, y, y + h, z + s * d - wall, z + s * d + wall, sm.basket));
  }
}

/** Shelves of small packets on the partition, a stool, and the security screen up in the corner. */
function behindTheCounter({ add }: ZoneContext, sm: StoreMaterials, room: StoreRoom, rng: Rng): void {
  const y = room.floor;
  const wall = room.x1;
  const [z0, z1] = [32.0, 35.0];
  for (const level of [0.95, 1.3, 1.65, 2.0]) {
    add(between(wall - 0.2, wall, y + level, y + level + 0.02, z0, z1, sm.enamel));
    if (level === 2.0) continue;
    for (let z = z0 + 0.08; z < z1 - 0.1; z += 0.13) {
      if (rng() < 0.12) continue;
      add(carton(sm, Math.floor((z - z0) / 0.52) * 3 + (level > 1.4 ? 1 : 5), wall - 0.12, y + level + 0.02, z, 0.08, 0.17 + rng() * 0.05, 0.1));
    }
  }
  for (const z of [z0, z1]) add(between(wall - 0.2, wall, y + 0.95, y + 2.02, z - 0.015, z + 0.015, sm.enamel));
  add(between(wall - 0.45, wall, y, y + 0.85, z0, z1, sm.interiorTrim));

  const [stoolX, stoolZ] = [-151.75, 35.6];
  add(cyl(stoolX, y, stoolZ, 0.18, 0.03, sm.interiorDark, 8));
  add(cyl(stoolX, y + 0.03, stoolZ, 0.03, 0.6, sm.chrome, 6));
  add(cyl(stoolX, y + 0.63, stoolZ, 0.18, 0.07, sm.vinyl, 8));

  // It faces down the counter, so whoever sat there could watch the aisles behind them.
  const [sx, sy, sz] = [-151.7, 2.2, 31.0];
  add(between(sx - 0.24, sx + 0.24, sy, sy + 0.42, sz - 0.24, sz + 0.2, sm.interiorDark));
  add(quad(sx, sy + 0.22, sz + 0.22, 0.38, 0.3, 'pz', sm.securityScreen));
  add(between(sx - 0.03, sx + 0.03, sy + 0.42, room.ceiling, sz - 0.05, sz + 0.01, sm.interiorDark));
}

/** Along the west wall: a coffee machine with two jugs, stacks of cups and a microwave. */
function coffeeStand({ add }: ZoneContext, sm: StoreMaterials, room: StoreRoom): void {
  const { x0, floor: y } = room;
  const { depth, z0, z1, height } = COFFEE;
  add(between(x0, x0 + depth - 0.04, y, y + height - 0.05, z0, z1, sm.counterWood));
  add(between(x0, x0 + depth, y + height - 0.05, y + height, z0 - 0.03, z1 + 0.03, sm.formica));
  const top = y + height;
  add(between(x0 + 0.06, x0 + 0.22, top, top + 0.5, 32.2, 32.85, sm.interiorTrim));
  add(between(x0 + 0.06, x0 + 0.46, top + 0.36, top + 0.52, 32.2, 32.85, sm.interiorTrim));
  add(between(x0 + 0.06, x0 + 0.46, top, top + 0.04, 32.2, 32.85, sm.interiorDark));
  for (const z of [32.37, 32.69]) {
    add(cyl(x0 + 0.33, top + 0.04, z, 0.085, 0.17, sm.interiorDark, 8));
    add(cyl(x0 + 0.33, top + 0.21, z, 0.06, 0.03, sm.vinyl, 8));
  }
  for (const [z, tall] of [[33.1, 0.34], [33.23, 0.22], [33.36, 0.4]] as const) add(cyl(x0 + 0.2, top, z, 0.045, tall, sm.paper, 8));
  add(between(x0 + 0.05, x0 + 0.42, top, top + 0.29, 33.7, 34.25, sm.enamel));
  add(quad(x0 + 0.435, top + 0.15, 33.92, 0.36, 0.2, 'px', sm.interiorDark));
  add(quad(x0 + 0.435, top + 0.15, 34.17, 0.08, 0.2, 'px', sm.interiorTrim));
}

/** The staff door, a clock over it, boxes waiting to be unpacked, and the mopping half done. */
function byTheBackWall({ add }: ZoneContext, sm: StoreMaterials, room: StoreRoom): void {
  const { floor: y, z1: wall } = room;
  const doorX = -155.6;
  add(quad(doorX, y + 1.05, wall - 0.02, 0.95, 2.1, 'nz', sm.interiorDark));
  for (const x of [doorX - 0.5, doorX + 0.5]) add(between(x - 0.04, x + 0.04, y, y + 2.14, wall - 0.05, wall, sm.interiorTrim));
  add(between(doorX - 0.54, doorX + 0.54, y + 2.1, y + 2.18, wall - 0.05, wall, sm.interiorTrim));
  add(between(doorX - 0.4, doorX - 0.32, y + 1.0, y + 1.05, wall - 0.08, wall - 0.02, sm.chrome));
  add(quad(doorX, y + 2.45, wall - 0.02, 0.36, 0.36, 'nz', sm.clockFace));

  for (const [x, by, z, w, h, d] of [[-153.9, 0, 37.4, 0.6, 0.42, 0.5], [-153.2, 0, 37.42, 0.55, 0.36, 0.48], [-153.8, 0.42, 37.42, 0.5, 0.34, 0.42]] as const) {
    add(box(x, y + by, z, w, h, d, sm.counterWood));
    add(box(x, y + by + h, z, 0.06, 0.004, d, sm.paper));
  }

  // The bucket on its wheels, the mop standing in it.
  const [bx, bz] = [-159.45, 36.25];
  add(between(bx - 0.19, bx + 0.19, y + 0.06, y + 0.4, bz - 0.15, bz + 0.15, sm.yellow));
  add(between(bx - 0.16, bx + 0.16, y + 0.4, y + 0.405, bz - 0.12, bz + 0.12, sm.interiorDark));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(between(bx + sx * 0.15 - 0.03, bx + sx * 0.15 + 0.03, y, y + 0.06, bz + sz * 0.11 - 0.03, bz + sz * 0.11 + 0.03, sm.interiorDark));
  const mop = box(bx + 0.13, y + 0.3, bz, 0.03, 1.25, 0.03, sm.counterWood);
  mop.rotation.z = -0.16;
  add(mop);
  // The folding sign beside it: plain yellow, two leaves leaning together.
  const [sx, sz] = [-160.4, 35.9];
  for (const side of [-1, 1]) {
    const leaf = box(sx, y, sz + side * 0.11, 0.3, 0.62, 0.02, sm.yellow);
    leaf.rotation.x = -side * 0.3;
    add(leaf);
  }
  add(between(sx - 0.09, sx + 0.09, y + 0.56, y + 0.62, sz - 0.06, sz + 0.06, sm.interiorDark));
}

/** A door mat, crates of bottled water below the sill, and baskets stacked by the way in. */
function underTheWindow(ctx: ZoneContext, sm: StoreMaterials, room: StoreRoom): void {
  const { add } = ctx;
  const { floor: y, z0 } = room;
  add(between(-154.7, -153.1, y, y + 0.015, z0 + 0.1, z0 + 0.95, sm.interiorDark));
  for (const x of [-159.0, -158.4, -157.8]) {
    add(carton(sm, 4, x, y, z0 + 0.24, 0.55, 0.36, 0.38));
  }
  for (let i = 0; i < 4; i++) basket(ctx, sm, -155.75, y + i * 0.07, z0 + 0.3);
}
