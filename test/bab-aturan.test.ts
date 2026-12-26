import test from 'node:test';
import assert from 'node:assert/strict';
import { BAB, babFor, type Bab } from '../src/bab.ts';
import { Loop } from '../src/loop.ts';
import { createRun, lightsOut, shadowAt, step, type Action, type Run } from '../src/sim.ts';
import { STEP, TUNING as T } from '../src/tuning.ts';
import { roomFor } from './bab.ts';

const BABS: Bab[] = ['pasar', 'sekolah', 'kampung'];
const near = (a: number, b: number, label = '') => assert.ok(Math.abs(a - b) <= STEP + 1e-6, `${label} ${a} bukan ${b}`);
/** Steps until `done`, with no inputs but those `act` gives. */
function until(s: Run, done: () => boolean, act: () => Action[] = () => []) {
  for (let i = 0; i < 5000 && !done(); i++) step(s, act());
  assert.ok(done(), 'tidak pernah terjadi');
}
/** The first strike of a kind with nothing else on the road, the player in `lane` and out of reach of the horde. */
function alone(bab: Bab, lane: number, seed = 1) {
  const s = createRun(seed, false, bab), e = s.strikes[0];
  s.lane = s.x = lane;
  s.obstacles = s.obstacles.filter(o => o.z > e.from && o.z < e.to);
  s.coinItems = [];
  s.door.z = Infinity;
  s.events = [];
  return { s, e };
}

test('T27 urutan bab: Bab 1 selalu Graveyard, Bab 2 sampai 4 tiga bab lain, lalu keempatnya diacak tiap putaran tanpa bab yang sama berturut-turut', () => {
  const chapters = Object.keys(BAB).sort() as Bab[], orderOf = (seed: number) => Array.from({ length: 24 }, (_, i) => babFor(seed, i + 1));
  assert.equal(chapters.length, 4);
  const counts = Array.from({ length: 6 }, () => new Map<string, number>());
  for (let seed = 0; seed < 1000; seed++) {
    const order = orderOf(seed);
    assert.deepEqual(order, orderOf(seed), 'seed sama, urutan sama');
    assert.equal(order[0], 'kuburan');
    order.forEach((bab, i) => assert.ok(!i || bab !== order[i - 1], `seed ${seed}: ${order}`));
    counts.forEach((count, round) => {
      const four = order.slice(round * 4, round * 4 + 4), key = four.join();
      assert.deepEqual([...four].sort(), chapters, `seed ${seed}, putaran ${round}`);
      count.set(key, (count.get(key) ?? 0) + 1);
    });
  }
  counts.forEach((count, round) => {
    const n = [...count.values()], ways = round ? 24 : 6, mean = 1000 / ways;
    console.log(`putaran ${round + 1}: ${n.join(' ')}`);
    assert.equal(count.size, ways);
    assert.ok(n.every(v => Math.abs(v - mean) < 4.5 * Math.sqrt(mean)), 'merata');
  });
  assert.ok(new Set(Array.from({ length: 50 }, (_, seed) => orderOf(seed).slice(4, 8).join() === orderOf(seed).slice(8, 12).join())).has(false), 'diacak lagi tiap putaran');
});

test('T27 urutan bab dipakai run biasa; ruangan Graveyard yang kembali tetap tanpa kejadian', () => {
  for (let seed = 0; seed < 40; seed++) {
    const s = createRun(seed);
    let back = 0;
    while (s.floor < 13) {
      assert.equal(s.bab, babFor(seed, s.floor));
      if (s.bab === 'kuburan') { assert.equal(s.strikes.length, 0); if (s.floor > 4) back++; }
      s.obstacles = []; s.immune = 9999; s.z = s.door.z; step(s);
    }
    assert.equal(back, 6, 'dua kali, tiga halaman, di Bab 5 sampai 12');
  }
});

