import { defineConfig } from 'vite';

/**
 * On the Virtual Worlds site, the site's world kit adds a "Worlds" link back to the map
 * and makes downloads work off Claude. Only in the built app: under `npm run dev`
 * there's no map to go back to.
 * @returns {import('vite').Plugin}
 */
function worldKit() {
  return {
    name: 'neon-world-kit',
    apply: 'build',
    transformIndexHtml: {
      // After Vite's own changes, so it leaves this script alone instead of bundling it.
      order: 'post',
      // First in <head>, where the prototype had it.
      handler: () => [
        { tag: 'script', attrs: { src: '../../shared/world-kit.js' }, injectTo: 'head-prepend' },
      ],
    },
  };
}

export default defineConfig({
  // Relative paths, so the built app works in the site's worlds/neon-coast/ folder.
  base: './',
  plugins: [worldKit()],
  build: {
    // three.js alone is about 500 kB, and the world is one page, so one file is the right shape.
    chunkSizeWarningLimit: 1200,
  },
  optimizeDeps: {
    // By default Vite scans every .html file, which would include reference/.
    entries: ['index.html'],
  },
  server: {
    watch: {
      // Build output, test pictures and the Python venv. None of it is code.
      ignored: ['**/dist/**', '**/tests/out/**', '**/tests/golden/**', '**/.venv/**'],
    },
  },
});
