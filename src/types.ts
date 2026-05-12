export type TileClass = 'W' | 'F' | 'A' | 'C' | 'R' | 'K';
export type TileColor = 'red' | 'orange' | 'yellow' | 'green' | 'blue' | 'purple';
export type Player = 1 | 2;

export const CLASSES: TileClass[] = ['W', 'F', 'A', 'C', 'R', 'K'];
export const COLORS: TileColor[] = ['red', 'orange', 'yellow', 'green', 'blue', 'purple'];

export const CLASS_NAMES: Record<TileClass, string> = {
  W: 'Wizard',
  F: 'Fighter',
  A: 'Archer',
  C: 'Cleric',
  R: 'Rogue',
  K: 'Knight',
};

export interface Tile {
  id: string;
  cls: TileClass;
  color: TileColor;
}

export interface PlacedTile extends Tile {
  owner: Player;
}

export interface Pending {
  tile: Tile;
  r: number;
  c: number;
}

export interface BattleResult {
  attackerPlayer: Player;
  defenderPlayer: Player;
  attackerRunLen: number;
  defenderLineLen: number;
  attackerDie: number;
  defenderDie: number;
  triangleMod: number; // +N to attacker side; negative means defender favored
  attackerTotal: number;
  defenderTotal: number;
  attackerClass: TileClass;
  defenderClass: TileClass;
  outcome: 'attacker' | 'defender' | 'tie';
  capturedTiles: { r: number; c: number }[];
  capturedPoints: number;
}

export interface GameState {
  board: Map<string, PlacedTile>;
  bag: Tile[];
  hands: Record<Player, Tile[]>;
  scores: Record<Player, number>;
  current: Player;
  pending: Pending[];
  selectedTileId: string | null;
  turnCount: number;
  lastBattle: BattleResult | null;
  pendingBattles: BattleResult[];
  activeBattle: BattleResult | null;
  winner: Player | null;
  gameOver: boolean;
  message: string | null;
}

export interface BattleSetup {
  attackerTile: { r: number; c: number };
  defenderTile: { r: number; c: number };
  axis: 'h' | 'v';
  direction: 1 | -1; // direction from attacker toward defender along the axis
}

export const BOARD_SIZE = 20;
export const CENTER = 10;
export const HAND_SIZE = 6;
export const WIN_SCORE = 100;

export const cellKey = (r: number, c: number) => `${r},${c}`;
