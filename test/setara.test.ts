// The graveyard must stay exactly v0.3.1: these numbers were made by the v0.3.1 simulation itself, with the same code below.
import test from 'node:test';
import assert from 'node:assert/strict';
import { findPath, mulberry32 } from '../src/dungeon.ts';
import * as sim from '../src/sim.ts';
import { TUNING as T, gapFor } from '../src/tuning.ts';

type Sim = Pick<typeof sim, 'createRun' | 'enterRoom' | 'step' | 'has'>;
/** Hash of every step of 160 runs: `bab2` starts on floor 2 as `?bab=kuburan` does, otherwise only floor 1 counts. The bot errs now and then. */
export function trace({ createRun, enterRoom, step, has }: Sim, bab2: boolean, old = false) {
  let hash = 2166136261, count = 0;
  const add = (v: unknown) => { for (const c of String(v)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619); };
  for (let seed = 0; seed < 160; seed++) {
    const relics = sim.RELICS.filter((_, bit) => seed % 16 >> bit & 1), rand = mulberry32(seed + 5);
    const s = bab2 && !old ? createRun(seed, false, 'kuburan') : createRun(seed);
    if (bab2 && old) {
      // v0.3.1 has no way to start on floor 2, so its first room is built again with fresh random numbers.
      const fresh = createRun(seed);
      Object.assign(s, { floor: 2, room: 3, obstacles: [], coinItems: [], rewardZ: Infinity, mapRand: mulberry32(seed), doorRand: mulberry32(seed ^ 0x5bd1e995), zombieRand: mulberry32(seed ^ 0x2c1b3c6d), bounties: fresh.bounties });
      enterRoom(s, 'safe');
    }
    s.relics = [...relics];
    for (let room = s.room, end = bab2 ? 21 : 3; room < end && !s.dead; room++) {
      const path = findPath(s.rows, gapFor(s.floor), has(s, 'shoes'), s.lane, true) ?? [], first = s.firstRowZ, { spacing, speed } = s, exit = Math.floor(rand() * 3);
      add(s.rows.join() + s.door.order + s.door.relic + s.floor + s.speed);
      let pressed = -1;
      while (s.room === room && !s.dead) {
        const i = Math.max(0, Math.ceil((s.z - first - T.hitDepth) / spacing)), goal = path[i] ?? { lane: exit, press: null }, actions: sim.Action[] = [];
        if (goal.lane !== s.lane) actions.push(goal.lane < s.lane ? 'left' : 'right');
        if (goal.press && pressed < i && first + i * spacing - s.z <= T.pressLead * speed) { pressed = i; if (rand() > 0.02) actions.push(goal.press); }
        step(s, actions);
        count++;
        if (s.room === end) break; // behind this door the next chapter may differ
        add([s.tick, s.z, s.x, s.lane, s.air, s.slide, s.immune, s.hordeLevel, s.coins, s.chain, s.shield, s.rewardBounty, s.relics, s.obstacles.length, s.coinItems.length, s.dead, s.events.splice(0)]);
      }
    }
  }
  return `${count} ${hash >>> 0}`;
}

test('T25 Bab 1 dan ?bab=kuburan sama langkah demi langkah dengan v0.3.1', () => {
  assert.equal(trace(sim, false), '395329 3600446152');
  assert.equal(trace(sim, true), '1781974 2338384389');
});
