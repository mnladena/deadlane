import test from 'node:test';
import assert from 'node:assert/strict';
import { darkRows, type Bab } from '../src/bab.ts';
import { ROOM_TYPES, findPath, isPassable, mulberry32 } from '../src/dungeon.ts';
import { RELICS, createRun, enterRoom, has, type Relic, type Run } from '../src/sim.ts';
import { TUNING as T, gapFor } from '../src/tuning.ts';
import { botRoom } from './bot.ts';

export const zombiesIn = (rows: readonly string[]) => rows.join('').replaceAll('B', 'ZZ').split('Z').length - 1;

/** The room of one seed: door type, horde, relics, page and floors 2 to 7 all take turns. */
export function roomFor(bab: Bab, seed: number, shift = 0): Run {
  const s = createRun(seed, false, bab), n = seed + shift * 7919;
  s.relics = RELICS.filter((_, bit) => n % 16 >> bit & 1) as Relic[];
  s.floor = 2 + Math.floor(n / 16) % 6;
  s.room = (s.floor - 1) * T.roomsPerFloor + Math.floor(n / 96) % 3;
  s.hordeLevel = Math.floor(n / 5) % 3;
  s.lane = s.x = Math.floor(n / 7) % 3;
  s.baitDebt = has(s, 'bait') && n % 32 > 15;
  s.obstacles = [];
  s.coinItems = [];
  enterRoom(s, ROOM_TYPES[n % 3]);
  return s;
}

/** 1.000 seeds of one chapter: every room is passable, and a perfect bot never trips and smashes every zombie. */
export function babTest(bab: Bab) {
  test(`T26 ${bab}: 1.000 seed, pemeriksa jalur dan bot sempurna`, () => {
    const ways = bab === 'pasar' ? [0, 1] : [0]; // the second plays blind in the dark
    const seen = { rooms: 0, strikes: 0, smashed: 0, alt: 0, still: 0, over: 0 };
    for (let seed = 0; seed < 1000; seed++) for (const way of ways) {
      const s = roomFor(bab, seed), rand = mulberry32(seed);
      for (const page of [0, 1]) {
        const label = `${bab} seed ${seed}, cara ${way}, halaman ${page}\n${s.rows.join('\n')}`, onFirst = s.room % 3 === 0;
        const gap = gapFor(s.floor), shoes = has(s, 'shoes'), wanted = T.zombies[s.hordeLevel], placed = zombiesIn(s.rows);
        assert.equal(s.rows.length, 16, label);
        assert.ok(s.rows.some(r => /[LHW]/.test(r)), label);
        const strikes = s.strikes.map(e => ({ kind: e.kind, chunk: e.chunk }));
        assert.ok(isPassable(s.rows, gap, shoes) && findPath(s.rows, gap, shoes, s.lane, true), `pemeriksa: ${label}`);
        const own = bab === 'kampung' || (bab === 'pasar' && s.roomType === 'cursed') ? 0 : onFirst ? 1 : 2;
        assert.equal(strikes.length, own, label);
        assert.ok(strikes.every(e => e.chunk > 0), label);
        // Under way before the door cards show.
        for (const e of s.strikes) assert.ok(e.from <= s.door.z - T.doorSight * s.speed + 1e-6, label);
        const minimum = bab === 'sekolah' ? own * 5 : 0;
        assert.ok(placed <= Math.max(wanted, minimum), label);
        if (placed < wanted) seen.over++;
        for (const e of strikes) if (e.kind === 'lampu') {
          const [one, two] = darkRows(e);
          assert.ok(s.rows[one].includes('Z') && s.rows[two].includes('Z'), `lentera: ${label}`);
          assert.match(s.rows[two + 1][s.rows[two].indexOf('Z')], /[.o]/, `baris sesudah gelap: ${label}`);
        }
        for (const o of s.obstacles) if (o.kind === 'Z') { if (o.alt === undefined) seen.still++; else seen.alt++; }
        s.events = [];
        const before = s.obstacles.filter(o => o.kind === 'Z').length;
        botRoom(s, Math.floor(rand() * 3), { blind: way === 1 });
        assert.ok(!s.dead && s.immune === 0 && !s.events.some(e => e === 'stumble' || e === 'baited' || e === 'shatter'), `tersandung: ${label}`);
        assert.equal(s.events.includes('broken'), false, `rantai putus: ${label}`);
        assert.equal(s.events.filter(e => e === 'smash').length, before, `zombie terlewat: ${label}`);
        seen.rooms++; seen.strikes += strikes.length; seen.smashed += before;
      }
    }
    console.log(`${bab}: ${seen.rooms} ruangan, ${seen.strikes} kejadian, ${seen.smashed} zombie dihantam semua, ${seen.over} ruangan kurang dari jumlah horde, bayangan pindah/di tempat ${seen.alt}/${seen.still}`);
  });
}
