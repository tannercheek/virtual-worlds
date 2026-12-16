// Must come first: it turns off three.js colour management before any colour is made.
import { TownRenderer } from './engine/renderer';
import { DEFAULT_FRAME_RATE, LOOP_SECONDS, frameAt, frameCount } from './engine/clock';
import { psxGlobals } from './engine/psx-material';
import '@fontsource/archivo/latin-400.css';
import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import './ui/style.css';
import { mountSaveFolderRow } from './ui/save-folder-row';
import { createTestScene } from './world/test-scene';
import { loadTextures } from './world/textures';

declare global {
  interface Window {
    /** Lets the browser tests drive the app. Only exists in `vite dev`. */
    __town?: { renderer: TownRenderer; psxGlobals: typeof psxGlobals };
  }
}

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`The page is missing its "${id}" element.`);
  return found;
}

const renderer = new TownRenderer({
  canvas: element('screen', HTMLCanvasElement),
  view: element('view', HTMLDivElement),
  ...createTestScene(await loadTextures()),
});

// The preview plays the default loop until the loop controls arrive in step 1.9.
const loopSeconds = LOOP_SECONDS.default;
const loopFrames = frameCount(loopSeconds, DEFAULT_FRAME_RATE);

// After a long gap, such as a hidden tab, the preview picks up near where it stopped.
const LONGEST_STEP_SECONDS = 0.1;

let elapsed = 0;
let lastTick: number | undefined;

/** Real time stops here. The renderer is only told the place in the loop. */
function drawPreview(): void {
  const t01 = elapsed / loopSeconds;
  renderer.render(t01, frameAt(t01, loopFrames));
}

function tick(now: number): void {
  requestAnimationFrame(tick);
  // Only the browser's frame times are compared. The first one can be earlier than a clock
  // reading taken at startup, which would make time run backwards.
  const step = (now - (lastTick ?? now)) / 1000;
  lastTick = now;
  elapsed = (elapsed + Math.min(step, LONGEST_STEP_SECONDS)) % loopSeconds;
  drawPreview();
}

// Draws once straight away, so the picture never starts blank.
drawPreview();
requestAnimationFrame(tick);

// After the first frame, so reconnecting the save folder never delays the picture.
mountSaveFolderRow(element('rail', HTMLElement));

if (import.meta.env.DEV) window.__town = { renderer, psxGlobals };
