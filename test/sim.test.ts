import test from 'node:test';
import assert from 'node:assert/strict';
import { createRun, hordeAfter, lessonCue, lessonWaits, makeDoor, step, type Action, type ObstacleKind, type Relic, type Run } from '../src/sim.ts';
import { Loop } from '../src/loop.ts';
import { mulberry32 } from '../src/dungeon.ts';
import { doorInfo } from '../src/hud.ts';
import { STEP, TUNING, gapFor, speedFor, steps } from '../src/tuning.ts';

/** A run with nothing on the track. */
function empty(): Run {
  const s = createRun(1);
  s.onlyBab = 'kuburan'; // the common rules, without those of a chapter
  s.obstacles = [];
  s.coinItems = [];
  s.door.z = Infinity;
  return s;
}
function run(s: Run, n: number, ...first: Action[]) {
  for (let i = 0; i < n; i++) step(s, i === 0 ? first : []);
}
/** Puts an obstacle where the body first touches it after `n` more steps. */
function obstacleIn(s: Run, n: number, kind: ObstacleKind = 'W', lane = s.lane) {
  s.obstacles.push({ lane, kind, hit: false, z: s.z + n * s.speed * STEP + TUNING.hitDepth - 0.01 });
}

test('T1 (R1) tepi jalur dan pindah dua jalur', () => {
  const s = empty();
  run(s, 20, 'left');
  assert.equal(s.x, 0);
  run(s, 1, 'left');
  assert.equal(s.lane, 0);
  run(s, 1, 'right');
  run(s, 1, 'right');
  assert.equal(s.lane, 2);
  run(s, 20);
  assert.equal(s.x, 2);
});

test('R1 satu jalur memakan 0,15 dtk, juga di udara dan saat slide', () => {
  for (const first of [[], ['up'], ['down']] as Action[][]) {
    const s = empty();
    run(s, 8, ...first, 'left');
    assert.ok(s.x > 0);
    run(s, 1);
    assert.equal(s.x, 0);
  }
});

test('T2 (R2) buffer lompat dipakai tepat sekali', () => {
  const s = empty();
  run(s, steps(0.4), 'up');
  assert.equal(s.air, steps(0.1));
  let jumps = 0, before = s.air;
  for (let i = 0; i < 120; i++) {
    step(s, i === 0 ? ['up'] : []);
    if (s.air > before) jumps++;
    before = s.air;
  }
  assert.equal(jumps, 1);
  assert.equal(s.air, 0);
  const early = empty();
  run(early, steps(0.3), 'up');
  run(early, steps(0.2), 'up');
  assert.equal(early.air, 0, 'input 0,20 dtk sebelum mendarat tidak disimpan');
});

test('T3 (R3) slide dari udara, 0,50 dtk; lompat membatalkan slide', () => {
  const s = empty();
  run(s, 5, 'up');
  step(s, ['down']);
  assert.equal(s.air, 0);
  let n = 1;
  while (s.slide > 0) { step(s); n++; }
  assert.equal(n * STEP, 0.5);
  run(s, 3, 'down');
  step(s, ['up']);
  assert.ok(s.air > 0 && s.slide === 0);
});

test('R2/R3 lompat lolos L, slide lolos H, sisanya kena', () => {
  const hits = (kind: ObstacleKind, a: Action[]) => {
    const s = empty();
    obstacleIn(s, 5, kind);
    run(s, 25, ...a);
    return s.hordeLevel;
  };
  assert.deepEqual([hits('L', ['up']), hits('L', ['down']), hits('L', [])], [0, 1, 1]);
  assert.deepEqual([hits('H', ['up']), hits('H', ['down']), hits('H', [])], [1, 0, 1]);
  assert.deepEqual([hits('W', ['up']), hits('W', ['down']), hits('W', ['left'])], [1, 1, 1]);
  const s = empty();
  obstacleIn(s, 9, 'W');
  run(s, 30, 'left');
  assert.equal(s.hordeLevel, 0, 'W lolos dengan pindah jalur');
});

