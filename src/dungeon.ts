// Hand-made chunks, the seeded room generator, and the checker that proves a way through.
import { TUNING as T } from './tuning.ts';

export type RoomType = 'safe' | 'treasure' | 'cursed';
export const ROOM_TYPES: RoomType[] = ['safe', 'treasure', 'cursed'];
export type Rand = () => number;

export function mulberry32(seed: number): Rand {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <V>(rand: Rand, list: readonly V[]) => list[Math.floor(rand() * list.length)];

export function shuffle<V>(rand: Rand, list: V[]) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export interface Chunk { rows: string[]; tags: RoomType[] }

// `.` empty, `o` coin, `L` low (jump), `H` high (slide), `W` wall (avoid). addZombies() adds `Z` (jump or slide).
// Safe chunks carry 1 coin cell and the others 4, which gives the coin rates in the GDD.
export const CHUNKS: Chunk[] = [
  { tags: ['safe'], rows: ['...', 'LLL', '.o.', '...'] },
  { tags: ['safe'], rows: ['W.o', '...', 'HHH', '...'] },
  { tags: ['safe'], rows: ['...', 'LW.', '...', 'oHW'] },
  { tags: ['safe'], rows: ['H.W', '.o.', 'WLL', '..H'] },
  { tags: ['cursed'], rows: ['oo.', 'LHW', '.oo', 'W.L'] },
  { tags: ['cursed', 'treasure'], rows: ['WoL', 'HWL', 'oo.', 'LoW'] },
  { tags: ['cursed', 'treasure'], rows: ['oWo', 'LHL', 'oo.', 'WLH'] },
  { tags: ['cursed', 'treasure'], rows: ['LoW', '..o', 'WLo', 'HWo'] },
  { tags: ['cursed', 'treasure'], rows: ['WoH', 'LWo', 'HLW', 'oWo'] },
  { tags: ['cursed', 'treasure'], rows: ['oLo', 'oWH', 'LHL', 'Wo.'] },
];
const FALLBACK = ['...', '...', '...', '...'];

export const isBlocked = (row: string) => /[LHW]/.test(row);
const mirror = (row: string) => [...row].reverse().join('');

/** What to do for one row: be in `lane`, pressing `press` just before it if set. */
export interface PathStep { lane: number; press: 'up' | 'down' | null }

/**
 * Finds a way through `rows` from `lane`, or null. Tracks (row, lane, slide left).
 * Deliberately stricter than the game: at most one lane change per row.
 * `everyZombie` only accepts a way that smashes them all; `rand` shuffles which way is found first.
 */
export function findPath(rows: readonly string[], gap: number, longSlide: boolean, lane: number, everyZombie = false, rand?: Rand): PathStep[] | null {
  const slideTime = longSlide ? T.longSlideTime : T.slideTime;
  const failed = new Set<string>();
  const search = (i: number, from: number, slide: number): PathStep[] | null => {
    if (i === rows.length) return [];
    const key = `${i},${from},${slide.toFixed(3)}`;
    if (failed.has(key)) return null;
    for (const to of rand ? shuffle(rand, [from, from - 1, from + 1]) : [from, from - 1, from + 1]) {
      if (to < 0 || to > 2) continue;
      const cell = rows[i][to];
      if (everyZombie && cell !== 'Z' && rows[i].includes('Z')) continue;
      let left = Math.max(0, slide - gap), press: PathStep['press'] = null;
      if (cell === 'W') continue;
      // A long slide cannot be cancelled, so it must be over before a jump is pressed.
      const canJump = !longSlide || slide <= gap - T.pressLead - T.pressMargin;
      if (cell === 'L' && !canJump) continue;
      // A zombie met during a slide needs no press. Otherwise a jump leaves the next row freer than a slide.
      if (cell === 'L' || (cell === 'Z' && left === 0 && canJump)) { press = 'up'; left = 0; }
      else if (cell === 'H' || (cell === 'Z' && left === 0)) { press = 'down'; left = slideTime - T.pressLead; }
      const rest = search(i + 1, to, left);
      if (rest) return [{ lane: to, press }, ...rest];
    }
    failed.add(key);
    return null;
  };
  return search(0, lane, 0);
}

/** Every start lane works, both for the whole room and from every chunk seam onwards. */
export function isPassable(rows: readonly string[], gap: number, longSlide: boolean) {
  for (let i = 0; i < rows.length; i += 4) {
    const rest = rows.slice(i);
    for (let lane = 0; lane < 3; lane++) if (!findPath(rest, gap, longSlide, lane)) return false;
  }
  return true;
}

export function obstacleRows(type: RoomType, extraDensity = 0, chunks = T.chunksPerRoom) {
  const total = chunks * 4;
  if (!extraDensity) return Math.round(T.density[type] * total);
  return Math.min(Math.round((T.density[type] + extraDensity) * total), Math.floor(T.maxDensity * total));
}

/** Picks chunks at random while keeping the exact number of obstacle rows reachable. */
function draw(rand: Rand, type: RoomType, target: number, chunks: number) {
  const pool = CHUNKS.filter(c => c.tags.includes(type)).map(c => ({ c, n: c.rows.filter(isBlocked).length }));
  const min = Math.min(...pool.map(p => p.n)), max = Math.max(...pool.map(p => p.n));
  const rows: string[] = [];
  let last: Chunk | null = null;
  for (let left = chunks - 1; left >= 0; left--) {
    const fits = pool.filter(p => target - p.n >= min * left && target - p.n <= max * left);
    const fresh = fits.filter(p => p.c !== last);
    const { c, n } = pick(rand, fresh.length ? fresh : fits);
    last = c;
    target -= n;
    rows.push(...(rand() < 0.5 ? c.rows.map(mirror) : c.rows));
  }
  return rows;
}

export function generateRoom(rand: Rand, type: RoomType, gap: number, longSlide: boolean, extraDensity = 0, chunks = T.chunksPerRoom) {
  const target = obstacleRows(type, extraDensity, chunks);
  for (let attempt = 1; attempt <= T.maxAttempts; attempt++) {
    const rows = draw(rand, type, target, chunks);
    if (isPassable(rows, gap, longSlide)) return { rows, attempt, fallback: false };
  }
  return { rows: Array.from({ length: chunks }, () => FALLBACK).flat(), attempt: T.maxAttempts, fallback: true };
}

/**
 * Stands `count` zombies on one random way through the room, so a perfect chain is always possible.
 * `greet` puts the first one in the middle of the first empty row, where a new player meets it at once.
 */
export function addZombies(rand: Rand, rows: readonly string[], gap: number, longSlide: boolean, lane: number, count: number, greet = false) {
  let out = [...rows];
  const first = greet ? out.indexOf('...') : -1;
  if (first >= 0) { out[first] = '.Z.'; count--; }
  const path = findPath(out, gap, longSlide, lane, true, rand) ?? [];
  // Empty cells first, then the hurdles on the way (a zombie replaces them), then coins.
  const rank: Record<string, number> = { '.': 0, L: 1, H: 1, o: 2 };
  const spots = path.map((p, i) => ({ i, lane: p.lane, order: rank[out[i][p.lane]] + rand() }))
    .filter(p => p.i > first).sort((a, b) => a.order - b.order);
  for (const { i, lane: at } of spots) {
    if (count <= 0) break;
    const next = out.map((row, k) => k === i ? row.slice(0, at) + 'Z' + row.slice(at + 1) : row);
    if (isPassable(next, gap, longSlide) && findPath(next, gap, longSlide, lane, true)) { out = next; count--; }
  }
  return out;
}
