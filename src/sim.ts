// Pure game rules: no DOM, no Three.js, no clock. One call to step() is 1/60 s.
import { ROOM_TYPES, addZombies, generateRoom, mulberry32, pick, shuffle, type Rand, type RoomType } from './dungeon.ts';
import { babFor, darkRows, inkLane, strikesFor, type Bab, type Strike } from './bab.ts';
import { STEP, TUNING as T, gapFor, speedFor, steps } from './tuning.ts';

export type Action = 'left' | 'right' | 'up' | 'down';
export type ObstacleKind = 'L' | 'H' | 'W' | 'Z';
export type Relic = 'shoes' | 'bait' | 'heart' | 'pouch';
export const RELICS: Relic[] = ['shoes', 'bait', 'heart', 'pouch'];
export type GameEvent = 'jump' | 'slide' | 'coin' | 'stumble' | 'baited' | 'relic' | 'payout' | 'door' | 'noisy' | 'floor' | 'dead'
  | 'smash' | 'broken' | 'shield' | 'shatter' | 'closing'
  /** Chapters: the lights dip, go out, come back; the pocong land; the pen aims, then draws. */
  | 'dip' | 'dark' | 'light' | 'tok' | 'aim' | 'draw';

export interface Coin { lane: number; z: number }
/** `hit` means done with: touched, or a zombie left behind or beside a smashed one. `smashed` is the tick a zombie was knocked away. `line`: one of a tight line. `alt`: the lane it hops to and back from; it always ends in `lane`. */
export interface Obstacle { lane: number; z: number; kind: ObstacleKind; hit: boolean; smashed?: number; line?: boolean; alt?: number }
/** A chapter's rule at work between two places on the road. `lane` is the pen's, null until it has aimed; `hit`: this stroke has tripped the player. */
export interface StrikeAt { kind: Strike['kind']; chunk: number; from: number; to: number; lane: number | null; hit: boolean }
/** `relic` is what the cursed door shows; null once every relic is owned. */
export interface Door { z: number; order: RoomType[]; relic: Relic | null }
export interface DoorChoice { room: number; floor: number; order: RoomType[]; type: RoomType; relic: Relic | null; bounty: number; hordeBefore: number }
export interface Payout { tick: number; bounty: number; multiplier: number; factor: number; total: number }

export interface Run {
  seed: number; tick: number; z: number; speed: number; dead: boolean;
  lane: number; x: number; air: number; slide: number; jumpBuffered: boolean; immune: number;
  hordeLevel: number; coins: number;
  obstacles: Obstacle[]; coinItems: Coin[];
  floor: number; room: number; roomType: RoomType; rows: string[]; firstRowZ: number; spacing: number;
  /** What each door would pay if chosen next. */
  bounties: Record<RoomType, number>;
  /** Where this room's bounty and relic are handed over; rewardZ is Infinity while there is nothing to hand over. */
  payZ: number; rewardZ: number; rewardBounty: number; rewardRelic: Relic | null;
  /** The latest payout and the tick a treasure door last drew the horde closer, for the HUD. */
  payout: Payout | null; noisyTick: number;
  door: Door; choices: DoorChoice[];
  relics: Relic[]; stumbledThisFloor: boolean; baitDebt: boolean;
  /** Coins dropped by the latest stumble, for the HUD. */
  leaked: number;
  /** Zombies smashed in a row, the best of the run, and the length of the chain that broke last. */
  chain: number; bestChain: number; lostChain: number; shield: boolean;
  /** Where the lesson's row of zombies stands; null in a run without the lesson. */
  lessonZ: number | null;
  /** The chapter of this floor, and the one every floor uses on trial (`?bab=`). */
  bab: Bab; onlyBab: Bab | null;
  strikes: StrikeAt[];
  mapRand: Rand; doorRand: Rand; zombieRand: Rand; babRand: Rand;
  /** Appended by step(), drained by whoever presents the game. */
  events: GameEvent[];
}