test('T4 (R4) kebal 1,0 dtk, satu rintangan dihitung sekali', () => {
  const s = empty();
  obstacleIn(s, 5);
  obstacleIn(s, 5 + steps(0.6));
  run(s, 5);
  assert.equal(s.hordeLevel, 1);
  run(s, 120);
  assert.equal(s.hordeLevel, 1);
  obstacleIn(s, 5);
  run(s, 5);
  assert.equal(s.hordeLevel, 2);
});

test('R5 tersandung pada tingkat 2 mengakhiri run', () => {
  const s = empty();
  s.hordeLevel = 2;
  obstacleIn(s, 3);
  run(s, 3);
  assert.ok(s.dead);
  const tick = s.tick;
  run(s, 10);
  assert.equal(s.tick, tick);
});

function play(hz: number, inputs: [number, Action][], seed = 5, seconds = 90) {
  const s = createRun(seed), loop = new Loop(), pending = [...inputs];
  for (let f = 0; f < seconds * hz && !s.dead; f++) {
    while (pending.length && pending[0][0] <= f / hz + 1e-9) loop.press(pending.shift()![1]);
    loop.frame(1 / hz, a => step(s, a));
  }
  return s;
}

test('T11 hasil sama pada 30/60/120 Hz', () => {
  const all: Action[] = ['left', 'up', 'right', 'down', 'right', 'up', 'left', 'down'];
  const inputs = Array.from({ length: 200 }, (_, i): [number, Action] => [i * 11 / 30, all[(i * 5 + (i >> 2)) % 8]]);
  const [a, b, c] = [30, 60, 120].map(hz => play(hz, inputs));
  assert.ok(a.dead, 'run uji harus berakhir mati');
  // JSON drops only the two RNG functions; everything they produced is compared.
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.equal(JSON.stringify(b), JSON.stringify(c));
  assert.notEqual(JSON.stringify(play(60, inputs, 6)), JSON.stringify(b), 'seed lain, run lain');
});

test('T12 jeda 10 dtk tidak memajukan simulasi, lalu hitung mundur 3 dtk', () => {
  const s = createRun(1), loop = new Loop();
  const frames = (sec: number) => { for (let i = 0; i < sec * 60; i++) loop.frame(1 / 60, a => step(s, a)); };
  frames(1);
  const tick = s.tick;
  loop.pause();
  loop.press('left');
  frames(5);
  loop.frame(5, a => step(s, a));
  assert.equal(s.tick, tick);
  loop.resume();
  frames(2.9);
  assert.equal(s.tick, tick);
  frames(0.2);
  assert.ok(s.tick > tick && s.tick <= tick + 7);
  assert.equal(s.lane, 1, 'input saat jeda dibuang');
  const t2 = s.tick;
  loop.frame(10, a => step(s, a));
  assert.ok(s.tick - t2 <= 7, 'frame macet tidak membuat lonjakan');
});

test('R6 pengali 1/2/4 mengikuti hordeLevel', () => {
  for (const [level, value] of [[0, 1], [1, 2], [2, 4]]) {
    const s = empty();
    s.hordeLevel = level;
    s.coinItems.push({ lane: 1, z: 1 }, { lane: 0, z: 1 });
    run(s, 30);
    assert.equal(s.coins, value);
  }
});

test('T5 (R5, R6) koin x4 dihitung sebelum mati pada langkah yang sama', () => {
  const s = empty();
  s.hordeLevel = 2;
  obstacleIn(s, 1);
  s.coinItems.push({ lane: 1, z: s.z + s.speed * STEP });
  step(s);
  assert.ok(s.dead);
  assert.equal(s.coins, 4);
  const t = empty();
  obstacleIn(t, 1);
  t.coinItems.push({ lane: 1, z: t.z + t.speed * STEP });
  step(t);
  assert.deepEqual([t.coins, t.hordeLevel], [1, 1], 'memakai pengali sebelum tersandung');
});

