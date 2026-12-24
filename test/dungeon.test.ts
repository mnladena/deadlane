import test from 'node:test';
import assert from 'node:assert/strict';
import { CHUNKS, ROOM_TYPES, addZombies, findPath, generateRoom, isBlocked, isPassable, mulberry32 } from '../src/dungeon.ts';
import { createRun } from '../src/sim.ts';
import { TUNING, gapFor } from '../src/tuning.ts';

test('10 chunk buatan tangan, 4 baris, notasi sah', () => {
  assert.equal(CHUNKS.length, 10);
  for (const c of CHUNKS) {
    assert.equal(c.rows.length, 4);
    for (const r of c.rows) assert.match(r, /^[.oLHW]{3}$/);
  }
});

test('pemeriksa menolak jalan buntu', () => {
  assert.equal(isPassable(['WWW', '...', '...', '...'], 1, false), false);
  assert.equal(findPath(['.WW'], 1, false, 2), null, 'dua jalur dalam satu baris ditolak');
  // Slide panjang tidak bisa dibatalkan, jadi H lalu L mustahil saat irama rapat.
  assert.ok(findPath(['HHH', 'LLL'], 0.6, false, 1));
  assert.equal(findPath(['HHH', 'LLL'], 0.6, true, 1), null);
  assert.ok(findPath(['HHH', 'LLL'], 1.0, true, 1));
});

test('kepadatan baris dan koin sesuai tabel pintu', () => {
  for (const type of ROOM_TYPES) for (const extra of [0, TUNING.baitDensity]) {
    for (let seed = 0; seed < 200; seed++) {
      const { rows, fallback } = generateRoom(mulberry32(seed), type, 1, false, extra);
      assert.equal(fallback, false);
      assert.equal(rows.length, 16);
      const blocked = rows.filter(isBlocked).length;
      assert.equal(blocked, (extra ? { safe: 10, treasure: 14, cursed: 13 } : { safe: 6, treasure: 13, cursed: 10 })[type]);
      const coins = rows.join('').split('o').length - 1;
      assert.equal(coins * TUNING.coinsPerCell[type] / 16, { safe: 0.25, treasure: 3, cursed: 1 }[type]);
    }
  }
  const opening = createRun(1).rows;
  assert.deepEqual([opening.length, opening.filter(isBlocked).length], [8, 3]);
});

test('generator deterministik dan jarang mengulang; tanpa fallback', () => {
  let retries = 0, fallbacks = 0;
  for (let seed = 0; seed < 1000; seed++) for (const floor of [1, 3, 5]) for (const type of ROOM_TYPES) for (const long of [false, true]) {
    const a = generateRoom(mulberry32(seed), type, gapFor(floor), long);
    if (seed < 50) assert.deepEqual(a, generateRoom(mulberry32(seed), type, gapFor(floor), long));
    retries += a.attempt - 1;
    fallbacks += +a.fallback;
  }
  console.log(`18000 ruangan: ${retries} percobaan ulang, ${fallbacks} fallback`);
  assert.equal(fallbacks, 0);
});

test('setelah 20 percobaan gagal, ruangan cadangan kosong dipakai', () => {
  const keep = TUNING.maxAttempts;
  TUNING.maxAttempts = 0;
  try {
    const room = generateRoom(mulberry32(1), 'treasure', 1, false);
    assert.ok(room.fallback && room.rows.length === 16 && !room.rows.some(isBlocked));
  } finally { TUNING.maxAttempts = keep; }
});

test('R10 zombie pertama di tiap run berdiri di jalur tengah pada baris kosong pertama; ruangan pembuka berisi 3', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const { rows } = createRun(seed), first = rows.findIndex(r => r.includes('Z'));
    assert.equal(rows[first], '.Z.');
    assert.ok(first <= 1 && !rows.slice(0, first).includes('...'), `seed ${seed}: ${rows}`);
    assert.equal(rows.join('').split('Z').length - 1, 3);
  }
});

test('R10 zombie: sel kosong dulu, lalu L/H, lalu koin; ruangan tetap bisa dilewati', () => {
  // The only way through is the middle lane.
  const rows = ['W.W', 'WoW', 'WLW', 'WHW'], at = (n: number) => addZombies(mulberry32(3), rows, 0.9, false, 1, n).map(r => r[1]).join('');
  assert.equal(at(1), 'ZoLH');
  assert.match(at(2), /^Zo(ZH|LZ)$/);
  assert.equal(at(3), 'ZoZZ');
  assert.equal(at(9), 'ZZZZ');
});
