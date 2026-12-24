import { defineConfig } from '@playwright/test';
import { NO_MODELS_DIR, NO_MODELS_PORT, NO_MODELS_URL } from './tests/e2e/no-models-server';
import { SITE_DIR, SITE_PORT, SITE_URL } from './tests/e2e/site-server';

// Not 5173, so tests never collide with (or reuse) an app the owner has open.
const PORT = 5199;

export default defineConfig({
  testDir: 'tests/e2e',
  // Playwright empties this folder on every run, so it must not be tests/artifacts itself.
  outputDir: 'tests/artifacts/.playwright',
  reporter: 'list',
  // Software WebGL is heavy on the CPU; parallel workers would cause timeouts.
  workers: 1,
  use: {
    browserName: 'chromium',
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    launchOptions: {
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  projects: [
    { name: 'e2e', testMatch: '**/*.spec.ts' },
    { name: 'shots', testMatch: '**/*.shots.ts' },
    // Renders the prototype's shots into tests/golden/ for the parity test.
    { name: 'golden', testMatch: '**/*.golden.ts' },
    // Export speed and size (step 1.10). Not part of `npm run check`: it takes minutes.
    { name: 'measure', testMatch: '**/*.measure.ts' },
    // The performance report (step 5.2): drawn by this machine's own graphics card, not
    // software WebGL, so the frame rates are real. `npm run perf`; not part of `npm run check`.
    {
      name: 'perf',
      testMatch: '**/*.perf.ts',
      use: { channel: 'chromium', launchOptions: { args: [] } },
    },
  ],
  webServer: [
    {
      command: `npm run dev -- --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      env: { LIMINAL_E2E: '1' },
    },
    {
      // The app as if no model packs were downloaded (step 2.3). It reads an empty folder in
      // place of assets/models/, so the owner's packs are never moved or renamed.
      command: `node -e "require('fs').mkdirSync('${NO_MODELS_DIR}',{recursive:true})" && npm run dev -- --port ${NO_MODELS_PORT} --strictPort`,
      url: NO_MODELS_URL,
      reuseExistingServer: false,
      env: { LIMINAL_E2E: '1', LIMINAL_MODELS_DIR: NO_MODELS_DIR },
    },
    {
      // The whole site, built the way the publish workflow builds it (SPEC §4.1).
      command: `node ../../scripts/build-site.mjs --quick --out ${SITE_DIR} && npx vite preview --outDir ${SITE_DIR} --port ${SITE_PORT} --strictPort`,
      url: SITE_URL,
      timeout: 180_000,
      reuseExistingServer: false,
      env: { LIMINAL_E2E: '1' },
    },
  ],
});
