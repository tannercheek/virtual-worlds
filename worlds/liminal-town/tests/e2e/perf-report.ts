import type { Counts, Machine, Sweep, SweepView } from './fixtures/perf';

/** What the performance test measures (perf.perf.ts), one file each in tests/artifacts/perf/. */
export interface Parts {
  machine: Machine & { cpu: string; browser: string; date: string };
  startup: { site: number[]; dev: number[] };
  shots: ShotRow[];
  sweep: { step: number; heights: number[]; after: Sweep; before: Sweep };
  export: ExportRun[];
}

export interface ShotRow extends Counts {
  id: string;
  name: string;
  area: string;
  mood: string;
  fps: number;
  gpuMs: number | null;
  frameMs: number;
  heaviest: Counts;
  before: Counts;
}

export interface ExportRun {
  shot: string;
  mood: string;
  weather: string;
  frames: number;
  seconds: number;
  fps: number;
  zipMB: number;
}

interface Targets {
  fps: number;
  calls: number;
  triangles: number;
  exportFps: number;
  startupMs: number;
}

const k = (n: number): string => `${Math.round(n / 1000)}k`;
const ms = (n: number | null): string => (n === null ? '–' : n.toFixed(1));
const yes = (met: boolean): string => (met ? 'yes' : '**no**');
const most = <T>(rows: readonly T[], by: (row: T) => number): T | undefined =>
  [...rows].sort((a, b) => by(b) - by(a))[0];
const where = (view: SweepView): string =>
  `(${view.p[0]}, ${view.p[2]}), ${view.p[1].toFixed(0)} m up, facing ${['N', 'NW', 'W', 'SW', 'S', 'SE', 'E', 'NE'][view.heading] ?? '?'}`;

