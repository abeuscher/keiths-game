import { test, expect } from '@playwright/test';
import { seed, place, endTurn, endTurnWithDice, tile, placed } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as { __clash?: unknown }).__clash);
});

test('initial state: 6 tiles per hand, bag = 96, P1 active', async ({ page }) => {
  await expect(page.locator('[data-testid="bag-count"]')).toHaveText('96');
  const p1Hand = page.locator('[data-testid="hand-1"] .tile');
  const p2Hand = page.locator('[data-testid="hand-2"] .tile');
  await expect(p1Hand).toHaveCount(6);
  await expect(p2Hand).toHaveCount(6);
  await expect(page.locator('[data-testid="hand-1"]')).toHaveClass(/active/);
  await expect(page.locator('[data-testid="hand-2"]')).toHaveClass(/inactive/);
});

test('place a single tile on center and end turn awards 1 point, passes turn', async ({ page }) => {
  await seed(page, {
    hand1: [tile('W', 'red', 't1')],
    hand2: [tile('F', 'blue', 't2')],
    bag: [tile('A', 'green', 'bag1'), tile('A', 'red', 'bag2'), tile('A', 'blue', 'bag3'), tile('A', 'yellow', 'bag4'), tile('A', 'purple', 'bag5'), tile('A', 'orange', 'bag6')],
    current: 1,
  });
  await place(page, 't1', 10, 10);
  await endTurn(page);
  await expect(page.locator('[data-testid="score-1"]')).toHaveText('1');
  await expect(page.locator('[data-testid="hand-2"]')).toHaveClass(/active/);
});

test('first-turn placement off-center is rejected', async ({ page }) => {
  await seed(page, {
    hand1: [tile('W', 'red', 't1')],
    hand2: [tile('F', 'blue', 't2')],
  });
  await place(page, 't1', 5, 5);
  await expect(page.locator('[data-testid="btn-end-turn"]')).toBeDisabled();
  await expect(page.locator('[data-testid="validation-error"]')).toContainText(/center/i);
});

test('placement that does not touch any existing tile is rejected on turn 2+', async ({ page }) => {
  await seed(page, {
    hand1: [tile('W', 'red', 't1')],
    hand2: [],
    board: [{ r: 10, c: 10, tile: placed('F', 'blue', 2, 'b1') }],
    current: 1,
  });
  await place(page, 't1', 5, 5);
  await expect(page.locator('[data-testid="btn-end-turn"]')).toBeDisabled();
  await expect(page.locator('[data-testid="validation-error"]')).toContainText(/connect/i);
});

test('invalid line (mixed class AND mixed color) is rejected', async ({ page }) => {
  // existing red wizard at center; attempt to place blue fighter next to it — invalid line.
  await seed(page, {
    hand1: [tile('F', 'blue', 't1')],
    hand2: [],
    board: [{ r: 10, c: 10, tile: placed('W', 'red', 1, 'b1') }],
    current: 1,
  });
  await place(page, 't1', 10, 11);
  await expect(page.locator('[data-testid="btn-end-turn"]')).toBeDisabled();
  await expect(page.locator('[data-testid="validation-error"]')).toContainText(/Invalid line/i);
});

test('extending a same-class line scores correctly (length of line)', async ({ page }) => {
  // Pre-place a red wizard at center. Player 1 adds a blue wizard adjacent.
  await seed(page, {
    hand1: [tile('W', 'blue', 't1')],
    hand2: [],
    board: [{ r: 10, c: 10, tile: placed('W', 'red', 1, 'b1') }],
    current: 1,
  });
  await place(page, 't1', 10, 11);
  await endTurn(page);
  // line of 2 → +2 points
  await expect(page.locator('[data-testid="score-1"]')).toHaveText('2');
});

test('completing a 6-line awards +6 bonus (12 total for a fresh 6-line)', async ({ page }) => {
  // Pre-place 5 wizards in a row; player 1 places the 6th wizard.
  await seed(page, {
    hand1: [tile('W', 'orange', 't1')],
    hand2: [],
    board: [
      { r: 10, c: 10, tile: placed('W', 'red', 1, 'b1') },
      { r: 10, c: 11, tile: placed('W', 'blue', 1, 'b2') },
      { r: 10, c: 12, tile: placed('W', 'green', 1, 'b3') },
      { r: 10, c: 13, tile: placed('W', 'yellow', 1, 'b4') },
      { r: 10, c: 14, tile: placed('W', 'purple', 1, 'b5') },
    ],
    current: 1,
  });
  await place(page, 't1', 10, 15);
  await endTurn(page);
  // line of 6 → 6 + 6 bonus = 12
  await expect(page.locator('[data-testid="score-1"]')).toHaveText('12');
});

test('placing adjacent to an enemy tile triggers a battle modal', async ({ page }) => {
  // P1 wizard at center; P2 attacks with a fighter next to it.
  await seed(page, {
    hand1: [],
    hand2: [tile('F', 'red', 't1')],
    board: [{ r: 10, c: 10, tile: placed('W', 'red', 1, 'b1') }],
    current: 2,
  });
  await place(page, 't1', 10, 11);
  // Use deterministic dice so we can assert
  await endTurnWithDice(page, 6, 1);
  await expect(page.locator('[data-testid="battle-modal"]')).toBeVisible();
  await expect(page.locator('[data-testid="die-attacker"]')).toBeVisible();
  await expect(page.locator('[data-testid="die-defender"]')).toBeVisible();
  // Continue button becomes enabled after dice flicker settles
  await page.waitForTimeout(500);
  await page.locator('[data-testid="btn-dismiss-battle"]').click();
  await expect(page.locator('[data-testid="battle-modal"]')).not.toBeVisible();
});

