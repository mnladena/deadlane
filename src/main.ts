import { createRun, lessonWaits, step, type GameEvent, type Run } from './sim.ts';
import { Loop } from './loop.ts';
import { installInput } from './input.ts';
import { TUNING } from './tuning.ts';
import { BAB, type Bab } from './bab.ts';
import { createView } from './view.ts';
import { sound, suspendAudio, unlockAudio } from './audio.ts';
import { $, clearMessages, drawHud, explainBab, explainCling, pulse, showEvent, showResult } from './hud.ts';

const BEST_KEY = 'deadlane.best';
/** Coins of a run whose page was hidden or closed. Read once at the next start. */
const CUT_KEY = 'deadlane.cut';
const CALM_KEY = 'deadlane.calm';
/** Set once this device has smashed a zombie, and once it has been told what a clinging horde means. */
const SMASHED_KEY = 'deadlane.smashed';
const CLING_KEY = 'deadlane.cling';
/** Taps meant for the run must not skip the result: its buttons work this many ms after death. */
const UNLOCK_AFTER = 1300;
const calm = $<HTMLInputElement>('calm');
const view = createView($<HTMLCanvasElement>('view'));
/** Seconds the book takes to close after death. Calm mode has no closing book: its last page fades in at once. */
const CLOSING = 0.6;
const loop = new Loop();

const params = new URLSearchParams(location.search);
/** `?bab=pasar` tries one chapter: it starts there and stays there, without the lesson and without touching the record. */
const babName = params.get('bab') ?? '';
const trial = Object.hasOwn(BAB, babName) ? babName as Bab : null;
/** `?baru` opens the page as a new player; the record stays. */
const fresh = params.has('baru');
let smashed = !fresh && load(SMASHED_KEY) === '1';
let clingTold = !fresh && load(CLING_KEY) === '1';
const urlSeed = Number(params.get('seed')?.trim() || NaN);
let run: Run = newRun(Number.isInteger(urlSeed) ? urlSeed >>> 0 : newSeed());
let phase: 'title' | 'run' | 'dying' | 'result' = 'title';
let shake = 0;
/** Seconds the picture still stands after a smash. Wall clock only: the simulation just starts its next step later. */
let hold = 0;
let sinceDeath = 0;
let beat = 0;
let resultAt = 0;
let resultLock = 0;
/** Seconds spent on the title. The picture alone uses it. */
let idle = 0;
let best = 0; // remembered here too, because storage may be blocked
let pressed = { x: 0, y: 0 };

/** A fixed seed gets no lesson, so its runs stay comparable. */
function newRun(seed: number) { return createRun(seed, !trial && !smashed && (fresh || !params.has('seed')), trial); }
function newSeed() { return Math.floor(Math.random() * 1e9); }
function load(key: string) { try { return localStorage.getItem(key); } catch { return null; } }
/** A trial leaves nothing behind but the calm option. */
function save(key: string, value: string) { if (trial && key !== CALM_KEY) return; try { localStorage.setItem(key, value); } catch { /* storage may be blocked */ } }
function drop(key: string) { if (trial) return; try { localStorage.removeItem(key); } catch { /* storage may be blocked */ } }
function loadScore(key: string) { if (trial) return 0; const n = Number(load(key)); return Number.isSafeInteger(n) && n > 0 ? n : 0; }

const sideways = matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)');
const imageLost = () => view.renderer.getContext().isContextLost();
/** Every reason the player cannot see the run right now. */
const blocked = () => document.hidden || sideways.matches || imageLost();

function start(seed: number) {
  if (blocked()) return;
  run = newRun(seed);
  loop.reset();
  shake = hold = 0;
  beat = 0;
  phase = 'run';
  // The letters lie down while the run is already going.
  if (!$('title').hidden) {
    if (calm.checked) $('title').hidden = true;
    else { $('title').classList.add('rebah'); setTimeout(() => { $('title').hidden = true; }, 600); }
  }
  $('result').hidden = true;
  clearMessages();
  if (trial) explainBab(run);
  $('flash').classList.remove('pulse');
  unlockAudio();
}

function finish() {
  phase = 'result';
  resultAt = performance.now();
  resultLock = UNLOCK_AFTER - sinceDeath * 1000;
  drop(CUT_KEY); // the final coins count, even when the pouch leaked since the page was hidden
  best = Math.max(best, loadScore(BEST_KEY));
  const isBest = run.coins > best;
  if (isBest) save(BEST_KEY, String(best = run.coins));
  showResult(run, best, isBest, resultLock, !!trial);
}

