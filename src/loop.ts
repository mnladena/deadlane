// Turns uneven frame times into fixed steps, and owns pause and the resume countdown.
import { STEP } from './tuning.ts';
import type { Action } from './sim.ts';

export class Loop {
  acc = 0;
  paused = false;
  countdown = 0;
  private queue: Action[] = [];

  press(a: Action) { if (!this.paused && this.countdown === 0) this.queue.push(a); }
  reset() { this.acc = 0; this.paused = false; this.countdown = 0; this.queue = []; }
  pause() { this.reset(); this.paused = true; }
  resume(seconds = 3) { if (this.paused) { this.paused = false; this.countdown = seconds; } }

  /** `dt` is capped so a stalled frame slows the game down instead of jumping it forward. */
  frame(dt: number, stepOnce: (actions: Action[]) => void) {
    dt = Math.min(dt, 0.1);
    if (this.paused) return;
    if (this.countdown > 0) { this.countdown = Math.max(0, this.countdown - dt); return; }
    this.acc += dt;
    while (this.acc >= STEP - 1e-9) {
      this.acc -= STEP;
      stepOnce(this.queue.splice(0));
    }
  }
}
