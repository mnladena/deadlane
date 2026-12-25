// Hand-made chunks, the seeded room generator, and the checker that proves a way through.
import { darkRows, inked, type Strike } from './bab.ts';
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
export const mirror = (row: string) => [...row].reverse().join('');

/** What to do for one row: be in `lane`, pressing `press` just before it if set. `again`: press it again for a zombie half a row later. */
export interface PathStep { lane: number; press: 'up' | 'down' | null; again?: boolean }

/**
 * Finds a way through `rows` from `lane`, or null. Tracks (row, lane, slide left).
 * Deliberately stricter than the game: at most one lane change per row.
 * `everyZombie` only accepts a way that smashes them all; `rand` shuffles which way is found first;
 * `sliding` is the slide still left one row before the first.
 */
export function findPath(rows: readonly string[], gap: number, longSlide: boolean, lane: number, everyZombie = false, rand?: Rand, sliding = 0): PathStep[] | null {
  const slideTime = longSlide ? T.longSlideTime : T.slideTime;
  const failed = new Set<number>();
  const search = (i: number, from: number, slide: number): PathStep[] | null => {
    if (i === rows.length) return [];
    const key = (i * 3 + from) * 1e4 + Math.round(slide * 1000);
    if (failed.has(key)) return null;
    for (const to of rand ? shuffle(rand, [from, from - 1, from + 1]) : [from, from - 1, from + 1]) {
      if (to < 0 || to > 2) continue;
      const cell = rows[i][to];
      if (everyZombie && cell !== 'Z' && cell !== 'B' && (rows[i].includes('Z') || rows[i].includes('B'))) continue;
      let left = Math.max(0, slide - gap), press: PathStep['press'] = null;
      if (cell === 'W') continue;
      // A long slide cannot be cancelled, so it must be over before a jump is pressed.
      const canJump = !longSlide || slide <= gap - T.pressLead - T.pressMargin;
      if (cell === 'L' && !canJump) continue;
      // A zombie met during a slide needs no press. Otherwise a jump leaves the next row freer than a slide.
      if (cell === 'L' || (cell === 'Z' && left === 0 && canJump)) { press = 'up'; left = 0; }
      else if (cell === 'H' || (cell === 'Z' && left === 0)) { press = 'down'; left = slideTime - T.pressLead; }
      // Sliding again works at any time, so a tight line of zombies is always slid through.
      else if (cell === 'B') { press = 'down'; left = gap / 2 - T.pressLead + slideTime; }
      const rest = search(i + 1, to, left);
      if (rest) return [cell === 'B' ? { lane: to, press, again: true } : { lane: to, press }, ...rest];
    }
    failed.add(key);
    return null;
  };
  return search(0, lane, sliding);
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

/** Puts the chapter's own chunks between the ordinary ones. */
function insert(rows: string[], strikes: readonly Strike[]) {
  const out = [...rows];
  for (const s of strikes) if (s.rows) out.splice(s.chunk * 4, 0, ...s.rows);
  return out;
}
/** True if nothing the pen could cover closes the room, or the way through every zombie from `lane`. */
const fair = (rows: string[], strikes: readonly Strike[], gap: number, longSlide: boolean, lane: number) =>
  inked(rows, strikes).every(r => isPassable(r, gap, longSlide) && findPath(r, gap, longSlide, lane, true));

const stand = (at: number, col: number, rows: readonly string[]) => rows.map((row, k) => k === at ? row.slice(0, col) + 'Z' + row.slice(col + 1) : row);

/** Puts a lantern zombie on every dark row, on a way whose lane is open on the row after the dark. Null if there is none. */
function light(rows: readonly string[], strikes: readonly Strike[], gap: number, longSlide: boolean, lane: number, rand?: Rand) {
  const lamps = strikes.filter(s => s.kind === 'lampu').map(darkRows);
  let guides = [[...rows]];
  // Leaves one lane on the last dark row and the row after it, in every combination.
  for (const [, last] of lamps) guides = guides.flatMap(g => [0, 1, 2].filter(l => '.o'.includes(g[last + 1][l]) && g[last][l] !== 'W')
    .map(open => g.map((row, k) => k === last || k === last + 1 ? [...row].map((cell, l) => l === open ? cell : 'W').join('') : row)));
  for (const guide of rand ? shuffle(rand, guides) : guides) {
    const path = findPath(guide, gap, longSlide, lane, true, rand);
    const lit = path && lamps.flat().reduce((from, i) => stand(i, path[i].lane, from), [...rows]);
    if (lit && fair(lit, strikes, gap, longSlide, lane)) return { rows: lit, path };
  }
  return null;
}

/** `chunks` counts the ordinary ones, which alone carry the door's density. `lane` only matters with `strikes`. */
export function generateRoom(rand: Rand, type: RoomType, gap: number, longSlide: boolean, extraDensity = 0, chunks = T.chunksPerRoom, strikes: readonly Strike[] = [], lane = 1) {
  const target = obstacleRows(type, extraDensity, chunks);
  for (let attempt = 1; attempt <= T.maxAttempts; attempt++) {
    const rows = insert(draw(rand, type, target, chunks), strikes);
    if (strikes.length ? fair(rows, strikes, gap, longSlide, lane) && light(rows, strikes, gap, longSlide, lane) : isPassable(rows, gap, longSlide)) return { rows, attempt, fallback: false };
  }
  return { rows: insert(Array.from({ length: chunks }, () => FALLBACK).flat(), strikes), attempt: T.maxAttempts, fallback: true };
}

/**
 * Stands `count` zombies on one random way through the room, so a perfect chain is always possible.
 * `greet` puts the first one in the middle of the first empty row, where a new player meets it at once.
 * Zombies the chapter brings count towards `count`; its own chunks get no others, and every dark row gets one as a lantern.
 * On the row after the dark, the last lantern's lane is free or holds a coin: one row to see the road again.
 */
export function addZombies(rand: Rand, rows: readonly string[], gap: number, longSlide: boolean, lane: number, count: number, greet = false, strikes: readonly Strike[] = []) {
  let out = [...rows];
  const first = greet ? out.indexOf('...') : -1;
  if (first >= 0) { out[first] = '.Z.'; count--; }
  for (const cell of strikes.flatMap(s => s.rows ?? []).join('')) count -= cell === 'B' ? 2 : +(cell === 'Z');
  let path = findPath(out, gap, longSlide, lane, true, rand) ?? [];
  const dark = strikes.filter(s => s.kind === 'lampu').flatMap(darkRows), after = dark.filter((_, i) => i % 2).map(i => i + 1);
  // generateRoom() only lets rooms through where the search without `rand` succeeds.
  const lit = dark.length ? light(out, strikes, gap, longSlide, lane, rand) ?? light(out, strikes, gap, longSlide, lane) : null;
  if (lit) { out = lit.rows; path = lit.path; count -= dark.length; }
  // Empty cells first, then the hurdles on the way (a zombie replaces them), then coins.
  const rank: Record<string, number> = { '.': 0, L: 1, H: 1, o: 2 };
  const spots = path.map((p, i) => ({ i, lane: p.lane, order: rank[out[i][p.lane]] + rand() }))
    .filter(p => p.i > first && !dark.includes(p.i) && !after.includes(p.i) && !strikes.some(s => s.rows && s.chunk === p.i >> 2)).sort((a, b) => a.order - b.order);
  for (const { i, lane: at } of spots) {
    if (count <= 0) break;
    const next = stand(i, at, out);
    if (fair(next, strikes, gap, longSlide, lane)) { out = next; count--; }
  }
  return out;
}
