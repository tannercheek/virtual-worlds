import type { Page } from '@playwright/test';

/**
 * Lists errors and warnings as they happen. Shader mistakes can show up as either. GPU speed
 * notes about reading pixels back are harmless.
 */
export function watchForProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (message) => {
    const isProblem = message.type() === 'error' || message.type() === 'warning';
    if (isProblem && !message.text().includes('GPU stall due to ReadPixels')) {
      problems.push(message.text());
    }
  });
  page.on('pageerror', (error) => problems.push(error.message));
  return problems;
}

export async function openApp(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => window.__town !== undefined);
}