test('attacker with high die + triangle wins battle, captures defender line', async ({ page }) => {
  // Wizard beats Archer (+1). P1 wizard attacking P2 archer.
  // Both red so the horizontal line through both is valid (same color).
  await seed(page, {
    hand1: [tile('W', 'red', 't1')],
    hand2: [],
    board: [{ r: 10, c: 11, tile: placed('A', 'red', 2, 'b1') }],
    current: 1,
  });
  await place(page, 't1', 10, 10);
  await endTurnWithDice(page, 6, 1);
  await expect(page.locator('[data-testid="battle-modal"]')).toBeVisible();
  await expect(page.locator('[data-testid="battle-result"]')).toContainText(/Player 1 wins/);
  await page.waitForTimeout(500);
  await page.locator('[data-testid="btn-dismiss-battle"]').click();
  // P1: placement line of 2 = 2 points. Captured archer line of 1 = 1 point. Total 3.
  await expect(page.locator('[data-testid="score-1"]')).toHaveText('3');
  // Defender archer cell should now be empty
  const archerCell = page.locator('[data-testid="cell-10-11"] .tile');
  await expect(archerCell).toHaveCount(0);
});

test('win at 100 points triggers game over modal', async ({ page }) => {
  await seed(page, {
    hand1: [tile('W', 'red', 't1')],
    hand2: [],
    scores: { 1: 99 },
    current: 1,
  });
  await place(page, 't1', 10, 10);
  await endTurn(page);
  await expect(page.locator('[data-testid="game-over-modal"]')).toBeVisible();
  await expect(page.locator('[data-testid="game-over-text"]')).toContainText('Player 1 wins');
});

test('selected tile shows visual indicator', async ({ page }) => {
  await seed(page, {
    hand1: [tile('W', 'red', 't1'), tile('F', 'blue', 't2')],
    hand2: [],
    current: 1,
  });
  await page.locator('[data-testid="hand-tile-t1"]').click();
  await expect(page.locator('[data-testid="hand-tile-t1"]')).toHaveClass(/selected/);
  // re-clicking deselects
  await page.locator('[data-testid="hand-tile-t1"]').click();
  await expect(page.locator('[data-testid="hand-tile-t1"]')).not.toHaveClass(/selected/);
});

test('Rules button opens a modal and Close dismisses it', async ({ page }) => {
  await page.locator('[data-testid="btn-rules"]').click();
  await expect(page.locator('[data-testid="rules-modal"]')).toBeVisible();
  await expect(page.locator('[data-testid="rules-modal"]')).toContainText(/How to play/i);
  await expect(page.locator('[data-testid="rules-modal"]')).toContainText(/Class triangle/);
  await page.locator('[data-testid="btn-close-rules"]').click();
  await expect(page.locator('[data-testid="rules-modal"]')).not.toBeVisible();
});

test('battle captures only the single collision tile, not the whole loser line', async ({ page }) => {
  // P2 has a 3-tile horizontal line of wizards (red, blue, green) at cols 11..13.
  // P1 extends with a yellow Wizard at col 10. The shared horizontal line is a
  // valid 4-Wizard line. The collision is at (10,11). On an attacker win, only
  // (10,11) should be captured; (10,12) and (10,13) must remain.
  await seed(page, {
    hand1: [tile('W', 'yellow', 't1')],
    hand2: [],
    board: [
      { r: 10, c: 11, tile: placed('W', 'red', 2, 'b1') },
      { r: 10, c: 12, tile: placed('W', 'blue', 2, 'b2') },
      { r: 10, c: 13, tile: placed('W', 'green', 2, 'b3') },
    ],
    current: 1,
    scores: { 1: 0, 2: 0 },
    bag: [],
  });
  await place(page, 't1', 10, 10);
  // No triangle (Wizard vs Wizard). Attacker run = 1, defender line = 3.
  // Pick attacker 6 vs defender 1 → totals 7 vs 4, attacker wins.
  await endTurnWithDice(page, 6, 1);
  await expect(page.locator('[data-testid="battle-modal"]')).toBeVisible();
  await page.waitForTimeout(500);
  await page.locator('[data-testid="btn-dismiss-battle"]').click();
  // (10,11) captured; (10,12) and (10,13) remain.
  await expect(page.locator('[data-testid="cell-10-11"] .tile')).toHaveCount(0);
  await expect(page.locator('[data-testid="cell-10-12"] .tile')).toHaveCount(1);
  await expect(page.locator('[data-testid="cell-10-13"] .tile')).toHaveCount(1);
});

test('inactive player cannot select their own tiles', async ({ page }) => {
  await seed(page, {
    hand1: [tile('W', 'red', 't1')],
    hand2: [tile('F', 'blue', 't2')],
    current: 1,
  });
  await page.locator('[data-testid="hand-tile-t2"]').click();
  await expect(page.locator('[data-testid="hand-tile-t2"]')).not.toHaveClass(/selected/);
});
