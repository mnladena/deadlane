import { findPath, type PathStep } from '../src/dungeon.ts';
import { TUNING as T, STEP, gapFor } from '../src/tuning.ts';
import { has, lightsOut, step, type Action, type Run } from '../src/sim.ts';

export interface BotOptions {
  /** While the lights are out it only knows where the eyes are. */
  blind?: boolean;
  /** Called after every step, with its inputs. */
  watch?: (s: Run, actions: Action[]) => void;
}

/** Follows the checker's path through every zombie of the current room; returns once the next door is crossed. */
export function botRoom(s: Run, doorLane: number, { blind = false, watch }: BotOptions = {}) {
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
    for (let at = s.lane; at !== goal.lane; at += Math.sign(goal.lane - at)) actions.push(goal.lane < at ? 'left' : 'right');
    if (goal.press && pressed < i && until(i) <= T.pressLead) { pressed = i; actions.push(goal.press); }
    for (const j of [i - 1, i]) if (path[j]?.again && again < j && until(j + 0.5) <= T.pressLead) { again = j; actions.push('down'); }
    step(s, actions);
    watch?.(s, actions);
  }
}