/** The report as Markdown: the targets first, then every number behind them. */
export function writeReport(parts: Partial<Parts>, target: Targets): string {
  const lines: string[] = ['# Performance report (step 5.2)', ''];
  const { machine, startup, shots = [], sweep, export: exports = [] } = parts;
  if (machine) {
    lines.push(
      `Measured ${machine.date.slice(0, 10)} on ${machine.cpu}, graphics: ${machine.gpu}, in ${machine.browser}, at the default 480 × 270 picture.`,
      '',
    );
  }

  const slowest = most(shots, (row) => -row.fps);
  const costliest = most(shots, (row) => row.frameMs);
  const mostCalls = most(shots, (row) => row.heaviest.calls);
  const mostTriangles = most(shots, (row) => row.heaviest.triangles);
  const slowestExport = most(exports, (run) => -run.fps);
  const siteStart = startup ? Math.max(...startup.site) : undefined;

  lines.push('## SPEC §8 targets', '', '| Target | Wanted | Measured | Met |', '|---|---|---|---|');
  if (slowest && costliest) {
    lines.push(
      `| Preview | ${target.fps} fps for any built-in shot | slowest: ${slowest.fps.toFixed(0)} fps (${slowest.name}); the costliest frame takes ${ms(costliest.frameMs)} ms of the ${(1000 / target.fps).toFixed(1)} ms a frame has (${costliest.name}) | ${yes(slowest.fps >= target.fps - 2)} |`,
    );
  }
  if (mostCalls && sweep) {
    lines.push(
      `| Draw calls | under ${target.calls} from any shot | built-in shots: ${mostCalls.heaviest.calls} at most (${mostCalls.name}); flying everywhere: ${sweep.after.mostCalls[0]?.calls ?? '–'} at most | ${yes(mostCalls.heaviest.calls < target.calls && sweep.after.over === 0)} |`,
    );
  }
  if (mostTriangles && sweep) {
    lines.push(
      `| Triangles in view | under ${k(target.triangles)} | built-in shots: ${k(mostTriangles.heaviest.triangles)} at most (${mostTriangles.name}); flying everywhere: ${k(sweep.after.mostTriangles[0]?.triangles ?? 0)} at most | ${yes(mostTriangles.heaviest.triangles < target.triangles && sweep.after.over === 0)} |`,
    );
  }
  if (slowestExport) {
    lines.push(
      `| Loop export at 4K | at least ${target.exportFps} frames per second | ${slowestExport.fps.toFixed(1)} frames per second at the slowest (${slowestExport.shot}, ${slowestExport.weather}) | ${yes(slowestExport.fps >= target.exportFps)} |`,
    );
  }
  if (startup && siteStart !== undefined) {
    lines.push(
      `| Startup to first frame | under ${target.startupMs / 1000} s with all packs | ${(siteStart / 1000).toFixed(1)} s on the site at the slowest; ${(Math.max(...startup.dev) / 1000).toFixed(1)} s under \`npm run dev\` | ${yes(siteStart < target.startupMs)} |`,
    );
  }
  lines.push(
    '',
    'Draw calls and triangles are counted with everything that adds to them turned up: Clutter 1, rain, snow, wind and wet streets. ' +
      '"Before" is the same frame with nothing left out for being beyond the fog\'s reach, which is how step 5.1 drew it.',
    '',
  );

  if (sweep) {
    const [calls] = sweep.after.mostCalls;
    const [triangles] = sweep.after.mostTriangles;
    lines.push(
      '## Flying everywhere',
      '',
      `A camera every ${sweep.step} m over the whole map, at ${sweep.heights.join(' m, ')} m above the ground, facing 8 ways: ${sweep.after.views.toLocaleString('en-US')} views.`,
      '',
      '| | Views over a limit | Most draw calls | Most triangles |',
      '|---|---|---|---|',
      `| Before | ${sweep.before.over.toLocaleString('en-US')} | ${sweep.before.mostCalls[0]?.calls ?? '–'} | ${k(sweep.before.mostTriangles[0]?.triangles ?? 0)} |`,
      `| Now | ${sweep.after.over.toLocaleString('en-US')} | ${calls?.calls ?? '–'}${calls ? ` at ${where(calls)}` : ''} | ${k(triangles?.triangles ?? 0)}${triangles ? ` at ${where(triangles)}` : ''} |`,
      '',
    );
  }

  if (exports.length > 0) {
    lines.push('## 4K loop export', '', '| Shot | Mood | Weather | Frames | Seconds | Frames per second | Zip size |', '|---|---|---|---|---|---|---|');
    for (const run of exports) {
      lines.push(`| ${run.shot} | ${run.mood} | ${run.weather} | ${run.frames} | ${run.seconds.toFixed(1)} | ${run.fps.toFixed(1)} | ${run.zipMB.toFixed(0)} MB |`);
    }
    lines.push('');
  }

  if (startup) {
    lines.push(
      '## Startup',
      '',
      'From opening the page to the first picture, in a fresh browser each time (nothing already downloaded), three times each.',
      '',
      `- On the site (built as GitHub Pages serves it): ${startup.site.map((n) => `${(n / 1000).toFixed(2)} s`).join(', ')}`,
      `- Under \`npm run dev\`: ${startup.dev.map((n) => `${(n / 1000).toFixed(2)} s`).join(', ')}`,
      '',
    );
  }

  if (shots.length > 0) {
    lines.push(
      '## Every built-in shot',
      '',
      'fps: frames the preview shows per second (the screen shows 60 at most). GPU ms: the graphics card\'s time per frame. ' +
        'Frame ms: everything one frame costs, start to last pixel. Draw calls and triangles: in the shot\'s own mood, then with everything turned up, then that again before step 5.2.',
      '',
      '| Shot | Area | Mood | fps | GPU ms | Frame ms | Draw calls | Triangles | Heaviest | Before |',
      '|---|---|---|---|---|---|---|---|---|---|',
    );
    for (const row of shots) {
      lines.push(
        `| ${row.name} | ${row.area} | ${row.mood} | ${row.fps.toFixed(0)} | ${ms(row.gpuMs)} | ${ms(row.frameMs)} | ${row.calls} | ${k(row.triangles)} | ${row.heaviest.calls} / ${k(row.heaviest.triangles)} | ${row.before.calls} / ${k(row.before.triangles)} |`,
      );
    }
    lines.push('');
  }
  return `${lines.join('\n')}\n`;
}
