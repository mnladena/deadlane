// The four chapters: their order, their names, and where their own rules strike in a room.
import { mirror, mulberry32, pick, shuffle, type Rand, type RoomType } from './dungeon.ts';

export type Bab = 'kuburan' | 'pasar' | 'sekolah' | 'kampung';
/** `kalimat` is the line of story on the chapter's sheet; `hint` explains its rule when it is first entered in a run. The ids are older than the names and stay, `?bab=` uses them. */
export const BAB: Record<Bab, { nama: string; kalimat: string; hint: string }> = {
  kuburan: { nama: 'The Forgotten Graveyard', kalimat: 'Names fade from the stones.', hint: '' },
  pasar: { nama: 'Midnight Carnival', kalimat: 'The show goes on for no one.', hint: 'Lampu padam? Ikuti mata zombie.' },
  sekolah: { nama: 'The Silent Academy', kalimat: 'Still in line since the last bell.', hint: 'Hantam barisannya, lalu minggir!' },
  kampung: { nama: 'Hollow Village', kalimat: 'The shadows move on their own.', hint: 'Bayangan pindah sekali lagi sebelum kamu tiba.' },
};

/** Floors 1 to 4: the graveyard, then the other three in any order. Then all four in a fresh order, over and over, never one twice in a row. Uses no RNG of the run. */
export function babFor(seed: number, floor: number): Bab {
  const rand = (round: number) => mulberry32((seed ^ 0x3c6ef372) + round * 0x9e3779b9);
  const order: Bab[] = ['kuburan', ...shuffle(rand(0), ['pasar', 'sekolah', 'kampung'] as Bab[])];
  for (let round = 1; round <= (floor - 1) >> 2; round++) {
    const last = order[3], again = rand(round);
    do shuffle(again, order); while (order[0] === last);
  }
  return order[(floor - 1) % 4];
}

/** One strike of a chapter's rule. `rows` replaces an ordinary chunk; without it the rule lies over one. */
export interface Strike { kind: 'lampu' | 'barisan'; chunk: number; rows?: string[] }

// `B` is two zombies: on the row and half a row later. Sparse patterns for safe rooms, dense ones for treasure, both for cursed.
const LINES = {
  sparse: [['.B.', '.B.', '.Z.', 'LWo'], ['B..', 'Bo.', 'Z..', 'WoH']],
  dense: [['oBL', 'HBo', 'oZL', 'LWo'], ['BoL', 'BHo', 'ZoL', 'WoH']],
};

/** `first` is the first page of a chapter: one strike there, two on the others. Never in the first chunk after a door. */
export function strikesFor(rand: Rand, bab: Bab, type: RoomType, first: boolean): Strike[] {
  if (bab === 'kuburan' || bab === 'kampung' || (bab === 'pasar' && type === 'cursed')) return [];
  const chunks = first ? [1 + Math.floor(rand() * 2)] : bab === 'pasar' ? [1, 2] : [1, 3];
  if (bab === 'pasar') return chunks.map(chunk => ({ kind: 'lampu', chunk }));
  const pool = type === 'safe' ? LINES.sparse : type === 'treasure' ? LINES.dense : [...LINES.sparse, ...LINES.dense];
  return chunks.map(chunk => {
    const rows = pick(rand, pool);
    return { kind: 'barisan', chunk, rows: rand() < 0.5 ? rows.map(mirror) : rows };
  });
}

/** Rows of a chunk that lie in the dark: its last two, so the lights return on a seam, which every lane can pass. */
export const darkRows = (s: Strike) => [s.chunk * 4 + 2, s.chunk * 4 + 3];
