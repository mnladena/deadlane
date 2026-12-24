// Simulasi teoretis pilihan pintu. Bukan playtest manusia.
// Jalankan: node tools/sim-doors.mjs (Node 20+)
import assert from 'node:assert/strict';

const RULES = {
  rowsPerRoom: 24, roomsPerFloor: 5, doorSeconds: 3,
  density: { safe: 0.4, treasure: 0.8 },
  loot: { safe: 0.25, treasure: 3 }, // rata-rata koin per baris
  hordeOnEnter: { safe: -1, treasure: 0 },
  mult: [1, 2, 4],
};
const CP0_RULES = { ...RULES, loot: { safe: 1, treasure: 3 }, mult: [1, 2, 3] };
const COLLECTED = 0.7; // asumsi: 70% koin terambil
const gap = floor => Math.max(0.6, 1 - 0.1 * (floor - 1));

function rng(seed) { // mulberry32
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// miss = peluang tersandung per baris berisi rintangan di lantai 1
function run(seed, miss, policy, R) {
  const rand = rng(seed);
  let horde = 0, score = 0, time = 0;
  for (let room = 0; room < 200; room++) {
    const floor = 1 + Math.floor(room / R.roomsPerFloor);
    const door = room === 0 ? 'safe' : policy(horde);
    if (room > 0) {
      time += R.doorSeconds;
      horde = Math.min(2, Math.max(0, horde + R.hordeOnEnter[door]));
    }
    let immuneRows = 0;
    for (let i = 0; i < R.rowsPerRoom; i++) {
      time += gap(floor);
      score += R.loot[door] * R.mult[horde] * COLLECTED;
      if (immuneRows-- > 0) continue;
      if (rand() < R.density[door] && rand() < miss * (1 + 0.35 * (floor - 1))) {
        if (horde === 2) return { score, time };
        horde++; immuneRows = 1;
      }
    }
  }
  return { score, time };
}

const policies = {
  selaluAman: () => 'safe',
  selaluHarta: () => 'treasure',
  amanSaatMenempel: horde => (horde === 2 ? 'safe' : 'treasure'),
  amanSaatDekat: horde => (horde >= 1 ? 'safe' : 'treasure'),
};

function summarize(R, n = 4000) {
  const out = {};
  for (const [name, policy] of Object.entries(policies)) {
    out[name] = {};
    for (const miss of [0.01, 0.03, 0.06]) {
      const rs = Array.from({ length: n }, (_, i) => run(i + 1, miss, policy, R));
      const times = rs.map(r => r.time).sort((a, b) => a - b);
      out[name][miss] = { score: Math.round(rs.reduce((s, r) => s + r.score, 0) / n), min: +(times[n >> 1] / 60).toFixed(1) };
    }
  }
  return out;
}
const show = t => console.table(Object.fromEntries(Object.entries(t).map(([k, v]) =>
  [k, Object.fromEntries(Object.entries(v).map(([m, r]) => [`miss ${m}`, `${r.score} / ${r.min} mnt`]))])));

assert.deepEqual(run(7, 0.03, policies.selaluHarta, RULES), run(7, 0.03, policies.selaluHarta, RULES));
const now = summarize(RULES);
for (const miss of [0.01, 0.03, 0.06]) {
  const pure = Math.max(now.selaluAman[miss].score, now.selaluHarta[miss].score);
  assert(now.amanSaatMenempel[miss].score > pure && now.amanSaatDekat[miss].score > pure, `satu pintu dominan pada miss ${miss}`);
}
console.log('Aturan awal CP0 (skor rata-rata / durasi median)'); show(summarize(CP0_RULES));
console.log('Aturan CP1'); show(now);
