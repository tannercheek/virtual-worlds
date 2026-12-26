import type { Size } from '../engine/renderer';

/** The crops social apps make, as width over height. No 16:9: the picture's own edge is that. */
export const GUIDE_SHAPES = { '9:16': 9 / 16, '4:5': 4 / 5, '1:1': 1, '4:3': 4 / 3 } as const;
export type GuideShape = keyof typeof GUIDE_SHAPES;

/**
 * The size of the part of `picture` a centred crop to `shape` keeps: as tall as the picture,
 * and a whole number of pixels wide, so the thin lines stay sharp.
 */
export function guideSize(shape: GuideShape, picture: Size): Size {
  return { width: Math.round(picture.height * GUIDE_SHAPES[shape]), height: picture.height };
}

const isShape = (value: string): value is GuideShape => Object.hasOwn(GUIDE_SHAPES, value);

/**
 * The Frame guide menu in the transport bar (PLAN step 6.1b). The guide is page markup over
 * the canvas and is never drawn into the picture, so stills, loops and thumbnails can't
 * contain it. It isn't a setting: shots, moods and copied settings leave it alone.
 */
export function mountFrameGuides(bar: HTMLElement, view: HTMLElement, canvas: HTMLCanvasElement): void {
  const label = document.createElement('label');
  label.className = 'guide-menu';
  label.append('Frame guide');
  const menu = document.createElement('select');
  menu.id = 'frameGuide';
  for (const value of ['off', ...Object.keys(GUIDE_SHAPES)]) {
    menu.add(new Option(value === 'off' ? 'Off' : value, value));
  }
  label.append(menu);
  bar.append(label);

  const guide = document.createElement('div');
  guide.className = 'guide';
  guide.hidden = true;
  view.append(guide);

  // Only the size is set here. The stylesheet centres the guide in the same cell as the
  // picture, so there's no position to go stale while the window is changing.
  function resize(): void {
    const shape = menu.value;
    guide.hidden = !isShape(shape);
    if (!isShape(shape)) return;
    const size = guideSize(shape, canvas.getBoundingClientRect());
    guide.style.width = `${size.width}px`;
    guide.style.height = `${size.height}px`;
  }

  // A menu chosen with the mouse keeps focus, and H, Space and WASD are ignored while a menu
  // has it. So it lets go. Keyboard users keep their place.
  let byPointer = false;
  menu.addEventListener('pointerdown', () => (byPointer = true));
  menu.addEventListener('keydown', () => (byPointer = false));
  menu.addEventListener('change', () => {
    resize();
    if (byPointer) menu.blur();
  });

  // The picture changes size with the window, the panels and the render resolution.
  new ResizeObserver(resize).observe(canvas);
}
