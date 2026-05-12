import {
  type BattleResult,
  type BattleSetup,
  type PlacedTile,
  type Player,
  type Pending,
  type TileClass,
  cellKey,
} from './types';

// =============================================================================
// CLASS TRIANGLE — the main tuning knob.
// Wizard beats Archer beats Fighter beats Wizard (+1 to favored side).
// Cleric beats Rogue beats Knight beats Cleric (+1 to favored side).
// Cross-triangle matchups: no modifier.
// To tune balance, edit BEATS or TRIANGLE_BONUS below.
// =============================================================================
export const TRIANGLE_BONUS = 1;
const BEATS: Record<TileClass, TileClass> = {
  W: 'A', // Wizard beats Archer
  A: 'F', // Archer beats Fighter
  F: 'W', // Fighter beats Wizard
  C: 'R', // Cleric beats Rogue
  R: 'K', // Rogue beats Knight
  K: 'C', // Knight beats Cleric
};
export function triangleModifier(attacker: TileClass, defender: TileClass): number {
  if (BEATS[attacker] === defender) return TRIANGLE_BONUS;
  if (BEATS[defender] === attacker) return -TRIANGLE_BONUS;
  return 0;
}

/** A dice-roll function injected for testability. Returns an int 1..6. */
export type RollD6 = () => number;
export const realD6: RollD6 = () => 1 + Math.floor(Math.random() * 6);

/**
 * Compute battle setups for a turn: for every pending tile, look at its four
 * orthogonal neighbors; an enemy-owned neighbor triggers a battle along that
 * axis in the direction toward the enemy.
 *
 * Battles are deduped by (defender tile coord, axis), so a longer attacking run
 * abutting the same defender line only triggers one battle.
 */
export function detectBattles(
  board: Map<string, PlacedTile>,
  pending: Pending[],
  attackerPlayer: Player,
): BattleSetup[] {
  const setups: BattleSetup[] = [];
  const seen = new Set<string>();
  for (const p of pending) {
    const neighbors: { dr: number; dc: number; axis: 'h' | 'v'; dir: 1 | -1 }[] = [
      { dr: -1, dc: 0, axis: 'v', dir: -1 },
      { dr: 1, dc: 0, axis: 'v', dir: 1 },
      { dr: 0, dc: -1, axis: 'h', dir: -1 },
      { dr: 0, dc: 1, axis: 'h', dir: 1 },
    ];
    for (const n of neighbors) {
      const nr = p.r + n.dr;
      const nc = p.c + n.dc;
      const occupant = board.get(cellKey(nr, nc));
      if (!occupant) continue;
      if (occupant.owner === attackerPlayer) continue;
      const key = `${nr},${nc}:${n.axis}`;
      if (seen.has(key)) continue;
      seen.add(key);
      setups.push({
        attackerTile: { r: p.r, c: p.c },
        defenderTile: { r: nr, c: nc },
        axis: n.axis,
        direction: n.dir,
      });
    }
  }
  return setups;
}

function runLength(
  start: { r: number; c: number },
  axis: 'h' | 'v',
  dir: 1 | -1,
  predicate: (r: number, c: number) => boolean,
): number {
  const stepR = axis === 'v' ? dir : 0;
  const stepC = axis === 'h' ? dir : 0;
  let len = 0;
  let r = start.r;
  let c = start.c;
  while (predicate(r, c)) {
    len++;
    r += stepR;
    c += stepC;
  }
  return len;
}

export interface ResolveContext {
  board: Map<string, PlacedTile>;
  pending: Pending[];
  attackerPlayer: Player;
  defenderPlayer: Player;
  rng: RollD6;
}

export function resolveBattle(setup: BattleSetup, ctx: ResolveContext): BattleResult {
  const { board, pending, attackerPlayer, defenderPlayer, rng } = ctx;

  // Attacker run: how many of the attacker's pending tiles run from the
  // attacker tile back AWAY from the defender (i.e., opposite direction).
  // This represents the newly-placed run abutting the defender's line.
  const oppDir: 1 | -1 = setup.direction === 1 ? -1 : 1;
  const pendingSet = new Set(pending.map(p => cellKey(p.r, p.c)));
  // Walk from attacker tile back through pending tiles
  const attackerRunLen = runLength(setup.attackerTile, setup.axis, oppDir, (r, c) =>
    pendingSet.has(cellKey(r, c)),
  );

  // Defender line: contiguous enemy-owned tiles starting at defender tile,
  // walking in the direction away from the attacker.
  const defenderLineLen = runLength(setup.defenderTile, setup.axis, setup.direction, (r, c) => {
    const t = board.get(cellKey(r, c));
    return !!t && t.owner === defenderPlayer;
  });

  const attackerTile = pending.find(
    p => p.r === setup.attackerTile.r && p.c === setup.attackerTile.c,
  )!.tile;
  const defenderTile = board.get(cellKey(setup.defenderTile.r, setup.defenderTile.c))!;

  const attackerDie = rng();
  const defenderDie = rng();
  const triangleMod = triangleModifier(attackerTile.cls, defenderTile.cls);
  const attackerTotal = attackerDie + attackerRunLen + Math.max(0, triangleMod);
  const defenderTotal = defenderDie + defenderLineLen + Math.max(0, -triangleMod);

  // When two lines converge at a single point, only the losing tile at the
  // collision point is captured (not the entire losing line). The capturedPoints
  // value is simply the number of tiles captured (1).
  let outcome: 'attacker' | 'defender' | 'tie';
  let capturedTiles: { r: number; c: number }[] = [];
  let capturedPoints = 0;
  if (attackerTotal > defenderTotal) {
    outcome = 'attacker';
    capturedTiles = [{ r: setup.defenderTile.r, c: setup.defenderTile.c }];
    capturedPoints = 1;
  } else if (defenderTotal > attackerTotal) {
    outcome = 'defender';
    capturedTiles = [{ r: setup.attackerTile.r, c: setup.attackerTile.c }];
    capturedPoints = 1;
  } else {
    outcome = 'tie';
  }

  return {
    attackerPlayer,
    defenderPlayer,
    attackerRunLen,
    defenderLineLen,
    attackerDie,
    defenderDie,
    triangleMod,
    attackerTotal,
    defenderTotal,
    attackerClass: attackerTile.cls,
    defenderClass: defenderTile.cls,
    outcome,
    capturedTiles,
    capturedPoints,
  };
}
