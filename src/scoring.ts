import type { Line } from './validation';
import type { Pending } from './types';

export interface LineScore {
  axis: 'h' | 'v' | 'solo';
  length: number;
  bonus: number;
  points: number;
}

/**
 * Score placement: 1 pt per tile in every line of length >= 2 created or
 * extended. A line of exactly 6 awards an additional +6 "Clash!" bonus.
 *
 * Each pending tile that participates in NO line of length 2+ in either axis
 * scores 1 point on its own (the lonely-tile case, e.g. the very first tile of
 * the game on the center).
 */
export function scoreLines(lines: Line[], pending: Pending[]): { total: number; breakdown: LineScore[] } {
  const breakdown: LineScore[] = lines.map(line => {
    const len = line.cells.length;
    const bonus = len === 6 ? 6 : 0;
    return { axis: line.axis, length: len, bonus, points: len + bonus };
  });

  // pending tiles not in any returned line score 1 each (lonely placements)
  const inLine = new Set<string>();
  for (const line of lines) {
    for (const c of line.cells) {
      if (c.pending) inLine.add(`${c.r},${c.c}`);
    }
  }
  for (const p of pending) {
    if (!inLine.has(`${p.r},${p.c}`)) {
      breakdown.push({ axis: 'solo', length: 1, bonus: 0, points: 1 });
    }
  }

  const total = breakdown.reduce((s, l) => s + l.points, 0);
  return { total, breakdown };
}