/** Crosses a door line into `type` on the next step. */
function throughDoor(s: Run, type: 'safe' | 'treasure' | 'cursed', relic: Relic | null = null) {
  const order = (['safe', 'treasure', 'cursed'] as const).filter(t => t !== type);
  s.door = { z: s.z, order: s.lane === 0 ? [type, ...order] : s.lane === 1 ? [order[0], type, order[1]] : [...order, type], relic };
  step(s);
}
function withRelic(r: Relic, level = 0) {
  const s = empty();
  s.relics = [r];
  s.hordeLevel = level;
  return s;
}

test('T6 (R7) 1.000 seed: tiap jenis pintu tepat satu, urutan berbeda-beda', () => {
  const orders = new Map<string, number>();
  for (let seed = 0; seed < 1000; seed++) {
    const { order } = createRun(seed).door;
    assert.deepEqual([...order].sort(), ['cursed', 'safe', 'treasure']);
    orders.set(order.join(), (orders.get(order.join()) ?? 0) + 1);
  }
  assert.equal(orders.size, 6);
  assert.ok(Math.min(...orders.values()) > 100, 'urutan kira-kira merata');
});

test('R7 area pintu bebas rintangan dan pilihan mengikuti jalur', () => {
  for (let lane = 0; lane < 3; lane++) {
    const s = createRun(9);
    const { z, order } = s.door;
    assert.ok(z - Math.max(...s.obstacles.map(o => o.z)) >= TUNING.doorBefore * s.speed - 1e-6);
    s.obstacles = [];
    s.lane = s.x = lane;
    s.z = z - 0.01;
    step(s);
    assert.equal(s.roomType, order[lane]);
    assert.deepEqual(s.choices.map(c => c.type), [order[lane]]);
    assert.ok(Math.min(...s.obstacles.map(o => o.z)) - s.z >= TUNING.doorAfter * s.speed - 1e-6);
  }
});

test('T7 pintu Aman menurunkan horde satu, minimum 0', () => {
  for (const [before, after] of [[0, 0], [1, 0], [2, 1]]) {
    const s = empty();
    s.hordeLevel = before;
    throughDoor(s, 'safe');
    assert.equal(s.hordeLevel, after);
  }
  for (const level of [0, 1, 2]) {
    const s = empty();
    s.hordeLevel = level;
    throughDoor(s, 'cursed');
    assert.equal(s.hordeLevel, level, 'Terkutuk tidak mengubah horde');
  }
});

test('B2 hordeAfter meramalkan tingkat horde di balik setiap pintu', () => {
  for (const type of ['safe', 'treasure', 'cursed'] as const) for (const level of [0, 1, 2]) for (const relics of [[], ['heart']] as Relic[][]) {
    const s = empty();
    s.relics = relics;
    s.hordeLevel = level;
    const promised = hordeAfter(s, type);
    throughDoor(s, type);
    assert.equal(s.hordeLevel, promised, `${type} dari ${level} ${relics}`);
  }
  assert.equal(hordeAfter(withRelic('heart', 1), 'safe'), 1);
});

test('T8 (R8) gap dan kecepatan per lantai; lantai naik setelah 3 ruangan', () => {
  assert.deepEqual([1, 5, 8].map(f => +gapFor(f).toFixed(9)), [0.9, 0.6, 0.6]);
  assert.deepEqual([1, 3, 20].map(f => +speedFor(f).toFixed(9)), [10, 13, 16]);
  const s = empty();
  s.relics = ['bait', 'heart'];
  for (let i = 1; i <= 3; i++) {
    assert.equal(s.floor, 1);
    throughDoor(s, 'treasure');
  }
  assert.equal(s.floor, 2);
  assert.ok(Math.abs(s.spacing - 0.8 * 11.5) < 1e-9);
  assert.deepEqual(s.relics, ['bait', 'heart']);
});

