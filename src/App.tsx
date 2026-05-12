import { useEffect, useReducer, useMemo, useRef, useState } from 'react';
import {
  BOARD_SIZE,
  CENTER,
  CLASS_NAMES,
  cellKey,
  type GameState,
  type Player,
  type Tile,
  type PlacedTile,
} from './types';
import { reducer, createInitialState } from './game';
import { validatePlacement } from './validation';
import './App.css';

declare global {
  interface Window {
    __clash?: {
      getState: () => GameState;
      setState: (s: GameState) => void;
      seed: (patch: Partial<GameState>) => void;
      dispatch: (action: unknown) => void;
    };
  }
}

function TileView({
  tile,
  owner,
  selected,
  pending,
  onClick,
  testid,
}: {
  tile: Tile;
  owner?: Player | null;
  selected?: boolean;
  pending?: boolean;
  onClick?: () => void;
  testid?: string;
}) {
  const cls = [
    'tile',
    `tile-${tile.color}`,
    owner === 1 ? 'owner-1' : owner === 2 ? 'owner-2' : '',
    selected ? 'selected' : '',
    pending ? 'pending' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <div
      className={cls}
      onClick={onClick}
      data-testid={testid}
      title={`${CLASS_NAMES[tile.cls]} (${tile.color})`}
    >
      <div className="tile-glyph">{tile.cls}</div>
    </div>
  );
}

function RulesModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-bg" data-testid="rules-modal" onClick={onClose}>
      <div className="modal rules-modal" onClick={e => e.stopPropagation()}>
        <h2>How to play Clash</h2>
        <section className="rules-section">
          <h3>The tiles</h3>
          <p>
            108 tiles total: six classes (Wizard, Fighter, Archer, Cleric, Rogue, Knight) × six
            colors (Red, Orange, Yellow, Green, Blue, Purple) × three copies. Each player starts
            with a hand of six tiles and refills back to six at the end of every turn.
          </p>
        </section>
        <section className="rules-section">
          <h3>Placing tiles (Qwirkle rules)</h3>
          <ul>
            <li>The first player must place at least one tile on the center cell (the ✦).</li>
            <li>
              On every turn you place one or more tiles in a <b>single straight line</b> — all in
              the same row, or all in the same column.
            </li>
            <li>
              Gaps inside your placement must be filled by existing tiles. From the second turn
              on, at least one of your new tiles must touch an existing tile.
            </li>
            <li>
              Every line (horizontal AND vertical) that contains one of your new tiles must be a{' '}
              <b>valid line</b>: up to six tiles long, no duplicates, and either{' '}
              <b>all the same class with distinct colors</b> or{' '}
              <b>all the same color with distinct classes</b>.
            </li>
          </ul>
        </section>
        <section className="rules-section">
          <h3>Scoring placements</h3>
          <ul>
            <li>1 point per tile in every line of length 2+ that your placement created or extended.</li>
            <li>
              A single isolated tile (no neighbors on either axis) scores 1 — that's how the very
              first tile of the game scores.
            </li>
            <li>
              Completing a full line of six earns an extra <b>+6 bonus</b> ("Clash!").
            </li>
          </ul>
        </section>
        <section className="rules-section">
          <h3>Battles</h3>
          <p>
            When you place a tile next to one of your opponent's tiles, a battle triggers along
            that axis.
          </p>
          <ul>
            <li>
              <b>Attacker:</b> rolls 1d6 and adds the length of their newly-placed run abutting the
              defender's line.
            </li>
            <li>
              <b>Defender:</b> rolls 1d6 and adds the length of their existing line being attacked.
            </li>
            <li>
              <b>Class triangle</b> (+1 to the favored side; cross-triangle = no modifier):
              <div className="triangle-diagram">
                Wizard ▶ Archer ▶ Fighter ▶ Wizard
                <br />
                Cleric ▶ Rogue ▶ Knight ▶ Cleric
              </div>
              The class at the point of collision is used for the modifier.
            </li>
            <li>
              Higher total wins. The <b>single losing tile at the collision point</b> is captured
              and removed from the board — the winner gains 1 point per captured tile. The rest of
              the losing line stays where it is.
            </li>
            <li>Tie: no effect, both lines remain.</li>
          </ul>
        </section>
        <section className="rules-section">
          <h3>Winning</h3>
          <p>
            First player to <b>100 points</b> wins. If the bag empties and neither player can play,
            whoever has the higher score wins.
          </p>
        </section>
        <button onClick={onClose} data-testid="btn-close-rules">
          Close
        </button>
      </div>
    </div>
  );
}

