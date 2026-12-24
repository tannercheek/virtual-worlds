import { expect, type Page } from '@playwright/test';

/** Waits until every thumbnail in the grid shows the picture for its shot as it is now. */
export async function waitForThumbnails(page: Page, timeout = 60_000): Promise<void> {
  await expect
    .poll(
      () =>
        page.locator('#shotGrid img').evaluateAll((images) =>
          images.every((image) => {
            const { key, drawn } = (image as HTMLImageElement).dataset;
            return key !== undefined && key === drawn && (image as HTMLImageElement).complete;
          }),
        ),
      { timeout },
    )
    .toBe(true);
}