test('T13 Sepatu Licin: slide 0,90 dtk, menarik koin sebelah, tak bisa dibatalkan', () => {
  const s = withRelic('shoes');
  s.coinItems.push({ lane: 0, z: 1 }, { lane: 2, z: 1 });
  step(s, ['down']);
  assert.equal(s.slide + 1, steps(0.9));
  run(s, 20);
  assert.equal(s.coins, 2);
  step(s, ['up']);
  assert.ok(s.slide > 0 && s.air === 0);
  run(s, 40);
  assert.equal(s.slide, 0);
  s.coinItems.push({ lane: 0, z: s.z + 1 }, { lane: 2, z: s.z + 1 });
  run(s, 20);
  assert.equal(s.coins, 4, 'menarik koin juga tanpa slide');
  s.lane = s.x = 0;
  s.coinItems.push({ lane: 2, z: s.z + 1 });
  run(s, 20);
  assert.equal(s.coins, 4, 'dua jalur jauhnya tidak tertarik');
  step(s, ['up']);
  assert.ok(s.air > 0);
});

test('T13 Umpan Daging: sekali per lantai, lalu ruangan berikut lebih padat', () => {
  const s = withRelic('bait');
  obstacleIn(s, 1);
  step(s);
  assert.deepEqual([s.hordeLevel, s.baitDebt], [0, true]);
  run(s, 70);
  obstacleIn(s, 1);
  step(s);
  assert.equal(s.hordeLevel, 1, 'tersandung kedua tetap memajukan horde');
  // Counted as generated: a zombie may stand where a hurdle was.
  const hurdles = () => { const keep = TUNING.zombies; TUNING.zombies = [0, 0, 0]; throughDoor(s, 'cursed'); TUNING.zombies = keep; return s.rows.filter(r => /[LHW]/.test(r)).length; };
  assert.equal(hurdles(), 13);
  assert.equal(s.baitDebt, false);
  s.obstacles = [];
  s.room = 2;
  assert.equal(hurdles(), 10, 'ruangan sesudahnya kembali normal');
  assert.equal(s.floor, 2);
  s.obstacles = [];
  run(s, 70);
  obstacleIn(s, 1);
  step(s);
  assert.equal(s.hordeLevel, 1, 'umpan terisi lagi di lantai baru');
  const lethal = withRelic('bait', 2);
  obstacleIn(lethal, 1);
  step(lethal);
  assert.ok(lethal.dead, 'tidak berlaku pada tingkat 2');
});

test('T13 Jantung Takut: lompat menembus dinding hanya di tingkat 2; Aman tidak menurunkan 1 ke 0', () => {
  const jumpWall = (level: number) => {
    const s = withRelic('heart', level);
    obstacleIn(s, 5);
    run(s, 25, 'up');
    return s;
  };
  assert.equal(jumpWall(2).dead, false);
  assert.equal(jumpWall(1).hordeLevel, 2);
  for (const [before, after] of [[2, 1], [1, 1], [0, 0]]) {
    const s = withRelic('heart', before);
    throughDoor(s, 'safe');
    assert.equal(s.hordeLevel, after);
  }
});

test('T13 Kantong Bocor: contoh koin di GDD (101, 105, 95)', () => {
  const s = withRelic('pouch', 1);
  s.coins = 101;
  s.coinItems.push({ lane: 1, z: s.z + s.speed * STEP });
  step(s);
  assert.equal(s.coins, 105);
  obstacleIn(s, 1);
  step(s);
  assert.deepEqual([s.coins, s.hordeLevel, s.leaked], [95, 2, 10], 'jumlah yang jatuh tersedia untuk HUD');
  const dry = empty();
  dry.coins = 100;
  obstacleIn(dry, 1);
  step(dry);
  assert.deepEqual([dry.coins, dry.leaked], [100, 0]);
});

