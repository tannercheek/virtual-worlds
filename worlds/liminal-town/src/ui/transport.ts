import type { Params } from '../state/params';

/**
 * The bar under the picture (SPEC §7): play or pause, a scrubber over the loop, and the
 * time. It holds the preview's place in the loop. Real time only ever reaches it through
 * `advance`, from main.ts.
 */
export class Transport {
  private elapsed = 0;
  private playing = true;
  private status: string | undefined;
  /** The bar itself, so the export buttons can join it. */
  readonly bar: HTMLElement;
  private readonly play: HTMLButtonElement;
  private readonly scrub: HTMLInputElement;
  private readonly time: HTMLElement;

  constructor(
    stage: HTMLElement,
    private readonly params: Params,
  ) {
    const bar = document.createElement('div');
    this.bar = bar;
    bar.className = 'bar';
    bar.innerHTML = `
      <button type="button" id="play" aria-label="Play or pause">Pause</button>
      <input type="range" id="scrub" min="0" max="1000" value="0" aria-label="Place in the loop">
      <span class="time" id="time"></span>`;
    stage.append(bar);
    const find = <T extends HTMLElement>(selector: string, type: new () => T): T => {
      const found = bar.querySelector(selector);
      if (!(found instanceof type)) throw new Error(`The transport bar is missing ${selector}.`);
      return found;
    };
    this.play = find('#play', HTMLButtonElement);
    this.scrub = find('#scrub', HTMLInputElement);
    this.time = find('#time', HTMLElement);

    this.play.addEventListener('click', () => this.toggle());
    // Scrubbing pauses, so the frame stays where it was put.
    this.scrub.addEventListener('input', () => {
      this.elapsed = (Number(this.scrub.value) / 1000) * this.params.loop;
      this.setPlaying(false);
      this.show();
    });
    this.show();
  }

  get isPlaying(): boolean {
    return this.playing;
  }

  /** The place in the loop, from 0 up to 1. */
  get t01(): number {
    return this.elapsed / this.params.loop;
  }

  toggle(): void {
    if (this.status === undefined) this.setPlaying(!this.playing);
  }

  /**
   * While exporting, the bar shows `status` in place of the time, and play and the scrubber
   * wait. `undefined` gives them back, with the preview where it was.
   */
  hold(status: string | undefined): void {
    this.status = status;
    this.play.disabled = status !== undefined;
    this.scrub.disabled = status !== undefined;
    this.show();
  }

  /** Moves on by `seconds` of real time, if playing. */
  advance(seconds: number): void {
    if (!this.playing || this.status !== undefined) return;
    this.elapsed = (this.elapsed + seconds) % this.params.loop;
    this.show();
  }

  /** After the loop length changes: stays at the same second, if the loop is still that long. */
  loopChanged(): void {
    this.elapsed %= this.params.loop;
    this.show();
  }

  private setPlaying(playing: boolean): void {
    this.playing = playing;
    this.play.textContent = playing ? 'Pause' : 'Play';
  }

  private show(): void {
    const { loop } = this.params;
    this.time.textContent =
      this.status ?? `${this.elapsed.toFixed(2)} / ${loop.toFixed(2)} s`;
    // Left alone while the owner drags it, so it doesn't fight the mouse.
    if (document.activeElement !== this.scrub || this.playing) {
      this.scrub.value = String(Math.round((this.elapsed / loop) * 1000));
    }
  }
}
