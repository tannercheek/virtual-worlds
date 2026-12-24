import { Group } from 'three';
import type { Rng } from '../../engine/clock';
import { box, cyl } from '../kit';
import { crtTv, tableLamp } from './furniture';
import { propGlow, type PropMaterials } from './materials';
import { glowing } from './prop';

/**
 * Room things for the motel and the apartment (DESIGN §12, §14), beyond the furniture the
 * imported models stand in for. Each stands on the floor or a table, centred, its front to the
 * south (+z). Curtains and the picture hang on a wall at their back.
 */

/** A low chest of six drawers, the motel TV's stand. */
export function dresser(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 0, 0, 0.96, 0.05, 0.44, m.roomWood));
  g.add(box(0, 0.05, 0, 1.0, 0.75, 0.48, m.roomWood));
  for (const y of [0.1, 0.34, 0.58]) {
    for (const x of [-0.25, 0.25]) {
      g.add(box(x, y, 0.245, 0.46, 0.2, 0.01, m.roomWood));
      g.add(box(x, y + 0.09, 0.255, 0.06, 0.02, 0.015, m.roomMetal));
    }
  }
  return g;
}

/** The TV, its screen lit by the CRT's glow: a dead channel. */
export function litTv(m: PropMaterials): Group {
  const screen = propGlow.backlit(m.tex.tvGlow, true);
  return glowing(crtTv(m, screen), screen);
}

/** The table lamp, its shade lit by the bulb inside. */
export function litLamp(m: PropMaterials): Group {
  const shade = propGlow.shade();
  return glowing(tableLamp(m, shade), shade);
}

/** A beige CRT monitor on a small foot, its screen a soft blue desktop with nothing on it. */
export function crtMonitor(m: PropMaterials): Group {
  const screen = propGlow.backlit(m.tex.desktop, true);
  const g = new Group();
  g.add(box(0, 0, 0, 0.22, 0.02, 0.22, m.beigePlastic));
  g.add(box(0, 0.02, -0.02, 0.4, 0.36, 0.4, m.beigePlastic));
  g.add(box(0, 0.06, -0.3, 0.3, 0.26, 0.16, m.beigePlastic));
  g.add(box(0, 0.07, 0.186, 0.3, 0.24, 0.01, screen));
  return glowing(g, screen);
}

/** A beige computer standing on its end, with two drive bays and a button. */
export function pcTower(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 0, 0, 0.19, 0.42, 0.44, m.beigePlastic));
  for (const y of [0.3, 0.35]) g.add(box(0, y, 0.221, 0.15, 0.035, 0.01, m.darkPlastic));
  g.add(box(0, 0.12, 0.221, 0.03, 0.03, 0.01, m.darkPlastic));
  return g;
}

export function keyboard(m: PropMaterials): Group {
  const beige = m.beigePlastic;
  const g = new Group();
  g.add(box(0, 0, 0, 0.45, 0.03, 0.16, [beige, beige, m.keyboard, beige, beige, beige]));
  return g;
}

/** A plain mug in one of three glazes, its handle to the east. */
export function mug(m: PropMaterials, rng: Rng): Group {
  const glaze = m.mugs[Math.floor(rng() * m.mugs.length)] ?? m.beigePlastic;
  const g = new Group();
  g.add(cyl(0, 0, 0, 0.04, 0.095, glaze, 8));
  g.add(box(0.052, 0.025, 0, 0.016, 0.05, 0.012, glaze));
  return g;
}

/** A short row of books standing up, each its own height, thickness and colour. */
export function books(m: PropMaterials, rng: Rng): Group {
  const row: { thickness: number; height: number; depth: number }[] = [];
  let width = 0;
  for (;;) {
    const thickness = 0.025 + rng() * 0.02;
    if (width + thickness > 0.3) break;
    row.push({ thickness, height: 0.18 + rng() * 0.07, depth: 0.14 + rng() * 0.04 });
    width += thickness;
  }
  const g = new Group();
  let x = -width / 2;
  for (const { thickness, height, depth } of row) {
    const cover = m.books[Math.floor(rng() * m.books.length)] ?? m.roomWood;
    g.add(box(x + thickness / 2, 0, 0, thickness - 0.003, height, depth, cover));
    x += thickness;
  }
  return g;
}

/** A cast-iron radiator: ten columns joined top and bottom, on two feet. */
export function radiator(m: PropMaterials): Group {
  const paint = m.roomPaint;
  const g = new Group();
  for (const x of [-0.38, 0.38]) g.add(box(x, 0, 0, 0.05, 0.1, 0.1, paint));
  for (let i = 0; i < 10; i++) g.add(box(-0.38 + i * 0.085, 0.08, 0, 0.06, 0.55, 0.14, paint));
  for (const y of [0.12, 0.55]) g.add(box(0, y, 0, 0.84, 0.05, 0.08, paint));
  return g;
}

/**
 * A pair of curtains on a rod, drawn back to leave a gap for the window. Folds are boxes
 * stepped in and out, so they catch light like cloth.
 */
export function curtains(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 1.94, 0.02, 1.7, 0.03, 0.03, m.roomMetal));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = side * (0.3 + i * 0.13);
      g.add(box(x, 0.05, i % 2 === 0 ? 0.01 : -0.02, 0.14, 1.88, 0.03, m.curtain));
    }
  }
  return g;
}

/** A framed generic landscape for a motel wall (DESIGN §14). */
export function pictureFrame(m: PropMaterials): Group {
  const g = new Group();
  g.add(box(0, 0, -0.002, 0.6, 0.45, 0.03, m.roomWood));
  g.add(box(0, 0.04, 0.015, 0.52, 0.37, 0.005, m.landscape));
  return g;
}