test('Terkutuk: relic diberikan di akhir ruangan; tanpa relic tersisa hanya hadiah pintu', () => {
  const s = empty();
  throughDoor(s, 'cursed', 'heart');
  s.obstacles = [];
  assert.ok(s.door.relic !== 'heart', 'relic yang sedang diperjuangkan tidak ditawarkan lagi');
  while (s.z < s.firstRowZ + 15 * s.spacing) { assert.deepEqual(s.relics, []); step(s); }
  run(s, 10);
  assert.deepEqual(s.relics, ['heart']);
  const full = empty();
  full.relics = ['shoes', 'bait', 'heart', 'pouch'];
  assert.equal(makeDoor(mulberry32(1), 0, full.relics).relic, null);
  throughDoor(full, 'cursed');
  assert.equal(full.rewardZ, Infinity, 'hadiah 0 dan tanpa relic: tidak ada yang dibayar');
});

/** Walks to the end of the current room with nothing in the way. */
function toReward(s: Run) {
  s.obstacles = [];
  s.coinItems = [];
  while (s.z + s.speed * STEP < s.rewardZ) step(s);
}

test('T14 hadiah pintu: tumbuh saat dilewati, kembali ke 0 saat dipilih, run baru mulai dari 0', () => {
  const s = empty();
  assert.deepEqual(s.bounties, { safe: 0, treasure: 0, cursed: 0 });
  for (let i = 0; i < 3; i++) throughDoor(s, 'treasure');
  assert.deepEqual(s.bounties, { safe: 45, treasure: 0, cursed: 45 });
  throughDoor(s, 'safe');
  assert.equal(s.rewardBounty, 45);
  assert.deepEqual(s.bounties, { safe: 0, treasure: 0, cursed: 45 }, 'Aman tidak menambah hadiah jenis lain');
  throughDoor(s, 'cursed');
  assert.deepEqual(s.bounties, { safe: 15, treasure: 15, cursed: 0 });
  assert.equal(s.rewardBounty, 45);
  assert.equal(s.choices.at(-1)!.bounty, 45);
  assert.deepEqual(createRun(1).bounties, { safe: 0, treasure: 0, cursed: 0 });
});

test('T14 hadiah dibayar sekali di ujung ruangan x pengali, untuk ketiga jenis', () => {
  for (const type of ['safe', 'treasure', 'cursed'] as const) for (const pouch of [false, true]) {
    const s = empty();
    if (pouch) s.relics = ['pouch'];
    s.bounties[type] = 30;
    throughDoor(s, type);
    toReward(s);
    s.hordeLevel = 2;
    assert.equal(s.coins, 0);
    assert.ok(s.z > s.firstRowZ + 15 * s.spacing && s.rewardZ < s.door.z);
    step(s);
    assert.equal(s.coins, pouch ? 240 : 120);
    run(s, 30);
    assert.equal(s.coins, pouch ? 240 : 120, 'tidak dibayar dua kali');
  }
  const s = empty();
  s.bounties.cursed = 30;
  throughDoor(s, 'cursed', 'pouch');
  toReward(s);
  step(s);
  assert.deepEqual([s.coins, s.relics], [30, ['pouch']], 'kantong yang baru didapat belum menggandakan hadiah itu');
});

test('T14 mati sebelum ujung ruangan menghanguskan hadiah', () => {
  const s = empty();
  s.bounties.cursed = 30;
  throughDoor(s, 'cursed');
  toReward(s);
  s.hordeLevel = 2;
  obstacleIn(s, 1); // the fatal hit lands on the very step that would have paid
  run(s, 5);
  assert.deepEqual([s.dead, s.coins, s.payout], [true, 0, null]);
});

