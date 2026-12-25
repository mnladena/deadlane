// Mencari momen alami (seed + masukan) untuk perbandingan gaya. Hasil: tools/gaya-momen.json
// Jalankan: node --experimental-strip-types tools/gaya-momen.mjs [baru]
// `baru` hanya mencari `cepat` (lantai 5+) dan `bab` (sebelum lantai berganti), momen lain di berkas dibiarkan.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRun, step, has } from '../src/sim.ts';
import { findPath, mulberry32 } from '../src/dungeon.ts';
import { TUNING as T, gapFor } from '../src/tuning.ts';

const BARU = process.argv[2] === 'baru', best = {};
const offer = (name, score, seed, tick, log, note) => {
  if (score > 0 && score > (best[name]?.score ?? 0)) best[name] = { score, seed, tick, log: log.map(l => [...l]), note };
};
for (let seed = 1; seed <= (BARU ? 500 : 6000); seed++) {
  const s = createRun(seed), log = [], rand = mulberry32(seed + 99);
  for (let r = 0; r < (BARU ? 16 : 5) && !s.dead; r++) {
    const path = findPath(s.rows, gapFor(s.floor), has(s, 'shoes'), s.lane, true);
    if (!path) break;
    const room = s.room, first = s.firstRowZ, { spacing, speed } = s, doorLane = Math.floor(rand() * 3);
    let moved = -1, pressed = -1;
    while (s.room === room && !s.dead) {
      const actions = [], i = Math.max(0, Math.ceil((s.z - first - T.hitDepth) / spacing));
      const goal = path[i] ?? { lane: doorLane, press: null };
      if (moved < i || goal.press === null) { moved = i; if (goal.lane !== s.lane) actions.push(goal.lane < s.lane ? 'left' : 'right'); }
      if (goal.press && pressed < i && first + i * spacing - s.z <= T.pressLead * speed) { pressed = i; actions.push(goal.press); }
      for (const a of actions) log.push([s.tick, a]);
      step(s, actions);
      const near = s.obstacles.filter(o => !o.hit && o.z - s.z > 3 && o.z - s.z < 25);
      const n = k => near.filter(o => o.kind === k).length;
      const coins = s.coinItems.filter(c => c.z - s.z > 3 && c.z - s.z < 25);
      const lanes = new Set(near.map(o => o.lane)).size;
      const still = s.x === s.lane && s.air === 0 && s.slide === 0;
      const dark = s.roomType === 'cursed', doorAhead = s.door.z - s.z;
      if (BARU) {
        const info = { near: near.map(o => [o.kind, o.lane, +(o.z - s.z).toFixed(1)]), x: s.x, floor: s.floor, speed: s.speed, horde: s.hordeLevel };
        if (!dark && s.floor >= 5 && s.speed === 16 && still && n('L') && n('H') && n('W') && coins.length)
          offer('cepat', 10 + n('Z') + lanes + (s.hordeLevel === 1 ? 2 : 0) + Math.min(...near.filter(o => o.kind === 'W').map(o => o.z - s.z)) / 8, seed, s.tick, log, info);
        if (!dark && s.room % T.roomsPerFloor === 2 && still && s.x === 1 && Math.abs(doorAhead - s.speed) < .1)
          offer('bab', 10 + (s.hordeLevel === 1 ? 2 : 0) + (s.door.order[1] !== 'cursed' ? 3 : 0) - s.floor, seed, s.tick, log, { ...info, doorAhead, order: s.door.order });
        continue;
      }
      // Baris terdepan tidak boleh menutupi baris belakang: dinding yang jauh lebih baik.
      if (!dark && s.hordeLevel === 1 && still && n('L') && n('H') && n('W') && n('Z') >= 2 && coins.length) {
        const wall = Math.min(...near.filter(o => o.kind === 'W').map(o => o.z - s.z)), zed = Math.min(...near.filter(o => o.kind === 'Z').map(o => o.z - s.z));
        offer('lari', 10 + lanes + wall / 5 - Math.abs(zed - 9) / 3 + Math.min(coins.length, 4) / 2 - Math.max(0, near.length - 6), seed, s.tick, log, { near: near.map(o => [o.kind, o.lane, +(o.z - s.z).toFixed(1)]), coins: coins.length, x: s.x, floor: s.floor });
      }
      const hit = s.obstacles.find(o => o.smashed !== undefined && s.tick - o.smashed === 9);
      if (!dark && hit && s.chain === 10 && s.shield && s.hordeLevel === 2)
        offer('hantam', 10 + near.length / 5 + (s.air > 0 ? 3 : 0) + (s.x === 1 ? 2 : 0) + n('W') / 4, seed, s.tick, log, { near: near.map(o => [o.kind, o.lane, +(o.z - s.z).toFixed(1)]), x: s.x, air: s.air });
      if (!dark && still && Math.abs(doorAhead - 1.35 * s.speed) < .1 && s.x === 1) offer('pintu', 10 + (s.bounties.cursed > 0) + (s.bounties.treasure > 0) + s.hordeLevel / 2 + (s.rewardZ < Infinity && s.rewardZ > s.z ? 2 : 0), seed, s.tick, log, { doorAhead, order: s.door.order, bounties: { ...s.bounties } });
      const far = s.obstacles.filter(o => o.kind === 'Z' && o.z - s.z > T.darkSight * s.speed + .5 && o.z - s.z < 33), close = near.filter(o => o.z - s.z < T.darkSight * s.speed);
      if (dark && still && far.length) offer('gelap', 10 + far.length * 2 + new Set(close.map(o => o.kind)).size + (s.hordeLevel === 1 ? 1 : 0), seed, s.tick, log, { near: close.map(o => [o.kind, o.lane, +(o.z - s.z).toFixed(1)]), far: far.map(o => [o.lane, +(o.z - s.z).toFixed(1)]), x: s.x, horde: s.hordeLevel });
    }
  }
}
for (const [k, v] of Object.entries(best)) console.log(k, v.score.toFixed(1), 'seed', v.seed, 'tick', v.tick, JSON.stringify(v.note));
const lama = BARU ? JSON.parse(readFileSync('tools/gaya-momen.json', 'utf8')) : {};
writeFileSync('tools/gaya-momen.json', JSON.stringify({ ...lama, ...best }));
