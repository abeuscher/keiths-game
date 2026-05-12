import {
  type GameState,
  type Player,
  type PlacedTile,
  type BattleResult,
  cellKey,
  HAND_SIZE,
  WIN_SCORE,
} from './types';
import { buildBag, shuffle, drawTiles, refillHand } from './bag';
import { validatePlacement } from './validation';
import { scoreLines } from './scoring';
import { detectBattles, resolveBattle, type RollD6, realD6 } from './battle';

export function createInitialState(seed?: () => number): GameState {
  const shuffled = shuffle(buildBag(), seed);
  const d1 = drawTiles(shuffled, HAND_SIZE);
  const d2 = drawTiles(d1.bag, HAND_SIZE);
  return {
    board: new Map(),
    bag: d2.bag,
    hands: { 1: d1.drawn, 2: d2.drawn },
    scores: { 1: 0, 2: 0 },
    current: 1,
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
}

export type Action =
  | { type: 'SELECT_TILE'; tileId: string | null }
  | { type: 'PLACE_PENDING'; r: number; c: number }
  | { type: 'UNPLACE_PENDING'; r: number; c: number }
  | { type: 'END_TURN'; rng?: RollD6 }
  | { type: 'DISMISS_BATTLE' }
  | { type: 'RESET'; state?: GameState };

function checkGameOver(
  scores: Record<Player, number>,
  hands: Record<Player, unknown[]>,
  bag: unknown[],
): { gameOver: boolean; winner: Player | null } {
  if (scores[1] >= WIN_SCORE || scores[2] >= WIN_SCORE) {
    const winner: Player = scores[1] >= scores[2] ? 1 : 2;
    return { gameOver: true, winner };
  }
  if (bag.length === 0 && hands[1].length === 0 && hands[2].length === 0) {
    const winner: Player | null =
      scores[1] > scores[2] ? 1 : scores[2] > scores[1] ? 2 : null;
    return { gameOver: true, winner };
  }
  return { gameOver: false, winner: null };
}

export function reducer(state: GameState, action: Action): GameState {
  // Allow battle dismissal even when the winning turn ends the game so the
  // player can step from the battle modal to the game-over modal.
  if (state.gameOver && action.type !== 'RESET' && action.type !== 'DISMISS_BATTLE')
    return state;

  switch (action.type) {
    case 'RESET':
      return action.state ?? createInitialState();

    case 'SELECT_TILE': {
      if (state.activeBattle) return state;
      return { ...state, selectedTileId: action.tileId };
    }

    case 'PLACE_PENDING': {
      if (state.activeBattle) return state;
      if (!state.selectedTileId) return state;
      const k = cellKey(action.r, action.c);
      if (state.board.has(k)) return state;
      if (state.pending.some(p => cellKey(p.r, p.c) === k)) return state;
      const hand = state.hands[state.current];
      const tile = hand.find(t => t.id === state.selectedTileId);
      if (!tile) return state;
      const nextHand = hand.filter(t => t.id !== tile.id);
      return {
        ...state,
        hands: { ...state.hands, [state.current]: nextHand },
        pending: [...state.pending, { tile, r: action.r, c: action.c }],
        selectedTileId: null,
        message: null,
      };
    }

    case 'UNPLACE_PENDING': {
      if (state.activeBattle) return state;
      const idx = state.pending.findIndex(p => p.r === action.r && p.c === action.c);
      if (idx < 0) return state;
      const p = state.pending[idx];
      const nextPending = state.pending.filter((_, i) => i !== idx);
      return {
        ...state,
        pending: nextPending,
        hands: { ...state.hands, [state.current]: [...state.hands[state.current], p.tile] },
        message: null,
      };
    }

    case 'END_TURN': {
      if (state.activeBattle) return state;
      const valid = validatePlacement(state.board, state.pending);
      if (!valid.ok) {
        return { ...state, message: valid.reason ?? 'Invalid placement' };
      }
      const me: Player = state.current;
      const opp: Player = me === 1 ? 2 : 1;

      let board = new Map(state.board);
      for (const p of state.pending) {
        const placed: PlacedTile = { ...p.tile, owner: me };
        board.set(cellKey(p.r, p.c), placed);
      }

      const { total: placementScore } = scoreLines(valid.lines!, state.pending);
      let scores = { ...state.scores, [me]: state.scores[me] + placementScore } as Record<Player, number>;

      const setups = detectBattles(state.board, state.pending, me);
      const rng = action.rng ?? realD6;
      const battleResults: BattleResult[] = [];
      for (const setup of setups) {
        if (!board.has(cellKey(setup.defenderTile.r, setup.defenderTile.c))) continue;
        if (!board.has(cellKey(setup.attackerTile.r, setup.attackerTile.c))) continue;
        const result = resolveBattle(setup, {
          board,
          pending: state.pending,
          attackerPlayer: me,
          defenderPlayer: opp,
          rng,
        });
        const captured = new Map(board);
        for (const cap of result.capturedTiles) {
          captured.delete(cellKey(cap.r, cap.c));
        }
        board = captured;
        if (result.outcome === 'attacker') {
          scores = { ...scores, [me]: scores[me] + result.capturedPoints };
        } else if (result.outcome === 'defender') {
          scores = { ...scores, [opp]: scores[opp] + result.capturedPoints };
        }
        battleResults.push(result);
      }

      const { hand: refilled, bag: nextBag } = refillHand(state.hands[me], state.bag);

      const handsAfter: Record<Player, unknown[]> = {
        1: me === 1 ? refilled : state.hands[1],
        2: me === 2 ? refilled : state.hands[2],
      };
      const { gameOver, winner } = checkGameOver(scores, handsAfter, nextBag);

      const activeBattle = battleResults.length > 0 ? battleResults[0] : null;
      const queue = battleResults.slice(1);

      return {
        ...state,
        board,
        bag: nextBag,
        hands: { ...state.hands, [me]: refilled },
        scores,
        pending: [],
        selectedTileId: null,
        current: activeBattle ? me : opp,
        turnCount: state.turnCount + 1,
        lastBattle: battleResults[battleResults.length - 1] ?? null,
        activeBattle,
        pendingBattles: queue,
        winner,
        gameOver,
        message: gameOver
          ? winner
            ? `Player ${winner} wins!`
            : 'Game over — tied'
          : placementScore > 0
            ? `+${placementScore} points`
            : null,
      };
    }

    case 'DISMISS_BATTLE': {
      if (!state.activeBattle) return state;
      if (state.pendingBattles.length > 0) {
        const [next, ...rest] = state.pendingBattles;
        return { ...state, activeBattle: next, pendingBattles: rest };
      }
      const me = state.current;
      const opp: Player = me === 1 ? 2 : 1;
      return {
        ...state,
        activeBattle: null,
        current: state.gameOver ? state.current : opp,
      };
    }
  }
}