test('T27 ?bab= mulai di Bab 2 dan tetap di bab itu; tanpa ?bab bab mengikuti lantai', () => {
  for (const bab of BABS) {
    const s = createRun(3, false, bab);
    assert.deepEqual([s.floor, s.room, s.bab, s.rows.length, s.lessonZ, s.speed], [2, 3, bab, 16, null, 11.5]);
    for (let i = 0; i < 7; i++) { s.obstacles = []; s.immune = 9999; s.z = s.door.z; step(s); assert.equal(s.bab, bab); }
  }
  const s = createRun(3);
  for (let i = 0; i < 20; i++) { assert.equal(s.bab, babFor(3, s.floor)); s.obstacles = []; s.immune = 9999; s.z = s.door.z; step(s); }
});

test('R15 lampu: aba-aba 1,0 dtk dengan dua redup, gelap sampai baris kedua lewat, lalu menyala', () => {
  for (let seed = 0; seed < 60; seed++) {
    const s = createRun(seed, false, 'pasar'), [e] = s.strikes, at: Record<string, number[]> = {};
    s.obstacles = [];
    until(s, () => { for (const v of s.events.splice(0)) (at[v] ??= []).push(s.z); return s.z > e.to + 5; });
    const seconds = (z: number) => (z - e.from) / s.speed;
    assert.equal(at.dip.length, 2);
    near(seconds(at.dip[0]), -1); near(seconds(at.dip[1]), -0.5); near(seconds(at.dark[0]), 0);
    near(seconds(at.light[0]), seconds(e.to));
    near((e.to - e.from) / s.speed, 1.5 * 0.8 + T.hitDepth / s.speed);
    assert.ok(!lightsOut(s, e.from - 0.01) && lightsOut(s, e.from) && lightsOut(s, e.to - 0.01) && !lightsOut(s, e.to));
  }
  for (let n = 0; n < 300; n++) { const s = roomFor('pasar', n); if (s.roomType === 'cursed') assert.equal(s.strikes.length, 0); }
});

test('R16 barisan: lima zombie berjarak setengah gap, lalu dinding satu gap sesudahnya; keluar di tengah memutus rantai', () => {
  const { s, e } = alone('sekolah', 1);
  assert.equal(s.obstacles.filter(o => o.line).length, 3, 'yang di antara ujung-ujungnya');
  const line = createRun(1, false, 'sekolah').obstacles.filter(o => o.line), lane = line[0].lane;
  assert.equal(line.length, 5);
  line.forEach((o, i) => assert.ok(o.lane === lane && Math.abs(o.z - e.from - i * s.spacing / 2) < 1e-6));
  const wall = createRun(1, false, 'sekolah').obstacles.find(o => o.kind === 'W' && Math.abs(o.z - line[4].z - s.spacing) < 1e-6);
  assert.equal(wall?.lane, lane);
  const play = (leaveAfter: number, press: Action) => {
    const s = createRun(1, false, 'sekolah');
    s.obstacles = s.obstacles.filter(o => o.line); s.coinItems = []; s.lane = s.x = lane; s.events = [];
    until(s, () => s.z > line[0].z - 0.15 * s.speed);
    let i = 0;
    until(s, () => s.z > line[4].z + 2, () => { const n = i++; return n % 24 ? [] : s.chain === leaveAfter ? [lane === 2 ? 'left' : 'right', lane === 0 ? 'right' : 'left'].slice(lane === 1 ? 1 : 0, lane === 1 ? 2 : 1) as Action[] : s.chain < leaveAfter ? [press] : []; });
    return s;
  };
  for (const press of ['down', 'up'] as Action[]) {
    const s = play(9, press);
    // Every 0.4 s: a slide always covers the line; a jump is buffered.
    assert.deepEqual([s.chain, s.hordeLevel, s.rewardBounty], [5, 0, 15], press);
  }
  const left = play(2, 'down');
  assert.deepEqual([left.chain, left.lostChain, left.events.includes('broken')], [0, 2, true]);
});

