// What the code puts on window, and browser APIs that TypeScript's DOM types leave out.
// The public hooks (__city, __cityStats, __cityDbg) are set in hooks.js and keep their shape (PLAN ground rule 3).
interface Window {
  /** Test harness: called after each sub-frame renders, with its index (tests/dbgsub.py). */
  __dbgHook?: ((k: number) => void) | null;
  /** Milliseconds spent making textures at load. */
  __texMs?: number;
  __city?: {
    setShot(i: number): void;
    set(o: Record<string, any>): void;
    render(t01: number, i?: number): void;
    renderLive(t01: number, n?: number): void;
    pause(): void;
    SHOTS: import('./ui/shots.js').Shot[];
  };
  /** Only with `?perf` (ui/perf.js): the overlay's numbers, for tests/perf.py. */
  __perf?: { summary(): ReturnType<typeof import('./render/perf.js').perfSummary>; reset(): void; every(n: number): void };
  __cityDbg?: Record<string, any>;
  __cityStats?: () => Record<string, any>;
  /** The Claude artifact capability API, or the site world kit's stand-in. */
  claude?: { use?(name: string): Promise<any> };
  showDirectoryPicker(options?: { mode?: 'read' | 'readwrite' }): Promise<FileSystemDirectoryHandle>;
}
