import { findPath, type PathStep } from '../src/dungeon.ts';
import { TUNING as T, STEP, gapFor } from '../src/tuning.ts';
import { aimPen, has, lightsOut, step, type Action, type Run } from '../src/sim.ts';

export interface BotOptions {
  /** The lane each pen stroke of the room is made to take, just before it would aim by itself; without it the pen takes the bot's own. */
  aim?: number[];
  /** While the lights are out it only knows where the eyes are. */
  blind?: boolean;
  /** Called after every step, with its inputs. */
  watch?: (s: Run, actions: Action[]) => void;
}

/** Follows the checker's path through every zombie of the current room; returns once the next door is crossed. */
export function botRoom(s: Run, doorLane: number, { aim = [], blind = false, watch }: BotOptions = {}) {
  const gap = gapFor(s.floor), shoes = has(s, 'shoes'), room = s.room, first = s.firstRowZ, { spacing, speed } = s;
  const fail = (why: string) => new Error(`${why}: seed ${s.seed}, ruangan ${s.room}, ${s.bab}\n${s.rows.join('\n')}`);
  let path: PathStep[] = [];
  /** Keeps what is planned before row `from` and plans the rest anew. */
  const plan = (from: number, lane: number, slide = 0) => {
    const rest = findPath(s.rows.slice(from), gap, shoes, lane, true, undefined, slide);
    if (!rest) throw fail(`tidak ada jalur dari baris ${from}`);
    path = [...path.slice(0, from), ...rest];
  };
  plan(0, s.lane);
  let pressed = -1, again = -1, dark = false;
  while (s.room === room && !s.dead) {
    const actions: Action[] = [];
    const i = Math.max(0, Math.ceil((s.z - first - T.hitDepth) / spacing));
    const until = (row: number) => (first + row * spacing - s.z) / speed;
    const wasDark = dark;
    dark = blind && lightsOut(s, s.z);
    if (wasDark && !dark && i < s.rows.length) plan(i, s.lane, Math.max(0, s.slide * STEP - until(i) + gap));
    let goal: PathStep = path[i] ?? { lane: doorLane, press: null };
    if (dark) {
      const eyes = (s.rows[i] ?? '').indexOf('Z'), covered = s.slide * STEP > until(i);
      goal = eyes < 0 ? { lane: s.lane, press: null } : { lane: eyes, press: covered ? null : s.slide ? 'down' : 'up' };
    }
    // It does not step into, or across, a lane whose ink still lies beside it.
    const ink = s.strikes.some(e => e.kind === 'pena' && e.lane !== null && e.lane !== s.lane && (e.lane - s.lane) * (e.lane - goal.lane) <= 0 && s.z >= e.from - 0.3 * speed && s.z < e.to);
    const lane = ink ? s.lane : goal.lane;
    const k = s.strikes.filter(e => e.kind === 'pena').findIndex(e => e.lane === null && s.z + speed * STEP >= e.from - T.penLock * speed - 1e-6);
    for (let at = s.lane; at !== lane; at += Math.sign(lane - at)) actions.push(lane < at ? 'left' : 'right');
    if (goal.press && pressed < i && until(i) <= T.pressLead) { pressed = i; actions.push(goal.press); }
    for (const j of [i - 1, i]) if (path[j]?.again && again < j && until(j + 0.5) <= T.pressLead) { again = j; actions.push('down'); }
    const aimed = s.strikes.filter(e => e.lane !== null).length;
    if (k >= 0 && aim[k] !== undefined) aimPen(s, s.strikes[k], aim[k]);
    step(s, actions);
    watch?.(s, actions);
    for (const e of s.strikes.filter(e => e.lane !== null).slice(aimed)) {
      // The row it is about to pass stays as planned; the free first row of the chunk may already serve the new way.
      const from = Math.max(e.chunk * 4, i);
      plan(from, path[from - 1]?.lane ?? goal.lane);
    }
  }
}