function App() {
  const [state, dispatch] = useReducer(reducer, undefined, () => createInitialState());
  const [diceAnim, setDiceAnim] = useState<{ a: number; d: number } | null>(null);
  const [showRules, setShowRules] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Center the board on first mount.
  useEffect(() => {
    if (!scrollRef.current) return;
    const el = scrollRef.current;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = (el.scrollHeight - el.clientHeight) / 2;
  }, []);

  // Test hook for Playwright / deterministic seeding.
  useEffect(() => {
    window.__clash = {
      getState: () => state,
      setState: (s: GameState) => dispatch({ type: 'RESET', state: s }),
      seed: (patch: Partial<GameState>) =>
        dispatch({
          type: 'RESET',
          state: { ...createInitialState(), ...patch } as GameState,
        }),
      dispatch: (action: unknown) => dispatch(action as never),
    };
  }, [state]);

  // Dice flicker while modal is up.
  useEffect(() => {
    if (!state.activeBattle) {
      setDiceAnim(null);
      return;
    }
    const start = Date.now();
    let raf = 0;
    const step = () => {
      const elapsed = Date.now() - start;
      if (elapsed < 400) {
        setDiceAnim({
          a: 1 + Math.floor(Math.random() * 6),
          d: 1 + Math.floor(Math.random() * 6),
        });
        raf = requestAnimationFrame(step);
      } else {
        setDiceAnim(null);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [state.activeBattle]);

  const placement = useMemo(
    () => validatePlacement(state.board, state.pending),
    [state.board, state.pending],
  );
  const canEndTurn = placement.ok && !state.activeBattle && !state.gameOver;

  // Render the full 20x20 board so every cell is always reachable. The board
  // wrapper is scrollable so it doesn't overwhelm small displays.
  const minR = 0;
  const maxR = BOARD_SIZE - 1;
  const minC = 0;
  const maxC = BOARD_SIZE - 1;

  const cells: React.ReactNode[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const k = cellKey(r, c);
      const placed: PlacedTile | undefined = state.board.get(k);
      const pendingTile = state.pending.find(p => p.r === r && p.c === c);
      const isCenter = r === CENTER && c === CENTER;
      const empty = !placed && !pendingTile;
      cells.push(
        <div
          key={k}
          className={`cell${isCenter ? ' center' : ''}${empty ? ' empty' : ''}`}
          data-testid={`cell-${r}-${c}`}
          onClick={() => {
            if (empty && state.selectedTileId) {
              dispatch({ type: 'PLACE_PENDING', r, c });
            } else if (pendingTile) {
              dispatch({ type: 'UNPLACE_PENDING', r, c });
            }
          }}
          style={{ gridRow: r - minR + 1, gridColumn: c - minC + 1 }}
        >
          {placed && <TileView tile={placed} owner={placed.owner} />}
          {pendingTile && <TileView tile={pendingTile.tile} owner={state.current} pending />}
        </div>,
      );
    }
  }

  const renderHand = (player: Player) => {
    const active = player === state.current;
    return (
      <div
        className={`hand player-${player}${active ? ' active' : ' inactive'}`}
        data-testid={`hand-${player}`}
      >
        <div className="hand-label">
          Player {player} {active ? '(your turn)' : ''} — Score:{' '}
          <b data-testid={`score-${player}`}>{state.scores[player]}</b>
        </div>
        <div className="hand-tiles">
          {state.hands[player].map(tile => (
            <TileView
              key={tile.id}
              tile={tile}
              owner={player}
              selected={active && state.selectedTileId === tile.id}
              testid={`hand-tile-${tile.id}`}
              onClick={() => {
                if (!active) return;
                dispatch({
                  type: 'SELECT_TILE',
                  tileId: state.selectedTileId === tile.id ? null : tile.id,
                });
              }}
            />
          ))}
        </div>
      </div>
    );
  };

  const ab = state.activeBattle;

  return (
    <div className="app">
      <header className="hud">
        <div>
          <b>Clash</b> — Turn {state.turnCount} · Player {state.current}'s move
        </div>
        <div>
          Bag: <span data-testid="bag-count">{state.bag.length}</span>
        </div>
        <div>
          P1: <b data-testid="hud-score-1">{state.scores[1]}</b> · P2:{' '}
          <b data-testid="hud-score-2">{state.scores[2]}</b>
        </div>
        <button
          onClick={() => dispatch({ type: 'RESET' })}
          className="btn-reset"
          data-testid="btn-reset"
        >
          New Game
        </button>
        <button
          onClick={() => setShowRules(true)}
          className="btn-rules"
          data-testid="btn-rules"
        >
          Rules
        </button>
      </header>

      {renderHand(2)}

      <main className="board-wrap">
        <div className="board-scroll" ref={scrollRef}>
          <div
            className="board"
            style={{
              gridTemplateRows: `repeat(${maxR - minR + 1}, 56px)`,
              gridTemplateColumns: `repeat(${maxC - minC + 1}, 56px)`,
            }}
            data-testid="board"
          >
            {cells}
          </div>
        </div>
        <aside className="side">
          {state.message && (
            <div className="message" data-testid="message">
              {state.message}
            </div>
          )}
          {!placement.ok && state.pending.length > 0 && (
            <div className="message warn" data-testid="validation-error">
              {placement.reason}
            </div>
          )}
          <button
            disabled={!canEndTurn}
            onClick={() => dispatch({ type: 'END_TURN' })}
            className="btn-end-turn"
            data-testid="btn-end-turn"
          >
            End Turn
          </button>
          {state.lastBattle && !ab && (
            <div className="last-battle" data-testid="last-battle">
              <h4>Last Battle</h4>
              <div>
                P{state.lastBattle.attackerPlayer} {state.lastBattle.attackerClass} (run{' '}
                {state.lastBattle.attackerRunLen}) vs P{state.lastBattle.defenderPlayer}{' '}
                {state.lastBattle.defenderClass} (line {state.lastBattle.defenderLineLen})
              </div>
              <div>
                Dice: {state.lastBattle.attackerDie} vs {state.lastBattle.defenderDie}, tri{' '}
                {state.lastBattle.triangleMod >= 0
                  ? `+${state.lastBattle.triangleMod}`
                  : state.lastBattle.triangleMod}{' '}
                · Totals {state.lastBattle.attackerTotal} / {state.lastBattle.defenderTotal} →{' '}
                <b>
                  {state.lastBattle.outcome === 'tie'
                    ? 'Tie'
                    : state.lastBattle.outcome === 'attacker'
                      ? `P${state.lastBattle.attackerPlayer} wins`
                      : `P${state.lastBattle.defenderPlayer} wins`}
                </b>
                {state.lastBattle.outcome !== 'tie' && ` (+${state.lastBattle.capturedPoints})`}
              </div>
            </div>
          )}
        </aside>
      </main>

      {renderHand(1)}

      {ab && (
        <div className="modal-bg" data-testid="battle-modal">
          <div className="modal">
            <h2>⚔ Battle!</h2>
            <div className="battle-row">
              <div className="battle-side">
                <h3>Attacker — Player {ab.attackerPlayer}</h3>
                <div>Class: {CLASS_NAMES[ab.attackerClass]}</div>
                <div>Run length: {ab.attackerRunLen}</div>
                <div className="die" data-testid="die-attacker">
                  🎲 {diceAnim ? diceAnim.a : ab.attackerDie}
                </div>
                <div>
                  Total: <b data-testid="total-attacker">{ab.attackerTotal}</b>
                </div>
              </div>
              <div className="battle-side">
                <h3>Defender — Player {ab.defenderPlayer}</h3>
                <div>Class: {CLASS_NAMES[ab.defenderClass]}</div>
                <div>Line length: {ab.defenderLineLen}</div>
                <div className="die" data-testid="die-defender">
                  🎲 {diceAnim ? diceAnim.d : ab.defenderDie}
                </div>
                <div>
                  Total: <b data-testid="total-defender">{ab.defenderTotal}</b>
                </div>
              </div>
            </div>
            <div className="triangle-info">
              Triangle modifier:{' '}
              {ab.triangleMod === 0
                ? 'none (cross-triangle)'
                : ab.triangleMod > 0
                  ? `+${ab.triangleMod} attacker`
                  : `+${-ab.triangleMod} defender`}
            </div>
            <div className="result" data-testid="battle-result">
              {ab.outcome === 'tie'
                ? 'Tie — no effect.'
                : ab.outcome === 'attacker'
                  ? `Player ${ab.attackerPlayer} wins! Captured ${ab.capturedTiles.length} tile(s) for +${ab.capturedPoints} points.`
                  : `Player ${ab.defenderPlayer} wins! Captured ${ab.capturedTiles.length} tile(s) for +${ab.capturedPoints} points.`}
            </div>
            <button
              onClick={() => dispatch({ type: 'DISMISS_BATTLE' })}
              data-testid="btn-dismiss-battle"
              disabled={!!diceAnim}
            >
              Continue
            </button>
          </div>
        </div>
      )}

      {showRules && <RulesModal onClose={() => setShowRules(false)} />}

      {state.gameOver && !ab && (
        <div className="modal-bg" data-testid="game-over-modal">
          <div className="modal">
            <h2>Game Over</h2>
            <p data-testid="game-over-text">
              {state.winner
                ? `Player ${state.winner} wins with ${state.scores[state.winner]} points!`
                : 'Tied game.'}
            </p>
            <button onClick={() => dispatch({ type: 'RESET' })} data-testid="btn-new-game">
              Play Again
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
