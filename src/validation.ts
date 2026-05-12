import { type PlacedTile, type Pending, type Tile, cellKey, CENTER, BOARD_SIZE } from './types';

export interface ValidationResult {
  ok: boolean;
  reason?: string;
  lines?: Line[]; // every distinct line touched by the placement
}

export interface Line {
  axis: 'h' | 'v';
  cells: { r: number; c: number; tile: Tile | PlacedTile; pending: boolean }[];
}

/**
 * Validate a Qwirkle line: 1..6 tiles, all distinct (id-or-(cls,color)),
 * and either all same class with distinct colors, or all same color with
 * distinct classes.
 */
export function isValidLine(tiles: (Tile | PlacedTile)[]): boolean {
  if (tiles.length < 1 || tiles.length > 6) return false;
  const keys = new Set(tiles.map(t => `${t.cls}-${t.color}`));
  if (keys.size !== tiles.length) return false; // no duplicates
  const allSameClass = tiles.every(t => t.cls === tiles[0].cls);
  const allSameColor = tiles.every(t => t.color === tiles[0].color);
  if (allSameClass) {
    // distinct colors required (guaranteed since no dup keys + all same class)
    return new Set(tiles.map(t => t.color)).size === tiles.length;
  }
  if (allSameColor) {
    return new Set(tiles.map(t => t.cls)).size === tiles.length;
  }
  return false;
}

function tileAt(
  r: number,
  c: number,
  board: Map<string, PlacedTile>,
  pendingMap: Map<string, Pending>,
): { tile: Tile | PlacedTile; pending: boolean } | null {
  const k = cellKey(r, c);
  const pending = pendingMap.get(k);
  if (pending) return { tile: pending.tile, pending: true };
  const placed = board.get(k);
  if (placed) return { tile: placed, pending: false };
  return null;
}

/** Extract a maximal contiguous line through (r,c) along axis. */
function extractLine(
  r: number,
  c: number,
  axis: 'h' | 'v',
  board: Map<string, PlacedTile>,
  pendingMap: Map<string, Pending>,
): Line {
  const cells: Line['cells'] = [];
  const stepR = axis === 'v' ? 1 : 0;
  const stepC = axis === 'h' ? 1 : 0;
  // walk back to start
  let sr = r;
  let sc = c;
  while (tileAt(sr - stepR, sc - stepC, board, pendingMap)) {
    sr -= stepR;
    sc -= stepC;
  }
  // walk forward
  let cr = sr;
  let cc = sc;
  let entry = tileAt(cr, cc, board, pendingMap);
  while (entry) {
    cells.push({ r: cr, c: cc, tile: entry.tile, pending: entry.pending });
    cr += stepR;
    cc += stepC;
    entry = tileAt(cr, cc, board, pendingMap);
  }
  return { axis, cells };
}

export function validatePlacement(
  board: Map<string, PlacedTile>,
  pending: Pending[],
): ValidationResult {
  if (pending.length === 0) return { ok: false, reason: 'No tiles placed' };

  // bounds + no overlap with existing or each other
  const pendingMap = new Map<string, Pending>();
  for (const p of pending) {
    if (p.r < 0 || p.r >= BOARD_SIZE || p.c < 0 || p.c >= BOARD_SIZE) {
      return { ok: false, reason: 'Tile placed off the board' };
    }
    const k = cellKey(p.r, p.c);
    if (board.has(k)) return { ok: false, reason: 'Cell already occupied' };
    if (pendingMap.has(k)) return { ok: false, reason: 'Two tiles in same cell' };
    pendingMap.set(k, p);
  }

  // all pending share a single row OR a single column
  const rows = new Set(pending.map(p => p.r));
  const cols = new Set(pending.map(p => p.c));
  if (rows.size > 1 && cols.size > 1) {
    return { ok: false, reason: 'All placed tiles must share a row or column' };
  }
  const axis: 'h' | 'v' = rows.size === 1 ? 'h' : 'v';

  // first turn requires center; subsequent turns require adjacency to existing tile
  if (board.size === 0) {
    if (!pendingMap.has(cellKey(CENTER, CENTER))) {
      return { ok: false, reason: 'First placement must cover the center' };
    }
  } else {
    let touchesExisting = false;
    for (const p of pending) {
      const neighbors = [
        [p.r - 1, p.c],
        [p.r + 1, p.c],
        [p.r, p.c - 1],
        [p.r, p.c + 1],
      ] as const;
      for (const [nr, nc] of neighbors) {
        if (board.has(cellKey(nr, nc))) {
          touchesExisting = true;
          break;
        }
      }
      if (touchesExisting) break;
    }
    if (!touchesExisting) {
      return { ok: false, reason: 'Placement must connect to existing tiles' };
    }
  }

  // pending tiles must be contiguous along their shared axis (gaps may be filled
  // by existing board tiles, but not by empty cells)
  if (pending.length > 1) {
    const sorted = [...pending].sort((a, b) => (axis === 'h' ? a.c - b.c : a.r - b.r));
    for (let i = 0; i < sorted.length - 1; i++) {
      const a = sorted[i];
      const b = sorted[i + 1];
      const step = axis === 'h' ? 1 : 1;
      const diff = axis === 'h' ? b.c - a.c : b.r - a.r;
      for (let k = step; k < diff; k++) {
        const gr = axis === 'h' ? a.r : a.r + k;
        const gc = axis === 'h' ? a.c + k : a.c;
        if (!tileAt(gr, gc, board, pendingMap)) {
          return { ok: false, reason: 'Gap between placed tiles' };
        }
      }
    }
  }

  // collect every distinct line touched by pending tiles in both directions
  const seen = new Set<string>();
  const lines: Line[] = [];
  for (const p of pending) {
    for (const a of ['h', 'v'] as const) {
      const line = extractLine(p.r, p.c, a, board, pendingMap);
      if (line.cells.length === 0) continue;
      const first = line.cells[0];
      const key = `${a}:${first.r},${first.c}:${line.cells.length}`;
      if (seen.has(key)) continue;
      seen.add(key);
      // only consider lines of length >= 2 that contain at least one pending tile.
      // single-tile lonely placements score separately (one point per truly
      // isolated pending tile), not as both an H and a V length-1 line.
      const hasPending = line.cells.some(c => c.pending);
      if (!hasPending) continue;
      if (line.cells.length < 2) continue;
      lines.push(line);
      if (!isValidLine(line.cells.map(c => c.tile))) {
        return { ok: false, reason: 'Invalid line formed' };
      }
    }
  }

  return { ok: true, lines };
}