test('T15 Harta menaikkan horde satu, maksimum 2, dan bukan tersandung', () => {
  for (const [before, after] of [[0, 1], [1, 2], [2, 2]]) {
    const s = empty();
    s.relics = ['bait', 'pouch'];
    s.coins = 100;
    s.hordeLevel = before;
    throughDoor(s, 'treasure');
    assert.deepEqual([s.hordeLevel, s.coins, s.immune, s.baitDebt, s.stumbledThisFloor, s.dead], [after, 100, 0, false, false, false]);
    assert.equal(s.events.includes('noisy'), after > before);
  }
  const s = empty();
  s.relics = ['bait'];
  throughDoor(s, 'treasure');
  s.obstacles = [];
  obstacleIn(s, 1);
  step(s);
  assert.deepEqual([s.hordeLevel, s.baitDebt], [1, true], 'Umpan Daging masih utuh setelah masuk Harta');
});

/** Smashes `n` zombies in a row with jumps. */
function chain(s: Run, n: number) {
  for (let i = 0; i < n; i++) { obstacleIn(s, 3, 'Z'); run(s, 40, 'up'); }
}

test('R10 zombie dihantam dengan lompat dan dengan slide; berdiri = tersandung', () => {
  for (const [press, smashed] of [['up', true], ['down', true], [null, false]] as const) {
    const s = empty();
    obstacleIn(s, 5, 'Z');
    run(s, 30, ...(press ? [press] : []));
    assert.deepEqual([s.chain, s.hordeLevel, s.obstacles[0].smashed !== undefined], smashed ? [1, 0, true] : [0, 1, false], String(press));
    assert.equal(s.events.filter(e => e === 'smash').length, +smashed);
  }
  const lethal = empty();
  lethal.hordeLevel = 2;
  obstacleIn(lethal, 5, 'Z');
  run(lethal, 5);
  assert.ok(lethal.dead);
});

test('R11 nilai 1, 2, ..., 10, 10, dibayar x pengali di titik bayar bersama hadiah pintu', () => {
  const s = empty();
  throughDoor(s, 'cursed');
  s.obstacles = [];
  s.coinItems = [];
  s.rewardBounty = 30;
  const added = [];
  for (let i = 0; i < 12; i++) { const before = s.rewardBounty; chain(s, 1); added.push(s.rewardBounty - before); }
  assert.deepEqual(added, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10]);
  assert.deepEqual([s.chain, s.bestChain, s.coins, s.rewardZ], [12, 12, 0, s.payZ]);
  s.relics = ['pouch'];
  s.hordeLevel = 2;
  toReward(s);
  assert.equal(s.coins, 0);
  step(s);
  assert.equal(s.coins, (30 + 75) * 4 * 2);
  run(s, 30);
  assert.equal(s.coins, 840, 'dibayar sekali');
  assert.equal(s.chain, 12, 'titik bayar tidak memutus rantai');
});

test('R11 mati sebelum titik bayar menghanguskan nilai rantai', () => {
  const s = empty();
  throughDoor(s, 'cursed');
  s.obstacles = [];
  chain(s, 4);
  s.hordeLevel = 2;
  toReward(s);
  s.coins = 0;
  obstacleIn(s, 1);
  run(s, 5);
  assert.deepEqual([s.dead, s.coins, s.payout], [true, 0, null]);
});

test('R11 rantai putus karena terlewat dan tersandung; bertahan melewati semua pintu dan lantai baru', () => {
  const missed = empty();
  chain(missed, 6);
  obstacleIn(missed, 3, 'Z', 0);
  run(missed, 3);
  assert.equal(missed.chain, 6, 'belum terlewat');
  run(missed, 10);
  assert.deepEqual([missed.chain, missed.lostChain, missed.bestChain, missed.hordeLevel, missed.rewardBounty], [0, 6, 6, 0, 21]);
  const hurt = empty();
  chain(hurt, 3);
  obstacleIn(hurt, 1);
  step(hurt);
  assert.deepEqual([hurt.chain, hurt.lostChain, hurt.hordeLevel], [0, 3, 1]);
  const s = empty();
  chain(s, 3);
  throughDoor(s, 'treasure');
  throughDoor(s, 'cursed');
  assert.equal(s.floor, 1);
  throughDoor(s, 'cursed');
  assert.deepEqual([s.floor, s.chain], [2, 3]);
  s.obstacles = [];
  chain(s, 1);
  assert.equal(s.rewardBounty, 4 + s.choices.at(-1)!.bounty, 'hantaman berikutnya meneruskan rantai');
  s.hordeLevel = 1;
  assert.equal(doorInfo(s, 'safe'), 'Horde mundur');
  s.events = [];
  throughDoor(s, 'safe');
  assert.deepEqual([s.chain, s.events.includes('broken')], [4, false]);
});

