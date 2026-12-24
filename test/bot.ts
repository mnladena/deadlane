import { findPath, type PathStep } from '../src/dungeon.ts';
import { TUNING as T, gapFor } from '../src/tuning.ts';
import { has, step, type Action, type Run } from '../src/sim.ts';

/** Follows the checker's path through every zombie of the current room; returns once the next door is crossed. */
export function botRoom(s: Run, doorLane: number) {
  const path = findPath(s.rows, gapFor(s.floor), has(s, 'shoes'), s.lane, true);
  if (!path) throw new Error(`tidak ada jalur: seed ${s.seed}, ruangan ${s.room}`);
  const room = s.room, first = s.firstRowZ, { spacing, speed } = s;
  let moved = -1, pressed = -1;
  while (s.room === room && !s.dead) {
    const actions: Action[] = [];
    const i = Math.max(0, Math.ceil((s.z - first - T.hitDepth) / spacing));
    const goal: PathStep = path[i] ?? { lane: doorLane, press: null };
    if (moved < i || goal.press === null) {
      moved = i;
      if (goal.lane !== s.lane) actions.push(goal.lane < s.lane ? 'left' : 'right');
    }
    if (goal.press && pressed < i && first + i * spacing - s.z <= T.pressLead * speed) {
      pressed = i;
      actions.push(goal.press);
    }
    step(s, actions);
  }
}
