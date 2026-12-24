import { defineConfig, type Plugin } from 'vite';
import { modelsPlugin } from './tools/models-plugin.ts';

// Only the browser tests set these.
const isTestRun = process.env.LIMINAL_E2E === '1';
const withoutModels = process.env.LIMINAL_MODELS_DIR !== undefined;

/**
 * On the Virtual Worlds site, the site's world kit adds a "Worlds" link back to the map
 * (SPEC §4.1). Only in the built app: under `npm run dev` there's no map to go back to.
 */
function worldKit(): Plugin {
  return {
    name: 'liminal-world-kit',
    apply: 'build',
    transformIndexHtml: {
      // After Vite's own changes, so it leaves this script alone instead of bundling it.
      order: 'post',
      handler: () => [
        { tag: 'script', attrs: { src: '../../shared/world-kit.js' }, injectTo: 'head' },
      ],
    },
  };
}

export default defineConfig({
  // Relative paths, so the built app works in the site's worlds/liminal-town/ folder.
  base: './',
  // Vite allows one dev server per cache. A separate one lets tests run while the app is open.
  cacheDir: isTestRun
    ? `node_modules/.vite-e2e${withoutModels ? '-no-models' : ''}`
    : 'node_modules/.vite',
  plugins: [worldKit(), modelsPlugin()],
  build: {
    // three.js alone is about 500 kB. The app is one page, so one file is the right shape.
    chunkSizeWarningLimit: 800,
  },
  optimizeDeps: {
    // By default Vite scans every .html file, which would include reference/prototype.html.
    entries: ['index.html'],
  },
  server: {
    watch: {
      // Build output and test pictures. None of it is code.
      ignored: ['**/dist/**', '**/exports/**', '**/tests/artifacts/**'],
    },
  },
});