test('R12 perisai: didapat di rantai 10, maksimal satu, menahan tersandung di tingkat 2', () => {
  const s = empty();
  s.relics = ['bait', 'pouch'];
  chain(s, 9);
  assert.equal(s.shield, false);
  chain(s, 1);
  assert.equal(s.shield, true);
  chain(s, 10);
  assert.deepEqual([s.chain, s.shield, s.events.filter(e => e === 'shield').length], [20, true, 1]);
  s.hordeLevel = 2;
  s.coins = 100;
  obstacleIn(s, 1);
  step(s);
  assert.deepEqual([s.dead, s.shield, s.hordeLevel, s.coins, s.chain, s.immune, s.baitDebt, s.stumbledThisFloor],
    [false, false, 2, 100, 0, steps(1), false, false]);
  run(s, 70);
  obstacleIn(s, 1);
  step(s);
  assert.ok(s.dead, 'hanya satu perisai');
  const bait = empty();
  bait.relics = ['bait'];
  bait.shield = true;
  obstacleIn(bait, 1);
  step(bait);
  run(bait, 70);
  obstacleIn(bait, 1);
  step(bait);
  assert.deepEqual([bait.hordeLevel, bait.baitDebt], [0, true], 'Umpan Daging masih utuh setelah perisai pecah');
});

test('R13 horde menyusul mulai lantai 4, dan kartu menulis yang benar-benar terjadi', () => {
  for (const [room, extra] of [[5, 0], [8, 1], [11, 1], [9, 0]]) for (const type of ['safe', 'treasure', 'cursed'] as const)
    for (const level of [0, 1, 2]) for (const relics of [[], ['heart']] as Relic[][]) {
      const s = empty();
      Object.assign(s, { room, floor: 1 + Math.floor(room / 3), hordeLevel: level, relics, coins: 50, chain: 2 });
      const card = doorInfo(s, type).toLowerCase(), promised = hordeAfter(s, type), label = `${type} dari ${level}, ruangan ${room}, ${relics}`;
      throughDoor(s, type);
      const byDoor = type === 'safe' ? (relics.length && level === 1 ? 1 : Math.max(0, level - 1)) : Math.min(2, level + (type === 'treasure' ? 1 : 0));
      assert.equal(s.hordeLevel, Math.min(2, byDoor + extra), label);
      assert.equal(promised, s.hordeLevel, label);
      const word = s.hordeLevel < level ? 'mundur' : s.hordeLevel > level ? 'maju' : 'tetap';
      assert.equal(card.includes(`horde ${word}`), type !== 'cursed' || word !== 'tetap', `${label}: ${card}`);
      assert.ok(s.chain === 2 && !card.includes('rantai'), label);
      assert.equal(s.events.includes('closing'), s.hordeLevel > byDoor, label);
      assert.deepEqual([s.dead, s.coins, s.immune], [false, 50, 0]);
      assert.equal(s.rows.filter(r => r.includes('Z')).length, TUNING.zombies[s.hordeLevel], label);
    }
});

