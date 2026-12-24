import type { DrawStats } from '../engine/renderer';
import { MAX_IN, MAX_OUT } from '../engine/psx-material';

/** What the HUD shows besides the frame rate. */
export interface HudSources {
  stats: DrawStats;
  /** How many lights the shaders are using right now. */
  lights: { outdoor: number; indoor: number };
}

/** How often the numbers are redrawn: often enough to follow, slowly enough to read. */
const REFRESH_MS = 500;

export interface Hud {
  /** Call once per browser frame with its time stamp, after the picture is drawn. */
  frame: (now: number) => void;
  toggle: () => void;
  readonly visible: boolean;
}

/**
 * The F-key readout (SPEC §7): frames per second, draw calls, triangles, and lights in use.
 * It's plain page text over the picture, so it never appears in an exported frame. It takes
 * its time from the browser's frame stamps, so the engine stays free of the clock.
 */
export function mountHud(view: HTMLElement, sources: HudSources): Hud {
  const box = document.createElement('div');
  box.className = 'hud';
  box.id = 'hud';
  box.hidden = true;
  view.append(box);

  let shown = false;
  let since: number | undefined;
  let frames = 0;

  const write = (fps: number): void => {
    const { stats, lights } = sources;
    box.textContent = [
      `${fps.toFixed(0)} fps`,
      `${stats.calls} draw calls`,
      `${stats.triangles.toLocaleString('en-US')} triangles`,
      `${lights.outdoor}/${MAX_OUT} outdoor lights · ${lights.indoor}/${MAX_IN} interior`,
    ].join('\n');
  };

  return {
    get visible() {
      return shown;
    },
    toggle() {
      shown = !shown;
      box.hidden = !shown;
      since = undefined;
      frames = 0;
    },
    frame(now) {
      if (!shown) return;
      since ??= now;
      frames++;
      const elapsed = now - since;
      if (elapsed < REFRESH_MS && box.textContent) return;
      write(elapsed > 0 ? (frames * 1000) / elapsed : 0);
      since = now;
      frames = 0;
    },
  };
}
