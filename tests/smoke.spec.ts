import { test } from '@playwright/test';
import { seed, place, tile, placed } from './helpers';

test('visual smoke — initial state', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as { __clash?: unknown }).__clash);
  await page.screenshot({ path: 'screenshots/01-initial.png', fullPage: false });
});

test('visual smoke — mid-game with board state', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as { __clash?: unknown }).__clash);
  await seed(page, {
    hand1: [
      tile('W', 'red', 'h1'),
      tile('F', 'blue', 'h2'),
      tile('A', 'green', 'h3'),
      tile('C', 'yellow', 'h4'),
      tile('R', 'purple', 'h5'),
      tile('K', 'orange', 'h6'),
    ],
    hand2: [
      tile('K', 'red', 'e1'),
      tile('R', 'red', 'e2'),
      tile('C', 'red', 'e3'),
      tile('A', 'red', 'e4'),
      tile('F', 'red', 'e5'),
      tile('W', 'red', 'e6'),
    ],
    board: [
      { r: 10, c: 10, tile: placed('W', 'red', 1, 'b1') },
      { r: 10, c: 11, tile: placed('W', 'blue', 1, 'b2') },
      { r: 10, c: 12, tile: placed('W', 'green', 1, 'b3') },
      { r: 11, c: 10, tile: placed('F', 'red', 2, 'b4') },
      { r: 12, c: 10, tile: placed('A', 'red', 2, 'b5') },
    ],
    scores: { 1: 8, 2: 5 },
    current: 1,
    bag: [],
  });
  await page.screenshot({ path: 'screenshots/02-midgame.png', fullPage: false });
});

test('visual smoke — battle modal', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as { __clash?: unknown }).__clash);
  await seed(page, {
    hand1: [tile('W', 'red', 't1')],
    hand2: [],
    board: [{ r: 10, c: 11, tile: placed('A', 'red', 2, 'b1') }],
    current: 1,
    bag: [],
  });
  await place(page, 't1', 10, 10);
  await page.evaluate(() => {
    const w = window as unknown as { __clash: { dispatch: (a: unknown) => void } };
    const seq = [6, 1, 6, 1];
    let i = 0;
    w.__clash.dispatch({ type: 'END_TURN', rng: () => seq[i++ % seq.length] });
  });
  await page.waitForSelector('[data-testid="battle-modal"]');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'screenshots/03-battle.png', fullPage: false });
});