/** `lesson` puts a row of three zombies before the first room, which is otherwise the same: no random number is used. `onlyBab` starts at floor 2 and stays in that chapter. */
export function createRun(seed: number, lesson = false, onlyBab: Bab | null = null): Run {
  const s: Run = {
    seed, tick: 0, z: 0, speed: 0, dead: false,
    lane: 1, x: 1, air: 0, slide: 0, jumpBuffered: false, immune: 0,
    hordeLevel: 0, coins: 0, obstacles: [], coinItems: [],
    floor: onlyBab ? 2 : 1, room: onlyBab ? T.roomsPerFloor : 0, roomType: 'safe', rows: [], firstRowZ: 0, spacing: 0,
    bounties: { safe: 0, treasure: 0, cursed: 0 }, payZ: 0, rewardZ: Infinity, rewardBounty: 0, rewardRelic: null,
    payout: null, noisyTick: -Infinity, door: { z: 0, order: [], relic: null }, choices: [],
    relics: [], stumbledThisFloor: false, baitDebt: false, leaked: 0,
    chain: 0, bestChain: 0, lostChain: 0, shield: false, lessonZ: null,
    bab: 'kuburan', onlyBab, strikes: [],
    mapRand: mulberry32(seed), doorRand: mulberry32(seed ^ 0x5bd1e995), zombieRand: mulberry32(seed ^ 0x2c1b3c6d), babRand: mulberry32(seed ^ 0x6a09e667), events: [],
  };
  if (lesson) s.z = s.lessonZ = T.lessonRun * speedFor(s.floor);
  enterRoom(s, 'safe');
  if (lesson) for (const lane of [0, 1, 2]) s.obstacles.push({ lane, z: s.z, kind: 'Z', hit: false });
  s.z = 0;
  return s;
}

/** Metres to the lesson's row, or Infinity once it is smashed or when there is none. */
const lessonAhead = (s: Run) => s.lessonZ === null || s.chain || s.z >= s.lessonZ ? Infinity : s.lessonZ - s.z;

/** True while the lesson must not go on: the row is close and the player neither jumps nor slides. Skip step() then. */
export function lessonWaits(s: Run, actions: readonly Action[] = []) {
  const ahead = lessonAhead(s);
  // A jump or slide that ends on the very step that touches the row would come too late.
  const spare = ahead - s.speed * STEP < T.hitDepth ? 1 : 0;
  return ahead <= T.lessonStop * s.speed && Math.max(s.air, s.slide) <= spare && !s.jumpBuffered
    && !actions.some(a => a === 'up' || a === 'down');
}

export const lessonCue = (s: Run) => lessonWaits(s) || (lessonAhead(s) <= T.lessonCue * s.speed && !s.air && !s.slide);

export const has = (s: Run, r: Relic) => s.relics.includes(r);

export function makeDoor(rand: Rand, z: number, unavailable: readonly Relic[]): Door {
  const order = shuffle(rand, [...ROOM_TYPES]);
  return { z, order, relic: pick(rand, RELICS.filter(r => !unavailable.includes(r))) ?? null };
}

