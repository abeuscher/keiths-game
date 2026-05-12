import type { Page } from '@playwright/test';

export type TC = 'W' | 'F' | 'A' | 'C' | 'R' | 'K';
export type TColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple';

export interface SeedTile {
  id: string;
  cls: TC;
  color: TColor;
}
export interface SeedPlaced extends SeedTile {
  owner: 1 | 2;
}

export interface SeedOpts {
  hand1?: SeedTile[];
  hand2?: SeedTile[];
  board?: { r: number; c: number; tile: SeedPlaced }[];
  scores?: { 1?: number; 2?: number };
  current?: 1 | 2;
  bag?: SeedTile[];
}

/**
 * Seed deterministic game state via the test hook exposed on window.
 * We construct a Map-shaped object for the board on the page side.
 */
export async function seed(page: Page, opts: SeedOpts) {
  await page.evaluate(o => {
    const w = window as unknown as {
      __clash: {
        seed: (patch: Record<string, unknown>) => void;
      };
    };
    const boardEntries = (o.board ?? []).map(b => [
      `${b.r},${b.c}`,
      { id: b.tile.id, cls: b.tile.cls, color: b.tile.color, owner: b.tile.owner },
    ]);
    const patch: Record<string, unknown> = {
      hands: {
        1: o.hand1 ?? [],
        2: o.hand2 ?? [],
      },
      board: new Map(boardEntries),
      scores: { 1: o.scores?.[1] ?? 0, 2: o.scores?.[2] ?? 0 },
      current: o.current ?? 1,
      bag: o.bag ?? [],
      pending: [],
      selectedTileId: null,
      turnCount: 1,
      lastBattle: null,
      pendingBattles: [],
      activeBattle: null,
      winner: null,
      gameOver: false,
      message: null,
    };
    w.__clash.seed(patch);
  }, opts);
  // wait for state to settle
  await page.waitForTimeout(50);
}

/** Place a hand tile at a cell. */
export async function place(page: Page, tileId: string, r: number, c: number) {
  await page.locator(`[data-testid="hand-tile-${tileId}"]`).click();
  await page.locator(`[data-testid="cell-${r}-${c}"]`).click();
}

export async function endTurn(page: Page) {
  await page.locator('[data-testid="btn-end-turn"]').click();
}

/** Inject a deterministic dice generator into the next END_TURN action. */
export async function endTurnWithDice(page: Page, attackerDie: number, defenderDie: number) {
  await page.evaluate(
    ({ a, d }) => {
      const w = window as unknown as { __clash: { dispatch: (a: unknown) => void } };
      const seq = [a, d, a, d, a, d]; // enough for several battles in one turn
      let i = 0;
      w.__clash.dispatch({ type: 'END_TURN', rng: () => seq[i++ % seq.length] });
    },
    { a: attackerDie, d: defenderDie },
  );
}

let counter = 0;
export const id = () => `seed-${counter++}`;
export const tile = (cls: TC, color: TColor, customId?: string): SeedTile => ({
  id: customId ?? id(),
  cls,
  color,
});
export const placed = (cls: TC, color: TColor, owner: 1 | 2, customId?: string): SeedPlaced => ({
  ...tile(cls, color, customId),
  owner,
});
