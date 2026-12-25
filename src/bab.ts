// The five chapters: their order, their names, and where their own rules strike in a room.
import { mirror, mulberry32, pick, shuffle, type Rand, type RoomType } from './dungeon.ts';
import { TUNING as T } from './tuning.ts';

export type Bab = 'kuburan' | 'pasar' | 'sekolah' | 'kampung' | 'kosong';
/** `hint` is the one sentence shown when the chapter is first entered in a run. */
export const BAB: Record<Bab, { nama: string; hint: string }> = {
  kuburan: { nama: 'Kuburan Senja', hint: '' },
  pasar: { nama: 'Pasar Malam', hint: 'Lampu padam? Ikuti mata zombie.' },
  sekolah: { nama: 'Sekolah Lama', hint: 'Hantam barisannya, lalu minggir!' },
  kampung: { nama: 'Kampung Malam Jumat', hint: 'Pocong pindah sekali lagi sebelum kamu tiba.' },
  kosong: { nama: 'Halaman Kosong', hint: 'Pena mengejar jalurmu. Tintanya bisa dilompati.' },
};
const MIDDLE: Bab[] = ['pasar', 'sekolah', 'kampung'];

/** Floor 1 is the graveyard; then the middle three in a fresh order and the empty page, over and over. Uses no RNG of the run. */
export function babFor(seed: number, floor: number): Bab {
  if (floor < 2) return 'kuburan';
  const round = Math.floor((floor - 2) / 4), at = (floor - 2) % 4;
  return at === 3 ? 'kosong' : shuffle(mulberry32((seed ^ 0x3c6ef372) + round * 0x9e3779b9), [...MIDDLE])[at];
}

/** One strike of a chapter's rule. `rows` replaces an ordinary chunk; without it the rule lies over one. */
export interface Strike { kind: 'lampu' | 'barisan' | 'pena'; chunk: number; rows?: string[] }

// `B` is two zombies: on the row and half a row later. Sparse patterns for safe rooms, dense ones for treasure, both for cursed.
const LINES = {
  sparse: [['.B.', '.B.', '.Z.', 'LWo'], ['B..', 'Bo.', 'Z..', 'WoH']],
  dense: [['oBL', 'HBo', 'oZL', 'LWo'], ['BoL', 'BHo', 'ZoL', 'WoH']],
};
/** The pen strikes one lane of the last three rows. The first row stays free, so any lane is still in reach once it has aimed. */
const PEN = {
  sparse: [['...', 'oZL', 'oZ.', 'oZH'], ['.o.', 'ZoL', 'Zo.', 'ZoH']],
  dense: [['...', 'LZo', 'HZo', 'LZo'], ['...', 'ZLo', 'ZHo', 'ZLo']],
};

/** `first` is the first page of a chapter: one strike there, two on the others. Never in the first chunk after a door. */
export function strikesFor(rand: Rand, bab: Bab, type: RoomType, first: boolean): Strike[] {
  if (bab === 'kuburan' || bab === 'kampung' || (bab === 'pasar' && type === 'cursed')) return [];
  const chunks = first ? [1 + Math.floor(rand() * 2)] : bab === 'pasar' ? [1, 2] : [1, 3];
  if (bab === 'pasar') return chunks.map(chunk => ({ kind: 'lampu', chunk }));
  const set = bab === 'sekolah' ? LINES : PEN;
  const pool = type === 'safe' ? set.sparse : type === 'treasure' ? set.dense : [...set.sparse, ...set.dense];
  return chunks.map(chunk => {
    const rows = pick(rand, pool);
    return { kind: bab === 'sekolah' ? 'barisan' : 'pena', chunk, rows: rand() < 0.5 ? rows.map(mirror) : rows };
  });
}

/** Rows of a chunk that lie in the dark: its last two, so the lights return on a seam, which every lane can pass. */
export const darkRows = (s: Strike) => [s.chunk * 4 + 2, s.chunk * 4 + 3];

/** The rows as the path checker must see them, once for every lane each pen stroke could take. Ink counts as a wall. */
export function inked(rows: readonly string[], strikes: readonly Strike[]): string[][] {
  let out = [[...rows]];
  for (const s of strikes) if (s.kind === 'pena') out = out.flatMap(r => [0, 1, 2].map(lane => inkLane(r, s.chunk, lane)));
  return out;
}
export const inkLane = (rows: readonly string[], chunk: number, lane: number) =>
  rows.map((row, i) => i > chunk * 4 && i < chunk * 4 + T.penRows + 1 ? row.slice(0, lane) + 'W' + row.slice(lane + 1) : row);
