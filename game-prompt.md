# Build: Tile-Battler Prototype (working title: "Clash")

I want you to build a browser-based digital prototype of a 2-player tabletop game. This is a v1 playable prototype intended for hotseat play — both players take turns at the same machine. Polish doesn't matter; getting the rules right and the loop fun matters. Bias toward simple, grid-based visuals over anything fancy.

## Stack

- React (single-page, no router needed)
- Plain CSS or Tailwind, your call — keep it simple
- All game state in React state (useState / useReducer); no backend, no persistence between page loads for v1
- Single file is fine; split only if it genuinely helps readability

## The Game

It's Qwirkle (the tile-laying game) with a combat mechanic. Players build lines of tiles on a shared grid, but when their lines collide, they fight.

### Tiles

- 6 **classes**: Wizard, Fighter, Archer, Cleric, Rogue, Knight
- 6 **colors**: Red, Orange, Yellow, Green, Blue, Purple
- 36 unique tiles (each class × color combination), 3 copies of each = **108 tile bag**
- Each player draws 6 tiles to start, refills to 6 at the end of their turn
- Tiles are owned by whichever player has them in hand or has placed them; ownership shown by a colored border (Player 1 = blue border, Player 2 = red border, or similar)

### Placement (Qwirkle rules)

- First player places 1+ tiles on the center of the board
- Each turn, place 1+ tiles in a **single straight line** (horizontal or vertical), all in one row or column
- Tiles placed don't all have to touch each other, but they must all share a row/column AND when the turn is complete, every line formed (in either direction) must be valid
- A **valid line** is up to 6 tiles long and is either:
  - All the same **class**, with all **different colors** (e.g. Red Wizard, Blue Wizard, Green Wizard), OR
  - All the same **color**, with all **different classes** (e.g. Red Wizard, Red Fighter, Red Archer)
- No duplicates within a line. A line maxes out at 6 tiles.

### Scoring (placement)

- After placing, score 1 point per tile in **every line your new tiles created or extended** (count the new tiles too)
- A single placement can score multiple lines (one in its row direction, several in its column direction)
- Completing a full line of 6 = **+6 bonus** ("Clash!" — or whatever)

### Battle

The fun part. A **battle** triggers when the line you place this turn **collides** with an enemy line on the board. "Collide" means: your placed run and an existing enemy run either share a tile position (not possible since occupied, so really: meet end-to-end along the same row or column).

For v1, simpler heuristic: **after placement, if any newly placed tile is orthogonally adjacent to an enemy-owned tile, the adjacent enemy line in that direction battles your placed line in that direction.** If multiple battles trigger from one placement, resolve them one at a time in the order the player chooses.

**Resolving a battle:**
- Attacker rolls 1d6, adds the length of their newly-placed run in the battling line
- Defender rolls 1d6, adds the length of their existing line being attacked
- Apply the **class triangle modifier**:
  - Wizard beats Archer beats Fighter beats Wizard (+1 to favored side)
  - Cleric beats Rogue beats Knight beats Cleric (+1 to favored side)
  - Cross-triangle matchups: no modifier
  - For lines of mixed classes, use the class of the tile at the point of collision
- Higher total wins. Loser's run is **captured** by the winner — those tiles are removed from the board and added to the winner's score pile, worth their line-value at the time of capture (i.e. the points that line was worth when the battle started)
- Tie = no effect, both lines remain

Show the dice roll clearly in the UI so players can see it happen. A little animation is nice but not required.

### Turn flow

1. Player draws back up to 6 (skip on turn 1)
2. Player places 1+ tiles in one line
3. Score placement points
4. Resolve any triggered battles
5. End turn, pass to opponent

### Win condition

First player to **100 points** wins. Points come from placement scoring and from captured tile values. Show running scores prominently.

### End of game (alternate trigger)

If the tile bag is empty and a player can't place any tiles, the game ends and the higher score wins.

## UI / UX

- Centered board, infinite-ish in feel but cap it at something reasonable like 20×20 for v1 — players probably won't hit the edges
- Each player's hand displayed at top and bottom of screen (or left/right, your call)
- Active player's hand is interactive; inactive player's hand is shown but disabled (it's hotseat — they can see each other's tiles, that's fine for prototype)
- Click a tile in hand to select, click a board cell to place; visual indicator of what's currently selected
- "End Turn" button — only enabled when the placement is legal
- Show: current scores, tiles remaining in bag, whose turn it is, last battle result (briefly)
- Battle resolution should pause the game momentarily so players can see what happened — modal or inline highlight, your call

## Build order suggestion

1. Tile bag, hands, basic board rendering — just get tiles drawable on a grid
2. Placement validation (Qwirkle rules, no combat yet)
3. Scoring for placement
4. Turn switching, win condition
5. Battle triggering and resolution
6. Polish: dice animation, battle result display, score breakdown

Get to a playable peaceful-Qwirkle state first, then bolt combat on. Don't build everything in parallel.

## Out of scope for v1

Don't build these — we'll add later if the core is fun:
- Monster tiles, hidden tiles, special abilities
- AI opponent (hotseat only)
- Persistence, accounts, online play
- Animations beyond basic feedback
- Sound
- Mobile-specific layout (desktop browser is the target)

## Notes

- The class triangle modifier is the tuning knob most likely to need adjustment after playtesting. Make it easy to find and change in the code.
- Battle modifier math: with d6 + run length on each side, a +1 edge wins about 58%, +2 wins 67%, +3 wins 75%. That's the intended range. If you find yourself adding modifiers that push beyond ±3 in most cases, flag it.
- The classes have no mechanical differentiation beyond the triangle. That's intentional for v1. Don't add per-class abilities.
- If something in these rules is ambiguous or contradicts itself, pick the simpler interpretation and add a comment noting the call you made. Don't ask me — just build it and we'll adjust.

Build it.