test('R17 bayangan: mendarat bersama tiap gap, dari baris sebelumnya pindah tepat sekali lagi, 0,4 dtk terakhir diam di jalur hantamannya', () => {
  let movers = 0, all = 0;
  for (let seed = 0; seed < 200; seed++) {
    const s = roomFor('kampung', seed), first = s.room % 3 === 0;
    const shadows = s.obstacles.filter(o => o.kind === 'Z'), able = shadows.filter(o => {
      const row = s.rows[Math.round((o.z - s.firstRowZ) / s.spacing)];
      if (o.alt !== undefined) assert.ok(Math.abs(o.alt - o.lane) === 1 && '.o'.includes(row[o.alt]), row);
      return /[.o]/.test((row[o.lane - 1] ?? '') + (row[o.lane + 1] ?? ''));
    });
    assert.equal(able.filter(o => o.alt !== undefined).length, first ? Math.ceil(able.length / 2) : able.length);
    movers += able.length; all += shadows.length;
    for (const o of shadows) {
      const x = (seconds: number) => shadowAt(s, o, o.z - seconds * s.speed), gap = s.spacing / s.speed;
      for (const t of [T.hopLand, 0.2, 0, -0.5]) assert.deepEqual(x(t - 1e-6), { x: o.lane, up: 0 });
      assert.ok(x(T.hopLand + T.hopTime / 2).up > 0.99);
      // On the row before, it stands in the other lane (or still in its own, if it only hops in place).
      assert.equal(+x(T.hopLand + T.hopTime + 1e-6).x.toFixed(4), o.alt ?? o.lane);
      assert.equal(+x(T.hopLand + gap + 1e-6 - 2e-6).x.toFixed(4), o.alt ?? o.lane);
      assert.equal(+x(T.hopLand + gap + T.hopTime + 1e-6).x.toFixed(4), o.lane);
    }
    // All in the air or all on the ground.
    const air = new Set(shadows.map(o => shadowAt(s, o, s.firstRowZ - 0.5 * s.speed).up > 0));
    assert.equal(air.size, 1);
  }
  console.log(`${movers} dari ${all} bayangan punya jalur sebelah`);
  const s = createRun(2, false, 'kampung'), toks: number[] = [];
  s.immune = 1e9;
  const last = Math.max(...s.obstacles.filter(o => o.kind === 'Z').map(o => o.z));
  until(s, () => { if (s.events.splice(0).includes('tok')) toks.push(s.tick); return s.z > last; });
  assert.ok(toks.length > 8 && toks.slice(1).every((t, i) => Math.abs(t - toks[i] - 48) <= 1), `irama ${toks}`);
});

test('T28 ketiga aturan: 30/60/120 Hz dan jeda di tengah kejadian memberi hasil yang sama', () => {
  const all: Action[] = ['left', 'up', 'right', 'down', 'right', 'up', 'left', 'down'];
  for (const bab of BABS) for (const seed of [1, 2, 3]) {
    const play = (hz: number, pauseAt = -1) => {
      const s = createRun(seed, false, bab), loop = new Loop();
      s.shield = true;
      let i = 0;
      for (let f = 0; f < 60 * hz && !s.dead; f++) {
        while (i < 200 && i * 11 / 30 <= f / hz + 1e-9) { loop.press(all[(i * 5 + (i >> 2)) % 8]); i++; }
        loop.frame(1 / hz, a => step(s, a));
        // Paused right after a frame that left nothing over, as a hidden tab does.
        if (pauseAt >= 0 && s.z >= pauseAt && loop.acc < 1e-9) { pauseAt = -1; loop.pause(); loop.frame(5, a => step(s, a)); loop.resume(); while (loop.countdown > 0) loop.frame(0.05, a => step(s, a)); }
      }
      return JSON.stringify(s);
    };
    const base = play(60), e = createRun(seed, false, bab).strikes[0], middle = e ? (e.from + e.to) / 2 - 6 : 60;
    for (const other of [play(30), play(120), play(60, middle)]) assert.equal(other, base, `${bab} seed ${seed}`);
  }
});
