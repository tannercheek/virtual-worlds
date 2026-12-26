import type { CameraView } from '../engine/camera';
import { ANIM_STEPS, FRAME_RATES } from '../engine/clock';
import {
  exportLoop,
  exportStill,
  OUTPUT_HEIGHTS,
  shotAt,
  type FrameSource,
  type Naming,
} from '../engine/export';
import { BUILTIN_SHOTS, getShots, type Snapshot } from '../engine/io';
import type { Params } from '../state/params';
import { toast } from './toast';
import type { Transport } from './transport';

// A problem says what to do about it, which takes longer to read than a file name.
const PROBLEM_SHOWN_FOR_MS = 7000;

export interface ExportButtonsOptions {
  transport: Transport;
  /** The picture's box: the progress line runs along its bottom edge. */
  view: HTMLElement;
  rail: HTMLElement;
  params: Params;
  source: FrameSource;
  /** The place in the loop the preview shows. */
  t01: () => number;
  snapshot: () => Snapshot;
  cameraView: () => CameraView;
}

export interface ExportButtons {
  /** True while a still or a loop is being made. The preview leaves the picture alone then. */
  readonly busy: boolean;
}

function button(id: string, text: string, className = ''): HTMLButtonElement {
  const element = document.createElement('button');
  element.type = 'button';
  element.id = id;
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

/**
 * Save still, Export loop and Cancel, at the end of the transport bar (SPEC §7). While a
 * loop exports, the preview pauses, the panels and camera wait, and a line along the
 * picture's bottom edge shows progress.
 */
export function mountExportButtons(options: ExportButtonsOptions): ExportButtons {
  const { transport, view, rail, params, source } = options;
  const still = button('saveStill', 'Save still', 'primary');
  const loop = button('exportLoop', 'Export loop');
  const cancel = button('cancelExport', 'Cancel');
  cancel.hidden = true;
  transport.bar.append(still, loop, cancel);

  const progress = document.createElement('div');
  progress.className = 'prog';
  view.append(progress);

  let busy = false;
  let stop: AbortController | undefined;

  function setBusy(on: boolean, status?: string): void {
    busy = on;
    still.disabled = on;
    loop.disabled = on;
    // Settings and the camera can't change halfway through a loop.
    rail.inert = on;
    view.inert = on;
    transport.hold(on ? status : undefined);
  }

  function showProgress(done: number, total: number): void {
    progress.style.transform = `scaleX(${done / total})`;
    if (!stop?.signal.aborted) transport.hold(`Frame ${done} / ${total}`);
  }

  async function naming(): Promise<Naming> {
    const shots = [...BUILTIN_SHOTS, ...(await getShots())];
    return { shot: shotAt(options.cameraView(), shots), mood: params.mood };
  }

  const outHeight = (): number =>
    OUTPUT_HEIGHTS.find((height) => height === params.out) ?? OUTPUT_HEIGHTS[1];

  /** Every error ends up in a toast, in words, instead of disappearing into the console. */
  async function run(action: () => Promise<string>): Promise<void> {
    try {
      toast(await action());
    } catch (error) {
      toast(error instanceof Error ? error.message : String(error), PROBLEM_SHOWN_FOR_MS);
    }
  }

  still.addEventListener('click', () => {
    if (busy) return;
    void run(async () => {
      setBusy(true, 'Saving still…');
      try {
        const saved = await exportStill(
          source,
          options.t01(),
          outHeight(),
          options.snapshot(),
          await naming(),
        );
        return `Downloaded ${saved.fileName}`;
      } finally {
        setBusy(false);
      }
    });
  });

  loop.addEventListener('click', () => {
    if (busy) return;
    stop = new AbortController();
    const { signal } = stop;
    void run(async () => {
      const fps = FRAME_RATES.find((rate) => rate === params.fps) ?? FRAME_RATES[0];
      setBusy(true, 'Starting…');
      cancel.hidden = false;
      cancel.disabled = false;
      try {
        const saved = await exportLoop(
          source,
          {
            ...(await naming()),
            seconds: params.loop,
            fps,
            animStep: ANIM_STEPS.find((step) => step === params.animStep) ?? ANIM_STEPS[0],
            outHeight: outHeight(),
            snapshot: options.snapshot(),
          },
          { signal, onFrame: showProgress },
        );
        return saved ? `Downloaded ${saved.fileName}` : 'Export cancelled. Nothing was downloaded.';
      } finally {
        cancel.hidden = true;
        progress.style.transform = 'scaleX(0)';
        setBusy(false);
      }
    });
  });

  cancel.addEventListener('click', () => {
    stop?.abort();
    cancel.disabled = true;
    transport.hold('Cancelling…');
  });

  return {
    get busy() {
      return busy;
    },
  };
}
