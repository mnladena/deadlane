// Model teoretis pilihan pintu untuk aturan GDD v0.2.1. Bukan playtest manusia.
// Mencari strategi terbaik, lalu memastikan tidak ada pintu yang selalu benar atau selalu sia-sia.
// Jalankan: node tools/sim-doors.mjs (Node 20+)
import assert from 'node:assert/strict';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const TYPES = ['safe', 'treasure', 'cursed'];
const RELICS = ['shoes', 'bait', 'heart', 'pouch'];
const RULES = {
  rows: 16, openingRows: 8, roomsPerFloor: 5, doorSeconds: 3, gap: 0.9, minGap: 0.6,
  density: { safe: 0.4, treasure: 0.8, cursed: 0.6 },
  coinsPerRow: { safe: 0.25, treasure: 3, cursed: 1 },
  hordeOnEnter: { safe: -1, treasure: 1, cursed: 0 },
  mult: [1, 2, 4], bountyPerSkip: 15, leak: 0.1,
};
// Asumsi model. TAKEN dan DARK dicocokkan dengan bot di simulasi CP2; HEART dan MAGNET tebakan.
const TAKEN = 0.74, MAGNET = 0.93, DARK = 1.25, HEART = 0.8;

function rng(seed) { // mulberry32
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// miss = peluang tersandung per baris berisi rintangan di lantai 1
const chance = (miss, floor, type) => miss * (1 + 0.35 * (floor - 1)) * (type === 'cursed' ? DARK : 1);
const hordeAfter = (s, type) => type === 'safe' && s.horde === 1 && s.relics.has('heart') ? 1
  : Math.min(2, Math.max(0, s.horde + RULES.hordeOnEnter[type]));

function run(seed, miss, choose) {
  const rand = rng(seed), zero = () => ({ safe: 0, treasure: 0, cursed: 0 });
  const s = { horde: 0, bounty: zero(), relics: new Set(), relic: null, floor: 1, coins: 0 };
  const count = zero();
  let sec = 0, near = 0, same = 0, type = 'safe', reward = 0, relic = null, stumbled = false, extra = 0;
  for (let room = 0; room < 400; room++) {
    const floor = 1 + Math.floor(room / RULES.roomsPerFloor);
    if (floor !== s.floor) { s.floor = floor; stumbled = false; }
    if (room > 0) {
      sec += RULES.doorSeconds;
      const left = RELICS.filter(r => !s.relics.has(r));
      s.relic = left[Math.floor(rand() * left.length)] ?? null;
      const next = choose(s);
      if (room > 1 && next === type) same++;
      type = next;
      count[type]++;
      s.horde = hordeAfter(s, type);
      reward = s.bounty[type];
      relic = type === 'cursed' ? s.relic : null;
      if (type !== 'safe') for (const t of TYPES) s.bounty[t] += RULES.bountyPerSkip;
      s.bounty[type] = 0;
    }
    const gap = Math.max(RULES.minGap, RULES.gap - 0.1 * (floor - 1));
    const density = Math.min(0.9, RULES.density[type] + extra);
    const value = () => RULES.mult[s.horde] * (s.relics.has('pouch') ? 2 : 1);
    extra = 0;
    for (let i = 0, immune = 0; i < (room ? RULES.rows : RULES.openingRows); i++) {
      sec += gap;
      if (s.horde > 0) near += gap;
      s.coins += RULES.coinsPerRow[type] * value() * (s.relics.has('shoes') ? MAGNET : TAKEN);
      if (immune-- > 0) continue;
      if (rand() >= density || rand() >= chance(miss, floor, type) * (s.horde === 2 && s.relics.has('heart') ? HEART : 1)) continue;
      if (s.horde === 2) return { coins: s.coins, sec, near: near / sec, count, doors: room, same };
      if (s.relics.has('pouch')) s.coins *= 1 - RULES.leak;
      if (s.relics.has('bait') && !stumbled) extra = 0.2; else s.horde++;
      stumbled = true;
      immune = 1;
    }
    s.coins += reward * value();
    if (relic) s.relics.add(relic);
  }
  return { coins: s.coins, sec, near: near / sec, count, doors: 399, same };
}

/** Pemain yang menimbang koin, hadiah pintu, relic, dan risiko mati dengan bobot `w`; tidak pernah memilih `ban`. */
function player(miss, w, ban) {
  const deathChance = (stumbles, n, p) => {
    const q = 1 - p, p0 = q ** n, p1 = n * p * q ** (n - 1), p2 = n * (n - 1) / 2 * p * p * q ** (n - 2);
    return 1 - p0 - (stumbles > 1 ? p1 : 0) - (stumbles > 2 ? p2 : 0);
  };
  return s => {
    let best = null, top = -Infinity;
    for (const t of TYPES) {
      if (t === ban) continue;
      const horde = hordeAfter(s, t), die = deathChance(3 - horde, RULES.density[t] * RULES.rows, chance(miss, s.floor, t));
      const value = RULES.mult[horde] * (s.relics.has('pouch') ? 2 : 1);
      const score = value * (RULES.coinsPerRow[t] * RULES.rows * TAKEN + (1 - die) * s.bounty[t])
        - die * w.life - horde * w.calm + (t === 'cursed' && s.relic ? w[s.relic] : 0);
      if (score > top) { top = score; best = t; }
    }
    return best;
  };
}

function measure(miss, choose, n, from) {
  const rs = Array.from({ length: n }, (_, i) => run(from + i, miss, choose)), sum = f => rs.reduce((t, r) => t + f(r), 0);
  const doors = sum(r => r.doors);
  return { coins: sum(r => r.coins) / n, near: sum(r => r.near) / n, same: sum(r => r.same) / doors,
    minutes: rs.map(r => r.sec).sort((a, b) => a - b)[n >> 1] / 60, share: TYPES.map(t => sum(r => r.count[t]) / doors) };
}

/** Dengan 70 percobaan, pemenang pemula 10% di bawah pemenang pencarian lain, sehingga porsinya menyesatkan. */
const SEARCH = 210;

/** Pencarian acak; pemenangnya diukur ulang pada seed lain supaya tidak menang karena kebetulan. */
function bestPlayer(miss, ban) {
  const rand = rng(99), upTo = max => max * rand() ** 2;
  const tries = Array.from({ length: SEARCH }, () => {
    const w = { life: 10 * 300 ** rand(), calm: upTo(60), shoes: upTo(200), heart: upTo(200), bait: upTo(700), pouch: upTo(700) };
    return { w, coins: measure(miss, player(miss, w, ban), 100, 1).coins };
  }).sort((a, b) => b.coins - a.coins);
  return tries.slice(0, 5).map(t => measure(miss, player(miss, t.w, ban), 1000, 50000)).sort((a, b) => b.coins - a.coins)[0];
}

const pct = x => Math.round(100 * x);
if (!isMainThread) {
  const miss = workerData, best = bestPlayer(miss);
  const without = TYPES.map(t => bestPlayer(miss, t).coins / best.coins);
  const single = TYPES.map(t => measure(miss, () => t, 1000, 50000).coins / best.coins);
  parentPort.postMessage({ best, without, single });
} else {
  // Satu thread per tingkat pemain; hasilnya sama dengan menghitung berurutan.
  const results = await Promise.all([['mahir (1%)', 0.01], ['menengah (3%)', 0.03], ['pemula (6%)', 0.06]].map(async ([name, miss]) => ({ name,
    ...await new Promise((ok, fail) => new Worker(new URL(import.meta.url), { workerData: miss }).once('message', ok).once('error', fail)) })));
  console.log('Aman/Harta/Terkutuk = A/H/T. "tanpa" dan "hanya" dibandingkan dengan strategi terbaik.');
  console.table(Object.fromEntries(results.map(({ name, best, without, single }) => [name, {
    'koin terbaik': Math.round(best.coins), 'menit median': +best.minutes.toFixed(1), 'pilihan A/H/T %': best.share.map(pct).join('/'),
    'pintu sama beruntun %': pct(best.same), 'horde dekat %': pct(best.near), 'tanpa A/H/T %': without.map(pct).join('/'), 'hanya A/H/T %': single.map(pct).join('/') }])));
  for (const { name, best, without, single } of results) {
    assert(without.every(r => r < 0.95), `${name}: ada pintu yang bisa diabaikan tanpa rugi`);
    assert(single.every(r => r < 0.6), `${name}: satu pintu terlalu kuat`);
    assert(best.share.every(x => x > 0.15 && x < 0.6), `${name}: pilihan pintu timpang`);
  }
}
