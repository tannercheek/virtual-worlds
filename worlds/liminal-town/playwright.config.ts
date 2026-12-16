import { defineConfig } from '@playwright/test';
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
  ],
  webServer: [
    {
      command: `npm run dev -- --port ${PORT} --strictPort`,
      url: `http://localhost:${PORT}`,
      reuseExistingServer: false,
      env: { LIMINAL_E2E: '1' },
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
