# Clash

A browser-based two-player hotseat prototype of Qwirkle with a combat mechanic. Players build lines of class+color tiles on a shared grid; when lines collide, they fight. Built per [game-prompt.md](./game-prompt.md).

## Stack

- React 19 + TypeScript
- Vite
- Playwright for end-to-end tests
- No backend; state lives in a single `useReducer`. Refreshing the page resets the game.

## Running locally

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build → dist/
npm run preview      # serve the production build
npx playwright test  # full test suite (18 specs)
```

## Source layout

```
src/
├── types.ts        # Tile, Player, GameState, constants
├── bag.ts          # 108-tile bag, draw/refill helpers
├── validation.ts   # Qwirkle line + placement rules
├── scoring.ts      # placement scoring (with 6-line bonus)
├── battle.ts       # class triangle + dice + capture (TUNING KNOB at top)
├── game.ts         # the reducer that wires it all together
├── App.tsx         # UI: board, hands, HUD, modals
└── App.css         # styles

tests/              # Playwright specs
public/             # static assets served at /
```

`battle.ts` is where the class triangle and combat math live — that's the file to edit when playtesting suggests rebalancing.

## Tests

Playwright drives the actual browser. The app exposes `window.__clash.seed(...)` in dev so tests can drop the game into deterministic states without relying on random draws or dice. See [tests/helpers.ts](./tests/helpers.ts).

```bash
npx playwright test                 # headless, all specs
npx playwright test --headed        # watch the browser
npx playwright test game.spec.ts    # one file
```

## Deploying to Netlify

The project builds to a static SPA — no server needed.

- **Build command:** `npm run build`
- **Publish directory:** `dist`
- **Node version:** 20 or higher (Vite 8 requires it). Set via `netlify.toml` (included) or the Netlify UI.

A `netlify.toml` is committed at the repo root that captures the above so Netlify should auto-detect everything once the repo is connected.

## Interpretation notes

A few rules in the prompt left room for interpretation. Choices made (see [release-plan.md](./release-plan.md) for the full list):

- Battle collisions use the v1 heuristic from the prompt (orthogonal adjacency to an enemy tile), not the end-to-end definition.
- **Only the single losing tile at the collision point is captured**, not the whole losing line. The rest of the loser's line stays where it is.
- A lonely placement (no axis line of 2+) scores 1, not 2.
- Multiple battles in a single turn resolve in scan order rather than asking the player to choose.
