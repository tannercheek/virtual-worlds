import type { CameraView } from '../engine/camera';
import type { Shot } from '../engine/io';
import type { MapArea } from '../engine/map-camera';
import type { Picture } from '../engine/png';
import type { Size } from '../engine/renderer';
import { BUILDINGS } from '../world/buildings';
import { ROADS, ROUTE_9_NAME, ZONES } from '../world/layout';
import { TOWN_AREA, areaShown, keepInside, onMap, spreadMarks, toMap, toTown, viewOf, zoomAt, type MapPoint, type MapView } from './map-view';
import { toast } from './toast';

/**
 * The town map (step 7.4): M opens the whole town from above over the app, with a mark for
 * every shot in the Shots list. Clicking a spot jumps there, clicking a mark opens its shot.
 * It's page markup and a picture of its own, so it never reaches a still or a loop.
 */

export interface TownMapOptions {
  /** Draws the town from straight above. */
  draw: (area: MapArea, size: Size) => Picture;
  /** The shots to mark, as the Shots list has them now. */
  shots: () => readonly Shot[];
  open: (shot: Shot) => void;
  /** Puts the camera at a spot in the town. */
  land: (x: number, z: number) => void;
  /** Where the camera is now. */
  here: () => CameraView;
  /** True during an export, which the map mustn't interrupt. */
  busy: () => boolean;
}

export interface TownMap {
  toggle: () => void;
  readonly isOpen: boolean;
}

/** From one mark's middle to the next: a mark's own width and a pixel of air. */
const MARK_GAP = 19;
/** A press that moves further than this many pixels is a drag, not a click. */
const DRAG_FROM = 4;
/** Zoom per pixel of wheel scroll, and for a mouse that scrolls by lines. */
const ZOOM_PER_PIXEL = 0.002;
const PIXELS_PER_LINE = 16;
/** Each press of + or −. */
const ZOOM_STEP = 1.6;

/** DESIGN §16's bone ink, faint. */
const OUTLINE = 'rgba(216, 211, 200, 0.45)';

/** Road names, beside a clear stretch of each. */
const ROAD_NAMES: readonly { text: string; x: number; z: number; upright?: boolean }[] = [
  { text: ROUTE_9_NAME, x: -300, z: 0 },
  { text: ROADS.main.name, x: 330, z: 0 },
  { text: ROADS.elm.name, x: ROADS.elm.path[0]?.[0] ?? 0, z: -178, upright: true },
  { text: ROADS.maple.name, x: ROADS.maple.path[0]?.[0] ?? 0, z: 45, upright: true },
  { text: ROADS.lake.name, x: 40, z: -276, upright: true },
];

function part<T extends HTMLElement>(from: HTMLElement, selector: string, type: new () => T): T {
  const found = from.querySelector(selector);
  if (!(found instanceof type)) throw new Error(`The town map is missing ${selector}.`);
  return found;
}

