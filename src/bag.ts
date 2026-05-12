import { CLASSES, COLORS, type Tile, HAND_SIZE } from './types';

let nextTileId = 0;
const freshTileId = () => `t${nextTileId++}`;

export function buildBag(): Tile[] {
  const bag: Tile[] = [];
  for (let copy = 0; copy < 3; copy++) {
    for (const cls of CLASSES) {
      for (const color of COLORS) {
        bag.push({ id: freshTileId(), cls, color });
      }
    }
  }
  return bag;
}

export function shuffle<T>(arr: T[], rng: () => number = Math.random): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function drawTiles(bag: Tile[], n: number): { drawn: Tile[]; bag: Tile[] } {
  const drawn = bag.slice(0, n);
  return { drawn, bag: bag.slice(drawn.length) };
}

export function refillHand(hand: Tile[], bag: Tile[]): { hand: Tile[]; bag: Tile[] } {
  const need = Math.max(0, HAND_SIZE - hand.length);
  const { drawn, bag: nextBag } = drawTiles(bag, need);
  return { hand: [...hand, ...drawn], bag: nextBag };
}