/** Builds the room that starts at the current position, using the current floor. */
export function enterRoom(s: Run, type: RoomType, relic: Relic | null = null, bounty = 0) {
  const gap = gapFor(s.floor), longSlide = has(s, 'shoes'), opening = s.room === 0;
  s.speed = speedFor(s.floor);
  s.spacing = gap * s.speed;
  s.roomType = type;
  const first = s.room % T.roomsPerFloor === 0;
  s.bab = s.onlyBab ?? babFor(s.seed, s.floor);
  const strikes = strikesFor(s.babRand, s.bab, type, first);
  const { rows } = generateRoom(s.mapRand, type, gap, longSlide, s.baitDebt ? T.baitDensity : 0,
    (opening ? T.openingChunks : T.chunksPerRoom) - strikes.filter(e => e.rows).length, strikes, s.lane);
  s.rows = addZombies(s.zombieRand, rows, gap, longSlide, s.lane, Math.round(T.zombies[s.hordeLevel] * rows.length / 16), opening, strikes);
  s.baitDebt = false;
  s.firstRowZ = s.z + T.doorAfter * s.speed;
  s.obstacles = s.obstacles.filter(o => o.z > s.z - 5);
  const rowZ = (i: number) => s.firstRowZ + i * s.spacing;
  s.strikes = strikes.flatMap(e => {
    const at = e.chunk * 4, dark = darkRows(e);
    // No lantern on a dark row (never seen in tests): the lights stay on.
    if (e.kind === 'lampu' && !dark.every(i => s.rows[i].includes('Z'))) return [];
    const [from, to] = e.kind === 'lampu' ? [rowZ(dark[0] - 0.5), rowZ(dark[1]) + T.hitDepth]
      : e.kind === 'pena' ? [rowZ(at + 0.5), rowZ(at + 0.5 + T.penRows)] : [rowZ(at), rowZ(at + 2)];
    return [{ kind: e.kind, chunk: e.chunk, from, to, lane: null, hit: false }];
  });
  const inLine = (i: number) => s.strikes.some(e => e.kind === 'barisan' && e.chunk === i >> 2);
  s.rows.forEach((row, i) => [...row].forEach((cell, lane) => {
    const z = rowZ(i);
    if (cell === 'o') {
      const n = T.coinsPerCell[type];
      for (let k = 0; k < n; k++) s.coinItems.push({ lane, z: z + (k - (n - 1) / 2) * T.coinSpacing });
    } else if (cell === 'B' || (cell === 'Z' && inLine(i))) {
      for (const half of cell === 'B' ? [0, 0.5] : [0]) s.obstacles.push({ lane, z: rowZ(i + half), kind: 'Z', hit: false, line: true });
    } else if (cell !== '.') s.obstacles.push({ lane, z, kind: cell as ObstacleKind, hit: false });
  }));
  if (s.bab === 'kampung') {
    // On the first page only every second pocong that has room changes lanes.
    let n = 0;
    for (const o of s.obstacles) {
      const row = s.rows[rowOf(s, o.z)];
      const free = o.kind === 'Z' && row ? [o.lane - 1, o.lane + 1].filter(l => row[l] === '.' || row[l] === 'o') : [];
      if (free.length && (n++ % 2 === 0 || !first)) o.alt = pick(s.babRand, free);
    }
  }
  const lastRowZ = s.firstRowZ + (s.rows.length - 1) * s.spacing;
  s.payZ = lastRowZ + 2 * T.hitDepth;
  s.rewardZ = relic || bounty ? s.payZ : Infinity;
  s.rewardRelic = relic;
  s.rewardBounty = bounty;
  s.door = makeDoor(s.doorRand, lastRowZ + T.doorBefore * s.speed, relic ? [...s.relics, relic] : s.relics);
}

const rowOf = (s: Run, z: number) => Math.round((z - s.firstRowZ) / s.spacing);
/** Rises by one each time the pocong land, and is `i` when those of row `i` land for the last time. */
const beatAt = (s: Run, z: number) => (z - s.firstRowZ + T.hopLand * s.speed) / s.spacing;
/** Where a pocong is while the player is at `z`: its place across the lanes, and 0..1 how high it hops. */
export function pocongAt(s: Run, o: Obstacle, z: number) {
  const beat = beatAt(s, z), left = rowOf(s, o.z) - Math.floor(beat), share = T.hopTime * s.speed / s.spacing;
  if (left <= 0) return { x: o.lane, up: 0 };
  const lane = (landings: number) => landings % 2 ? o.alt ?? o.lane : o.lane;
  const t = Math.max(0, (beat - Math.floor(beat) - 1 + share) / share);
  return { x: lane(left) + (lane(left - 1) - lane(left)) * t, up: 4 * t * (1 - t) };
}
/** How far the pen has drawn while the player is at `z`; `from` before it touches the road. */
export function penTip(s: Run, e: StrikeAt, z: number) {
  const done = (z - e.from + (T.penLock - T.penDrop) * s.speed) / (T.penDraw * s.speed);
  return e.lane === null ? e.from : e.from + (e.to - e.from) * Math.min(1, Math.max(0, done));
}
/** The pen commits to a lane: from here on it is as good as a wall for the path checker. */
export function aimPen(s: Run, e: StrikeAt, lane: number) {
  e.lane = lane;
  s.rows = inkLane(s.rows, e.chunk, lane);
  s.events.push('aim');
}
/** True while the road is dark: the lights are out and only eyes and coins show. */
export const lightsOut = (s: Run, z: number) => s.strikes.some(e => e.kind === 'lampu' && z >= e.from && z < e.to);

