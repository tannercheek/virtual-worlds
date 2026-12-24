import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

/** An address that never reaches the network: every request to it is answered here. */
const PROTOTYPE_URL = 'http://prototype.test/prototype.html';
const THREE_BUILD = 'node_modules/three/build';

/** What the prototype exposes for testing on `window.__town`. */
export interface PrototypeHooks {
  setShot: (index: number) => void;
  render: (t01: number, frame?: number) => void;
  pause: () => void;
  SHOTS: { name: string }[];
}

/**
 * Opens `reference/prototype.html` exactly as it is, but with its copy of three from the CDN
 * swapped for the one in node_modules. Nothing else it asks for (its web font) is loaded.
 */
export async function openPrototype(page: Page): Promise<void> {
  const html = readFileSync('reference/prototype.html', 'utf8');
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    if (url === PROTOTYPE_URL) return route.fulfill({ body: html, contentType: 'text/html' });
    if (url.endsWith('/three.module.min.js')) {
      return route.fulfill({ path: `${THREE_BUILD}/three.module.js`, contentType: 'text/javascript' });
    }
    if (url.endsWith('/three.core.js')) {
      return route.fulfill({ path: `${THREE_BUILD}/three.core.js`, contentType: 'text/javascript' });
    }
    return route.abort();
  });
  await page.goto(PROTOTYPE_URL);
  await page.waitForFunction(() => 'SHOTS' in (window.__town ?? {}));
}