/** Steps the way main.ts does: not at all while the lesson waits. `inputs` maps a frame to its actions. */
function lesson(inputs: Record<number, Action[]>, done = (s: Run) => s.z >= 40) {
  const s = createRun(5, true);
  let waited = 0;
  for (let f = 0; f < 600 && !done(s); f++) {
    const actions = inputs[f] ?? [];
    if (lessonWaits(s, actions)) waited++; else step(s, actions);
  }
  return { s, waited };
}

test('R14 letak dan waktu pelajaran; seed yang sama memberi ruangan, pintu, dan zombie yang sama', () => {
  for (let seed = 0; seed < 200; seed++) {
    const a = createRun(seed), b = createRun(seed, true), shift = TUNING.lessonRun * b.speed;
    assert.equal(a.lessonZ, null);
    assert.deepEqual(b.obstacles.filter(o => o.z <= shift).map(o => [o.lane, o.z, o.kind]), [0, 1, 2].map(lane => [lane, 30, 'Z']));
    assert.equal(b.firstRowZ, shift + TUNING.doorAfter * b.speed);
    // The first room, then three more behind doors of every type.
    for (const type of [null, 'treasure', 'cursed', 'safe'] as const) {
      if (type) for (const s of [a, b]) {
        s.obstacles = [];
        s.lane = s.x = s.door.order.indexOf(type);
        s.z = s.door.z;
        step(s);
        assert.equal(s.roomType, type);
      }
      assert.deepEqual(b.rows, a.rows);
      assert.deepEqual([b.door.order, b.door.relic], [a.door.order, a.door.relic]);
      const from = (s: Run) => s.obstacles.filter(o => o.z >= s.firstRowZ).map(o => `${o.lane}${o.kind}${(o.z - s.firstRowZ).toFixed(6)}`);
      assert.deepEqual(from(b), from(a));
    }
  }
  const s = createRun(5, true);
  while (!lessonCue(s)) step(s);
  assert.ok(Math.abs(s.tick * STEP - 2) < 0.02, `tulisan muncul pada ${s.tick * STEP}`);
  while (!lessonWaits(s)) step(s);
  assert.ok(Math.abs(s.tick * STEP - 2.65) < 0.02, `waktu berhenti pada ${s.tick * STEP}`);
  assert.ok(lessonCue(s) && lessonWaits(s, ['left']) && !lessonWaits(s, ['up']) && !lessonWaits(s, ['down']));
  const none = createRun(5);
  while (none.room === 0 && !none.dead) { assert.ok(!lessonCue(none) && !lessonWaits(none)); step(none); }
});

test('R14 pelajaran tidak bisa gagal: lompat atau slide kapan pun, dari tiap jalur, rantai 1 dan tetap 1', () => {
  for (const press of ['up', 'down'] as Action[]) for (const move of [[], ['left'], ['right']] as Action[][])
    for (let at = 0; at <= 220; at++) for (const moveAt of [10, at, at + 4]) {
      const inputs: Record<number, Action[]> = { [at]: [press], 300: [press] };
      inputs[moveAt] = [...move, ...(inputs[moveAt] ?? [])];
      const { s } = lesson(inputs), label = `${press} ${move} pada ${at}, pindah pada ${moveAt}`;
      assert.ok(s.z >= 40, label);
      assert.deepEqual([s.chain, s.events.filter(e => e === 'smash').length, s.hordeLevel, s.immune, s.events.includes('broken')], [1, 1, 0, 0, false], label);
    }
  // On time means no wait at all; not pressing, or landing before the row, means waiting for the next press.
  for (const press of ['up', 'down'] as Action[]) {
    for (const at of [155, 159]) assert.equal(lesson({ [at]: [press] }).waited, 0, `${press} pada ${at}`);
    assert.ok(lesson({ 135: [press], 400: [press] }).waited > 200, `${press} terlalu awal`);
  }
  const idle = lesson({});
  assert.ok(idle.waited > 400 && idle.s.chain === 0 && idle.s.hordeLevel === 0 && idle.s.z < 30 - TUNING.hitDepth);
});