/** Moves the chapter's rule along. `before` is where the player was a step ago. */
function strike(s: Run, before: number) {
  const passed = (z: number) => before < z && s.z >= z;
  if (s.bab === 'kampung' && Math.floor(beatAt(s, s.z)) > Math.floor(beatAt(s, before))
    && s.obstacles.some(o => o.kind === 'Z' && !o.hit && o.z > s.z && o.z < s.z + 60)) s.events.push('tok');
  for (const e of s.strikes) {
    if (e.kind === 'lampu') {
      if (passed(e.from - T.lampCue * s.speed) || passed(e.from - T.lampCue / 2 * s.speed)) s.events.push('dip');
      if (passed(e.from)) s.events.push('dark');
      if (passed(e.to)) s.events.push('light');
    } else if (e.kind === 'pena') {
      if (e.lane === null && s.z >= e.from - T.penLock * s.speed) aimPen(s, e, Math.round(s.x)); // where the body is seen, as at a door line
      if (passed(e.from - (T.penLock - T.penDrop) * s.speed)) s.events.push('draw');
      // Whatever the ink reaches is struck out of the story: gone, neither smashed nor missed.
      const tip = penTip(s, e, s.z), gone = (o: Coin) => o.lane === e.lane && o.z > e.from && o.z < tip;
      if (tip > e.from && s.z < e.from) {
        s.obstacles = s.obstacles.filter(o => !gone(o));
        s.coinItems = s.coinItems.filter(c => !gone(c));
      }
    }
  }
}

function startJump(s: Run) {
  s.air = steps(T.jumpTime);
  s.slide = 0;
  s.jumpBuffered = false;
  s.events.push('jump');
}

function input(s: Run, a: Action) {
  if (a === 'left') s.lane = Math.max(0, s.lane - 1);
  else if (a === 'right') s.lane = Math.min(2, s.lane + 1);
  else if (a === 'up') {
    if (s.slide > 0 && has(s, 'shoes')) return;
    if (s.air === 0) startJump(s);
    else if (s.air <= steps(T.jumpBuffer)) s.jumpBuffered = true;
  } else {
    s.air = 0;
    s.jumpBuffered = false;
    s.slide = steps(has(s, 'shoes') ? T.longSlideTime : T.slideTime);
    s.events.push('slide');
  }
}

function move(s: Run) {
  s.z += s.speed * STEP;
  const dx = s.lane - s.x, max = 1 / steps(T.laneTime);
  s.x = Math.abs(dx) <= max + 1e-9 ? s.lane : s.x + Math.sign(dx) * max;
  if (s.slide > 0) s.slide--;
  if (s.immune > 0) s.immune--;
  if (s.air > 0 && --s.air === 0 && s.jumpBuffered) startJump(s);
}

const coinFactor = (s: Run) => has(s, 'pouch') ? T.leakCoinFactor : 1;

function collect(s: Run) {
  const reach = T.laneReach + (has(s, 'shoes') ? 1 : 0);
  s.coinItems = s.coinItems.filter(c => {
    const touched = Math.abs(c.z - s.z) < T.coinDepth && Math.abs(c.lane - s.x) < reach;
    if (touched) { s.coins += T.multipliers[s.hordeLevel] * coinFactor(s); s.events.push('coin'); }
    return !touched && c.z > s.z - 5;
  });
}

function clears(s: Run, kind: ObstacleKind) {
  if (kind === 'L') return s.air > 0;
  if (kind === 'H') return s.slide > 0;
  if (kind === 'Z') return s.air > 0 || s.slide > 0;
  return s.air > 0 && s.hordeLevel === 2 && has(s, 'heart');
}

function breakChain(s: Run) {
  if (!s.chain) return;
  s.lostChain = s.chain;
  s.chain = 0;
  s.events.push('broken');
}

/** A jump or slide through a zombie knocks it away and adds to what the end of the room pays. */
function smash(s: Run) {
  for (const o of s.obstacles) {
    if (o.kind !== 'Z' || o.hit) continue;
    if (o.z <= s.z - T.hitDepth) { o.hit = true; breakChain(s); continue; }
    if (o.z - s.z >= T.hitDepth || Math.abs(o.lane - s.x) >= T.laneReach || !clears(s, 'Z')) continue;
    // One smash settles the whole row.
    for (const other of s.obstacles) if (other.kind === 'Z' && other.z === o.z) other.hit = true;
    o.smashed = s.tick;
    s.bestChain = Math.max(s.bestChain, ++s.chain);
    s.rewardBounty += Math.min(s.chain, T.chainCap);
    s.rewardZ = s.payZ;
    s.events.push('smash');
    if (s.chain % T.shieldEvery === 0 && !s.shield) { s.shield = true; s.events.push('shield'); }
  }
}

