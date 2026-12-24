// Swipes and keys to actions. Installed once at boot; restarts never touch listeners.
import type { Action } from './sim.ts';
import { TUNING } from './tuning.ts';

const KEYS: Record<string, Action> = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
};

export function installInput(press: (a: Action) => void) {
  // Tracked per finger, so alternating thumbs both register. One action per touch.
  const starts = new Map<number, { x: number; y: number }>();
  window.addEventListener('pointerdown', e => { starts.set(e.pointerId, { x: e.clientX, y: e.clientY }); });
  window.addEventListener('pointermove', e => {
    const s = starts.get(e.pointerId);
    if (!s) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < TUNING.swipePixels) return;
    starts.delete(e.pointerId);
    press(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down'));
  });
  const end = (e: PointerEvent) => { starts.delete(e.pointerId); };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  window.addEventListener('blur', () => starts.clear());
  window.addEventListener('keydown', e => {
    const a = KEYS[e.code];
    if (!a || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) press(a);
  });
}