export function mountTownMap(options: TownMapOptions): TownMap {
  const dialog = document.createElement('dialog');
  dialog.className = 'town-map';
  dialog.setAttribute('aria-label', 'Town map');
  dialog.tabIndex = -1;
  dialog.innerHTML = `
    <div class="map-bar">
      <h2>Town map</h2>
      <p>Click a spot to go there, or a mark to open its shot · Scroll to zoom · Drag to move · M closes</p>
      <button type="button" data-do="out" aria-label="Zoom out">−</button>
      <button type="button" data-do="in" aria-label="Zoom in">+</button>
      <button type="button" data-do="whole">Whole town</button>
      <button type="button" data-do="close">Close</button>
    </div>
    <div class="map-field">
      <canvas></canvas>
      <div class="map-names" aria-hidden="true"></div>
      <div class="map-marks"></div>
    </div>`;
  document.body.append(dialog);
  const field = part(dialog, '.map-field', HTMLDivElement);
  const canvas = part(dialog, 'canvas', HTMLCanvasElement);
  const names = part(dialog, '.map-names', HTMLDivElement);
  const marks = part(dialog, '.map-marks', HTMLDivElement);

  let view: MapView = { x: 0, z: 0, scale: 1 };
  let shots: readonly Shot[] = [];
  let waiting = 0;

  const size = (): Size => ({ width: field.clientWidth, height: field.clientHeight });

  function show(next: MapView): void {
    view = keepInside(next, size());
    place();
    // Several wheel or drag steps can arrive between two screen refreshes: one picture does.
    waiting ||= requestAnimationFrame(() => {
      waiting = 0;
      if (dialog.open) paint();
    });
  }

  function paint(): void {
    const { width, height } = size();
    if (width === 0 || height === 0) return;
    const picture = options.draw(areaShown(view, { width, height }), { width, height });
    canvas.width = width;
    canvas.height = height;
    // The box itself can be a fraction of a pixel bigger, which would smear the picture.
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('The town map has no canvas to draw on.');
    const image = context.createImageData(width, height);
    // WebGL reads its bottom row first.
    const row = width * 4;
    for (let y = 0; y < height; y++) {
      image.data.set(picture.pixels.subarray((height - 1 - y) * row, (height - y) * row), y * row);
    }
    context.putImageData(image, 0, 0);
    // From above, a flat gravel roof looks much like the lot beside it. An outline tells them apart.
    context.strokeStyle = OUTLINE;
    for (const { rect } of BUILDINGS) {
      const from = toMap(view, { width, height }, rect.x0, rect.z0);
      const to = toMap(view, { width, height }, rect.x1, rect.z1);
      const [x, y] = [Math.round(from.x) + 0.5, Math.round(from.y) + 0.5];
      context.strokeRect(x, y, Math.round(to.x - from.x), Math.round(to.y - from.y));
    }
  }

  // ---------------------------------------------------------------- marks and names

  function at(element: HTMLElement, { x, y }: MapPoint): void {
    element.style.left = `${x}px`;
    element.style.top = `${y}px`;
  }

  function name(text: string, className: string): HTMLElement {
    const element = document.createElement('span');
    element.className = className;
    element.textContent = text;
    names.append(element);
    return element;
  }

  /** Puts every mark and name where `view` has it, without drawing the town again. */
  const placers: (() => void)[] = [];
  const place = (): void => placers.forEach((move) => move());

  function mark(shot: Shot): HTMLButtonElement {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = shot.builtin ? 'mark' : 'mark mine';
    element.dataset.shot = shot.id;
    // Yaw grows turning left; the page's angles grow turning right.
    element.style.setProperty('--turn', `${-shot.yaw}rad`);
    const label = document.createElement('span');
    label.textContent = shot.name;
    element.append(label);
    element.addEventListener('click', () => {
      dialog.close();
      options.open(shot);
    });
    return element;
  }

  function fill(): void {
    names.replaceChildren();
    marks.replaceChildren();
    placers.length = 0;

    for (const { name: text, bounds } of ZONES) {
      // Over the area, or under it where Main St is what's above.
      const below = bounds.z0 >= 0;
      const element = name(text, below ? 'area below' : 'area');
      placers.push(() => at(element, toMap(view, size(), (bounds.x0 + bounds.x1) / 2, below ? bounds.z1 : bounds.z0)));
    }
    for (const { text, x, z, upright } of ROAD_NAMES) {
      const element = name(text, upright ? 'road upright' : 'road');
      placers.push(() => at(element, toMap(view, size(), x, z)));
    }

    // The areas for checking models and props stand far off the map, so their shots do too.
    shots = options.shots().filter(({ p }) => onMap(p[0], p[2]));
    const buttons = shots.map(mark);
    marks.append(...buttons);
    placers.push(() => {
      const points = shots.map(({ p }) => toMap(view, size(), p[0], p[2]));
      const { width } = size();
      spreadMarks(points, MARK_GAP).forEach((point, i) => {
        const button = buttons[i];
        if (!button) return;
        at(button, point);
        button.classList.toggle('name-left', point.x > width * 0.75);
      });
    });

    const { p, yaw } = options.here();
    if (!onMap(p[0], p[2])) return;
    const you = name('You are here', 'here');
    you.style.setProperty('--turn', `${-yaw}rad`);
    placers.push(() => at(you, toMap(view, size(), p[0], p[2])));
  }

  // ---------------------------------------------------------------- mouse and buttons

  const pointIn = (event: MouseEvent): MapPoint => {
    const box = field.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  let press: { from: MapPoint; view: MapView; dragging: boolean } | undefined;
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    press = { from: pointIn(event), view, dragging: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!press) return;
    const to = pointIn(event);
    const [dx, dy] = [to.x - press.from.x, to.y - press.from.y];
    if (!press.dragging && Math.hypot(dx, dy) <= DRAG_FROM) return;
    press.dragging = true;
    field.classList.add('dragging');
    show({ ...press.view, x: press.view.x - dx / view.scale, z: press.view.z - dy / view.scale });
  });
  const letGo = (): boolean => {
    const clicked = press !== undefined && !press.dragging;
    press = undefined;
    field.classList.remove('dragging');
    return clicked;
  };
  canvas.addEventListener('pointercancel', letGo);
  canvas.addEventListener('pointerup', (event) => {
    if (!letGo()) return;
    const { x, z } = toTown(view, size(), pointIn(event));
    if (!onMap(x, z)) return;
    dialog.close();
    options.land(x, z);
  });

  field.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const pixels = event.deltaY * (event.deltaMode === WheelEvent.DOM_DELTA_LINE ? PIXELS_PER_LINE : 1);
      show(zoomAt(view, size(), pointIn(event), Math.exp(-pixels * ZOOM_PER_PIXEL)));
    },
    { passive: false },
  );

  const zoomMiddle = (times: number): void => {
    const { width, height } = size();
    show(zoomAt(view, { width, height }, { x: width / 2, y: height / 2 }, times));
  };
  const actions: Record<string, () => void> = {
    in: () => zoomMiddle(ZOOM_STEP),
    out: () => zoomMiddle(1 / ZOOM_STEP),
    whole: () => show(viewOf(TOWN_AREA, size())),
    close: () => dialog.close(),
  };
  for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-do]')) {
    button.addEventListener('click', () => actions[button.dataset.do ?? '']?.());
  }

  // So the page never holds a second copy of the shots while the map is shut.
  dialog.addEventListener('close', () => {
    // This arrives a moment after the map shuts. By then M may have opened it again.
    if (dialog.open) return;
    press = undefined;
    placers.length = 0;
    names.replaceChildren();
    marks.replaceChildren();
  });

  new ResizeObserver(() => {
    if (dialog.open) show(view);
  }).observe(field);

  return {
    get isOpen() {
      return dialog.open;
    },
    toggle() {
      if (dialog.open) {
        dialog.close();
        return;
      }
      // Another box, such as "Save as mood…", is waiting for an answer.
      if (document.querySelector('dialog[open]')) return;
      if (options.busy()) {
        toast('The map opens once the export has finished.');
        return;
      }
      fill();
      dialog.showModal();
      // Or the first button would start with a focus ring round it. Tab still reaches them all.
      dialog.focus();
      show(viewOf(TOWN_AREA, size()));
    },
  };
}