function present(e: GameEvent) {
  showEvent(e, run);
  if (e === 'coin') sound.coin(run.hordeLevel);
  else if (e === 'stumble' || e === 'baited' || e === 'dead') {
    if (e === 'dead') sound.dead(); else sound.stumble();
    if (!calm.checked) { shake = 1; pulse('flash'); }
  } else if (e === 'jump') sound.jump();
  else if (e === 'slide') sound.slide();
  else if (e === 'door') sound.door();
  else if (e === 'relic') sound.relic();
  else if (e === 'payout') sound.payout();
  else if (e === 'noisy' || e === 'closing') sound.noisy();
  else if (e === 'smash') {
    if (!smashed) { smashed = true; save(SMASHED_KEY, '1'); }
    sound.smash(Math.min(run.chain, TUNING.chainCap));
    if (!calm.checked) { shake = Math.max(shake, 0.4); hold = run.obstacles.some(o => o.line && o.smashed !== undefined && run.tick - o.smashed < 8) ? 0.02 : 0.05; }
  } else if (e === 'dip' || e === 'dark') sound.lamp(false);
  else if (e === 'light') sound.lamp(true);
  else if (e === 'tok') sound.tok();
  else if (e === 'aim') sound.aim();
  else if (e === 'draw') sound.scratch();
  else if (e === 'shield') sound.shield();
  else if (e === 'shatter') {
    sound.shatter();
    if (!calm.checked) shake = 1;
  }
}

function pause() {
  if (phase !== 'run') return;
  loop.pause();
  suspendAudio();
}
function resume() {
  if (phase !== 'run' || !loop.paused || blocked()) return;
  loop.resume();
  unlockAudio();
}

/** A phone may kill a hidden page without another event, so the coins are kept here. */
function keepCoins() { if (phase === 'run' || phase === 'dying') save(CUT_KEY, String(run.coins)); }
best = loadScore(BEST_KEY);
const cut = loadScore(CUT_KEY);
if (cut > best) save(BEST_KEY, String(best = cut));
drop(CUT_KEY);

installInput(a => { if (phase === 'run') loop.press(a); });
const recheck = () => { $('rotate').hidden = !sideways.matches; if (blocked()) pause(); else resume(); };
recheck();
document.addEventListener('visibilitychange', recheck);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepCoins(); });
window.addEventListener('pagehide', keepCoins);
sideways.addEventListener('change', recheck);
view.renderer.domElement.addEventListener('webglcontextlost', recheck);
view.renderer.domElement.addEventListener('webglcontextrestored', recheck);
window.addEventListener('blur', pause);
window.addEventListener('focus', resume);
window.addEventListener('pointerdown', resume);
window.addEventListener('keydown', resume);
window.addEventListener('resize', view.resize);
// Buttons show their focus only to someone using the keyboard.
for (const type of ['keydown', 'pointerdown']) window.addEventListener(type, () => document.documentElement.classList.toggle('ketik', type === 'keydown'), true);
$('calm-label').addEventListener('click', e => e.stopPropagation());
const savedCalm = load(CALM_KEY);
calm.checked = savedCalm ? savedCalm === '1' : matchMedia('(prefers-reduced-motion: reduce)').matches;
calm.addEventListener('change', () => save(CALM_KEY, calm.checked ? '1' : '0'));
// One gate for every button and "tap anywhere": a drag is not a tap, and a fresh result ignores taps.
window.addEventListener('pointerdown', e => { if (e.isPrimary) pressed = { x: e.clientX, y: e.clientY }; }, true);
window.addEventListener('click', e => {
  // Keyboard clicks have detail 0 and no position.
  const dragged = e.detail > 0 && Math.hypot(e.clientX - pressed.x, e.clientY - pressed.y) >= TUNING.swipePixels;
  if (dragged || (phase === 'result' && performance.now() - resultAt < resultLock)) { e.preventDefault(); e.stopPropagation(); }
}, true);
$('title').addEventListener('click', () => start(run.seed));
$('result').addEventListener('click', () => start(newSeed()));
$('same-seed').addEventListener('click', e => { e.stopPropagation(); start(run.seed); });

let last = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, now - last) / 1000;
  last = now;
  if (phase === 'run') {
    const still = Math.min(hold, dt);
    hold -= still;
    loop.frame(dt - still, actions => { if (!lessonWaits(run, actions)) step(run, actions); });
    if (run.dead) { phase = 'dying'; sinceDeath = 0; if (calm.checked) finish(); }
    else if (run.hordeLevel > 0 && run.tick - beat > [0, 45, 24][run.hordeLevel]) { beat = run.tick; sound.horde(run.hordeLevel); }
  } else if (phase === 'dying' && (sinceDeath += dt) > CLOSING) finish();
  else if (phase === 'title') idle += dt;
  for (const e of run.events.splice(0)) present(e);
  shake = Math.max(0, shake - dt * 3);
  view.draw(run, lessonWaits(run) ? 0 : loop.acc, shake, {
    tenang: calm.checked, jeda: loop.paused || loop.countdown > 0, judul: idle,
    tutup: phase === 'dying' || phase === 'result' ? Math.min(1, sinceDeath / CLOSING) : 0,
  });
  drawHud(run, !loop.paused ? '' : imageLost() ? 'Gambar hilang. Menunggu pulih' : 'Jeda. Ketuk untuk lanjut', loop.countdown);
  if (!clingTold && phase === 'run' && !run.dead && run.hordeLevel === 2 && $('doors').hidden) {
    clingTold = true;
    save(CLING_KEY, '1');
    explainCling();
  }
}
requestAnimationFrame(frame);

// Used by tools/playtest.mjs. Read-only for players: nothing in the game depends on it.
if (params.has('debug')) {
  Object.assign(window, { game: { get run() { return run; }, get phase() { return phase; }, loop, view, step } });
}
