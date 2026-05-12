import { test } from '@playwright/test';

test('visual smoke — rules modal', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as { __clash?: unknown }).__clash);
  await page.locator('[data-testid="btn-rules"]').click();
  await page.waitForSelector('[data-testid="rules-modal"]');
  await page.screenshot({ path: 'screenshots/04-rules.png', fullPage: false });
});
