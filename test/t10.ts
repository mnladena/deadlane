import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOM_TYPES, isPassable, mulberry32, type RoomType } from '../src/dungeon.ts';
import { RELICS, createRun, enterRoom, type Relic } from '../src/sim.ts';
import { TUNING, gapFor } from '../src/tuning.ts';
import { botRoom } from './bot.ts';

/** T10, split by relic combination so the test runner can use one process per part. */
export function t10(part: number, parts: number) {
  test(`T10 bagian ${part + 1}/${parts}: 1.000 seed x kombinasi relic`, () => {
    let rooms = 0, zombies = 0, short = 0;
    for (let combo = part; combo < 16; combo += parts) {
      const relics = RELICS.filter((_, bit) => combo >> bit & 1) as Relic[];
      for (let seed = 0; seed < 1000; seed++) {
        const rand = mulberry32(seed * 16 + combo);
        const s = createRun(seed);
        s.relics = [...relics];
        s.onlyBab = 'kuburan'; // the other chapters have their own test, bab.ts
        const build = (type: RoomType) => {
          s.obstacles = []; // drop the room built before the relics were set
          s.coinItems = [];
          enterRoom(s, type);
        };
        const play = (label: string) => {
          assert.ok(isPassable(s.rows, gapFor(s.floor), s.relics.includes('shoes')), `pemeriksa: seed ${seed}, kombinasi ${combo}`);
          assert.ok(s.rows.some(r => /[LHW]/.test(r)), 'bukan ruangan cadangan');
          const placed = s.rows.filter(r => r.includes('Z')).length;
          const wanted = Math.round(TUNING.zombies[s.hordeLevel] * s.rows.length / 16);
          if (placed < wanted) short++;
          assert.ok(placed > 0 && placed <= wanted && s.rows.every(r => r.split('Z').length <= 2));
          s.events = [];
          botRoom(s, Math.floor(rand() * 3));
          assert.ok(!s.dead && s.immune === 0 && !s.events.includes('stumble') && !s.events.includes('baited') && !s.events.includes('shatter'),
            `bot tersandung: seed ${seed}, kombinasi ${combo}, ${label}`);
          assert.equal(s.events.filter(e => e === 'smash').length, placed, `zombie terlewat: seed ${seed}, kombinasi ${combo}, ${label}`);
          zombies += placed;
          rooms++;
        };
        build('safe');
        assert.equal(s.rows.length, 8);
        play('pembuka');
        // Two more in a row on a random floor, so the door area and its seams are played too.
        s.hordeLevel = seed % 3;
        s.floor = 1 + Math.floor(rand() * 6);
        s.room = (s.floor - 1) * TUNING.roomsPerFloor + 1 + Math.floor(rand() * (TUNING.roomsPerFloor - 1));
        s.baitDebt = relics.includes('bait') && seed % 2 === 0;
        build(ROOM_TYPES[seed % 3]);
        assert.equal(s.rows.length, 16);
        play('ruangan 1');
        play('ruangan 2');
      }
    }
    console.log(`${rooms} ruangan dilalui bot tanpa tersandung, ${zombies} zombie dihantam semua, ${short} ruangan kurang dari jumlah yang diminta`);
  });
}