function collide(s: Run) {
  if (s.immune > 0) return;
  const o = s.obstacles.find(o => !o.hit && Math.abs(o.z - s.z) < T.hitDepth
    && Math.abs(o.lane - s.x) < T.laneReach && !clears(s, o.kind))
    // Wet ink trips whoever stands or slides on it, once per stroke.
    ?? s.strikes.find(e => e.kind === 'pena' && e.lane !== null && !e.hit && !s.air && s.z >= e.from && s.z < e.to && Math.abs(e.lane - s.x) < T.laneReach);
  if (!o) return;
  o.hit = true;
  breakChain(s);
  if (s.shield) {
    s.shield = false;
    s.immune = steps(T.immuneTime);
    s.events.push('shatter');
    return;
  }
  if (s.hordeLevel === 2) {
    s.dead = true;
    s.events.push('dead');
    return;
  }
  s.leaked = has(s, 'pouch') ? Math.floor(s.coins * T.leakShare) : 0;
  s.coins -= s.leaked;
  if (has(s, 'bait') && !s.stumbledThisFloor) {
    s.baitDebt = true;
    s.events.push('baited');
  } else {
    s.hordeLevel++;
    s.events.push('stumble');
  }
  s.stumbledThisFloor = true;
  s.immune = steps(T.immuneTime);
}

const floorOf = (room: number) => 1 + Math.floor(room / T.roomsPerFloor);

/** What the door alone does to the horde. */
function doorHorde(s: Run, type: RoomType) {
  if (type === 'safe' && s.hordeLevel === 1 && has(s, 'heart')) return 1;
  return Math.min(2, Math.max(0, s.hordeLevel + T.hordeOnEnter[type]));
}

/** The horde level after walking through a door of this type right now, new floor included. */
export function hordeAfter(s: Run, type: RoomType) {
  const next = floorOf(s.room + 1), closer = next > s.floor && next >= T.hordeFromFloor;
  return Math.min(2, doorHorde(s, type) + (closer ? 1 : 0));
}

function progress(s: Run) {
  if (s.z >= s.rewardZ) {
    s.rewardZ = Infinity;
    // Bounty first: a pouch won here does not double the coins it arrives with.
    if (s.rewardBounty) {
      const multiplier = T.multipliers[s.hordeLevel], factor = coinFactor(s), total = s.rewardBounty * multiplier * factor;
      s.coins += total;
      s.payout = { tick: s.tick, bounty: s.rewardBounty, multiplier, factor, total };
      s.events.push('payout');
    }
    if (s.rewardRelic) { s.relics.push(s.rewardRelic); s.events.push('relic'); }
    s.rewardBounty = 0;
    s.rewardRelic = null;
  }
  if (s.z < s.door.z) return;
  const type = s.door.order[Math.round(s.x)];
  const relic = type === 'cursed' ? s.door.relic : null;
  const hordeBefore = s.hordeLevel, byDoor = doorHorde(s, type), horde = hordeAfter(s, type);
  s.room++;
  const floor = floorOf(s.room);
  s.events.push('door');
  if (floor !== s.floor) {
    s.floor = floor;
    s.stumbledThisFloor = false;
    s.events.push('floor');
  }
  const bounty = s.bounties[type];
  // Waiting in safe rooms must not fatten the other doors.
  if (type !== 'safe') for (const t of ROOM_TYPES) s.bounties[t] += T.bountyPerSkip;
  s.bounties[type] = 0;
  s.choices.push({ room: s.room, floor, order: s.door.order, type, relic, bounty, hordeBefore });
  s.hordeLevel = horde;
  if (byDoor > hordeBefore) { s.noisyTick = s.tick; s.events.push('noisy'); }
  if (horde > byDoor) s.events.push('closing');
  enterRoom(s, type, relic, bounty);
}

export function step(s: Run, actions: readonly Action[] = []) {
  if (s.dead) return;
  s.tick++;
  for (const a of actions) input(s, a);
  const before = s.z;
  move(s);
  strike(s, before);
  collect(s); // before collide: a fatal step still pays, at the old multiplier
  smash(s);
  collide(s);
  if (!s.dead) progress(s);
}
