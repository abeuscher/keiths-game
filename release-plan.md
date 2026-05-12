# Release Plan — Clash (Tile-Battler Prototype v1)

A staged plan to deliver a playable hotseat browser prototype of the Qwirkle-with-combat game described in `game-prompt.md`. The plan follows the build-order suggestion from the prompt: get a peaceful-Qwirkle state working first, then bolt combat on.

## Tech decisions

- **Vite + React** (TypeScript) — fast dev server, simple SPA.
- **Plain CSS** in one stylesheet — no Tailwind setup overhead for v1.
- **State**: a single `useReducer` for game state; transient UI state (selection, modal) in `useState`.
- **Tests**: Playwright for end-to-end UI/UX verification of the golden path and edge cases.
- **Single source file** for game logic split into a few helpers if it improves readability.

## Phase 1 — Scaffold

1. `npm create vite@latest` with React + TS.
2. Install Playwright + browsers, add `playwright.config.ts`.
3. Strip Vite boilerplate; verify `npm run dev` serves the empty shell.

## Phase 2 — Data model and bag/hand

1. Define the `Tile` type: `{ id, class, color, owner|null }`.
2. Build the 108-tile bag (6 classes × 6 colors × 3 copies).
3. Implement `drawTiles(bag, n)`; initial deal of 6 to each player.
4. Render both hands (top = P2, bottom = P1). Inactive hand visually disabled.

## Phase 3 — Board rendering + placement (no combat)

1. 20×20 sparse board represented as `Map<"r,c", PlacedTile>`.
2. Click-to-select a hand tile, click-to-place onto an empty cell.
3. Track `pendingPlacements` for the current turn (can be picked up and re-placed).
4. Implement placement legality:
   - First placement must include the center (10,10).
   - All pending tiles share a single row OR column.
   - Each pending tile is connected (directly or through other tiles) to the existing board after the first move.
   - Every line that contains a pending tile (horizontal AND vertical) must be a valid Qwirkle line: all same class with distinct colors, OR all same color with distinct classes, max length 6, no duplicates.
5. "End Turn" button enabled only when placement is legal and non-empty.

## Phase 4 — Scoring + turn flow

1. On end-turn, score 1 point per tile in every line created or extended by the placement; lines of length 6 award a +6 "Clash!" bonus.
2. Refill hand to 6 from bag.
3. Switch active player. Disable interactivity for the now-inactive hand.
4. Win condition: first to 100 points. Alternate end: bag empty and active player cannot legally place — higher score wins (display result modal).

## Phase 5 — Battle mechanic

1. After placement, detect battles: any newly placed tile orthogonally adjacent to an enemy-owned tile triggers a battle between (a) the attacker's newly placed run in that direction and (b) the defender's contiguous enemy line in that direction.
2. Resolve battles one at a time; if multiple, attacker picks order.
3. Roll: `d6 + attackerRunLen` vs `d6 + defenderLineLen`, plus class-triangle modifier (`+1` to favored side; cross-triangle = no mod). Class used = tile at the point of collision.
4. Higher total wins → loser's run captured, tiles removed from board, line-value (length at battle start) added to winner's score pile. Tie → no effect.
5. Show dice + outcome in a modal that the player dismisses to continue.

## Phase 6 — UI polish

1. HUD: scores (running totals), tile bag count, whose turn, last battle result.
2. Selected-tile and pending-placement visual indicators (border highlights).
3. Player-ownership colored border on every placed tile (blue P1 / red P2).
4. Class-triangle modifier is a single exported constant near the top of `battle.ts` for easy tuning.
5. Simple dice animation in the battle modal (e.g., flicker through random faces for ~400ms before landing).

## Phase 7 — Playwright tests

Write tests that drive the actual UI. Each test resets the game and walks through user actions.

Golden path:
- Both hands deal 6 tiles each; P1 active.
- P1 selects a tile, places on center, can end turn → score updates, P2 active.
- Tile bag count decreases as tiles are drawn.

Edge cases:
- Placement off-center on turn 1 is rejected.
- Disconnected placement (no adjacency to existing tiles) is rejected.
- Invalid line (duplicate class+color, or mixed-mix) is rejected.
- Pending tiles in two rows/columns is rejected.
- Completing a 6-line awards +6 bonus.
- Placing adjacent to an enemy tile triggers a battle modal.
- Win at 100 points triggers victory modal.

Tests are seeded by exposing a `__test__seedGame(state)` hook on `window` in dev/test mode so a test can drop tiles into known positions instead of relying on random draws.

## Phase 8 — Final pass

1. Manual smoke test in browser at a real resolution.
2. Verify all Playwright tests pass.
3. Hand off to the user for human playtesting.

## Open interpretations (documented choices, per prompt instruction)

- **Collision definition**: using the v1 heuristic from the prompt (orthogonal adjacency to an enemy tile triggers a battle), not the "end-to-end" definition.
- **Captured-tile destination**: tiles are removed from the board entirely (not added to the winner's hand). The winner gains points equal to the captured line's length-at-battle-start.
- **First-move center**: center is `(10,10)` on the 20×20 board.
- **Battle on first-move adjacency**: impossible by construction (board is empty on turn 1), so no special case needed.
- **Class at point of collision**: defined as the tile in the defender's line that is the adjacent neighbor of the attacker's newly placed run.
