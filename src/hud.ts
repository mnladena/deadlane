// Every DOM read and write of the interface. Elements are fixed in index.html.
import { hordeAfter, lessonCue, type GameEvent, type Relic, type Run } from './sim.ts';
import { BAB } from './bab.ts';
import type { RoomType } from './dungeon.ts';
import { STEP, TUNING as T, steps } from './tuning.ts';

export const $ = <E extends HTMLElement>(id: string) => document.getElementById(id) as E;

export const RELIC_TEXT: Record<Relic, { icon: string; name: string; info: string }> = {
  shoes: { icon: '»', name: 'Sepatu Licin', info: 'Menarik koin dari jalur sebelah. Slide lebih lama dan tidak bisa dibatalkan dengan lompat.' },
  bait: { icon: '◆', name: 'Umpan Daging', info: 'Tersandung pertama tiap Bab diampuni, tapi halaman berikutnya lebih padat.' },
  heart: { icon: '♥', name: 'Jantung Takut', info: 'Saat horde menempel, lompat menembus dinding. Aman tak lagi menghapus sisa horde.' },
  pouch: { icon: '▼', name: 'Kantong Bocor', info: 'Semua koin ×2. Tersandung menjatuhkan 10% koin.' },
};
const DOOR_NAME: Record<RoomType, string> = { safe: 'Aman', treasure: 'Harta', cursed: 'Terkutuk' };
export function doorInfo(s: Run, type: RoomType) {
  const change = hordeAfter(s, type) - s.hordeLevel;
  const horde = `horde ${change < 0 ? 'mundur' : change > 0 ? 'maju' : 'tetap'}`;
  if (type === 'cursed') return change ? `Gelap, ${horde}` : 'Gelap';
  if (type === 'treasure') return `Banyak koin, ${horde}`;
  return `H${horde.slice(1)}`;
}
/** How long a payout and a horde warning stay on screen, in simulation steps. */
const NOTICE = steps(2.5);
/** News is readable at least this long, even when the door line cuts it short. */
const NEWS_MIN = steps(1.5);
const HORDE = ['Horde jauh', 'Horde dekat', 'Horde menempel'];

const icon = (type: RoomType) => `<svg class="icon ${type}"><use href="#icon-${type}"/></svg>`;

const written = new Map<string, string>();
/** Skips the DOM when nothing changed; this runs every frame. */
function write(id: string, value: string, html = false) {
  if (written.get(id) === value) return;
  written.set(id, value);
  if (html) $(id).innerHTML = value; else $(id).textContent = value;
}

/** News (a stumble) shows at once in the red pill. Explanations queue in the toast and only age while visible. */
let news = { text: '', from: 0, until: 0 };
let explanations: { text: string; left: number }[] = [];
let lastTick = 0;
let shieldExplained = false;
const babExplained = new Set<string>();
export function clearMessages() {
  news = { text: '', from: 0, until: 0 };
  explanations = [];
  lastTick = 0;
  shieldExplained = false;
  babExplained.clear();
  $('toast').hidden = true;
}
const CLING = 'Horde menempel. Tersandung sekarang berarti mati.';
/** Goes first in the queue, and drawHud drops it once it is no longer true. */
export function explainCling() { explanations.unshift({ text: CLING, left: steps(3.5) }); }
/** Once per run and chapter. First in the queue, and gone before the earliest strike: the pen's shadow comes 2.9 s after the door. */
export function explainBab(s: Run) {
  const { hint } = BAB[s.bab];
  if (hint && !babExplained.has(s.bab)) explanations.unshift({ text: hint, left: steps(2.8) });
  babExplained.add(s.bab);
}
function tell(text: string, s: Run, leaked = 0) {
  news = { text: leaked ? `${text} · −${leaked} koin` : text, from: s.tick, until: s.tick + NOTICE };
}

/** `paused` is the text to show while paused, empty while running. */
export function drawHud(s: Run, paused: string, countdown: number) {
  write('coins', String(s.coins));
  write('mult', `×${T.multipliers[s.hordeLevel]}`);
  write('horde-text', s.chain ? `Rantai ${s.chain}` : HORDE[s.hordeLevel]);
  write('place', `Bab ${s.floor} · Halaman ${s.room % T.roomsPerFloor + 1}/${T.roomsPerFloor}`);
  write('relics', (s.shield ? '<span class="shield">▣ <i>Perisai</i></span>' : '') + s.relics.map(r => {
    const spent = r === 'bait' && s.stumbledThisFloor;
    return `<span class="${spent ? 'spent' : ''}">${RELIC_TEXT[r].icon} <i>${RELIC_TEXT[r].name}</i></span>`;
  }).join(''), true);
  // One slot beside the coins: first what waits at the end of the room, then how it was paid.
  const paid = s.payout && s.tick - s.payout.tick < NOTICE ? s.payout : null;
  const waiting = [s.rewardBounty ? `+${s.rewardBounty}` : '',
    s.rewardRelic ? `${RELIC_TEXT[s.rewardRelic].icon} <i>${RELIC_TEXT[s.rewardRelic].name}</i>` : ''].filter(Boolean).join(' ');
  write('reward', paid
    ? `<b class="paid">+${paid.bounty} ×${paid.multiplier}${paid.factor > 1 ? ` ×${paid.factor}` : ''} = ${paid.total}</b>`
    : waiting && `<small>Di ujung:</small> <b>${waiting}</b>`, true);
  const told = s.tick < news.until;
  $('noisy').hidden = s.dead || !(told || s.tick - s.noisyTick < NOTICE);
  write('noisy', told ? news.text : `Berisik! Koin kini ×${T.multipliers[s.hordeLevel]}`);
  $('mult').dataset.level = String(s.hordeLevel);

  const near = !s.dead && s.door.z - s.z <= T.doorSight * s.speed;
  $('doors').hidden = !near;
  if (!$('toast').hidden && (explanations[0].left -= s.tick - lastTick) <= 0) explanations.shift();
  if (s.hordeLevel < 2) explanations = explanations.filter(e => e.text !== CLING);
  lastTick = s.tick;
  $('toast').hidden = near || s.dead || !explanations.length;
  if (explanations.length) write('toast', explanations[0].text);
  if (near) {
    write('doors', s.door.order.map(t => {
      const relic = t === 'cursed' && s.door.relic ? RELIC_TEXT[s.door.relic] : null;
      const reward = relic ? `<b>${relic.icon} ${relic.name}</b>` : '';
      const bounty = s.bounties[t] ? `<em>+${s.bounties[t]}</em>` : '';
      return `<div class="${t}"><span>${icon(t)}${bounty}</span><strong>${DOOR_NAME[t]}</strong><small>${doorInfo(s, t)}</small>${reward}</div>`;
    }).join(''), true);
    [...$('doors').children].forEach((el, lane) => el.classList.toggle('on', lane === Math.round(s.x)));
  }
  $('lesson').hidden = !lessonCue(s);
  $('pause').hidden = !paused && countdown === 0;
  write('pause', paused || String(Math.ceil(countdown)));
}

export function showEvent(e: GameEvent, s: Run) {
  if (e === 'stumble') tell(`Tersandung! ${HORDE[s.hordeLevel]}`, s, s.leaked);
  if (e === 'baited') tell('Umpan terpakai! Depan lebih padat', s, s.leaked);
  if (e === 'broken' && s.lostChain >= 5) tell('Rantai putus', s);
  if (e === 'shatter') tell('Perisai pecah!', s);
  if (e === 'closing') tell('Horde menyusul!', s);
  if (e === 'smash' && s.chain) {
    $('gain').textContent = `+${Math.min(s.chain, T.chainCap)}`;
    // Beside the player, on the side that has room.
    $('gain').style.setProperty('--x', `${(s.x - 1) * 32 + (s.x > 1.5 ? -27 : 9)}cqw`);
    pulse('gain');
  }
  // The horde level in the news is stale behind the door.
  if (e === 'door') news.until = Math.min(news.until, Math.max(s.tick, news.from + NEWS_MIN));
  // The chapter sheet says it. Calm mode has no sheet, so there it stays a line of text.
  if (e === 'floor') {
    if ($<HTMLInputElement>('calm').checked) explanations.unshift({ text: `Bab ${s.floor}. Lebih cepat.`, left: steps(2.2) });
    explainBab(s);
  }
  if (e === 'shield' && !shieldExplained) {
    shieldExplained = true;
    explanations.push({ text: '▣ Perisai: menahan satu kali tersandung.', left: steps(3) });
  }
  if (e === 'relic') {
    const r = RELIC_TEXT[s.relics[s.relics.length - 1]];
    explanations.push({ text: `${r.icon} ${r.name}: ${r.info}`, left: steps(4.5) });
  }
}

/** Restarts a one-shot CSS animation. */
export function pulse(id: string) {
  const el = $(id);
  el.classList.remove('pulse');
  void el.offsetWidth;
  el.classList.add('pulse');
}

/** Three strokes of red ink, 0.07 s each, over wherever the player was caught. `since`: seconds after death, or -1 for none. */
export function drawStrokes(s: Run, since: number) {
  const el = $('coret'), shown = since >= 0.42 && since < 0.8;
  el.toggleAttribute('hidden', !shown);
  if (!shown) return;
  // Smaller and further in on the outer lanes, so no stroke leaves the screen.
  const side = Math.abs(s.x - 1);
  el.style.transform = `translateX(${(s.x - 1) * 22}cqw) scale(${1 - 0.2 * side})`;
  [...el.children].forEach((g, i) => (g as SVGElement).style.setProperty('--u', String(Math.min(1, Math.max(0, (since - 0.42 - i * 0.08) / 0.07)))));
}

/** The closed book. `lock`: ms until the buttons work; they look ready at exactly that time. `late`: seconds of the slam already gone by. */
export function showResult(s: Run, best: number, isBest: boolean, lock: number, late: number, calm: boolean, trial = false) {
  const seconds = Math.floor(s.tick * STEP);
  $('result-coins').textContent = String(s.coins);
  $('result-best').textContent = trial ? 'Percobaan, rekor tidak dicatat' : isBest ? 'Rekor baru!' : `Rekor: ${best}`;
  $('result-info').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} · Rantai terpanjang: ${s.bestChain}`;
  $('result-place').textContent = `Bab ${s.floor}, halaman ${s.room % T.roomsPerFloor + 1} · Edisi ${s.seed}`;
  $('result-doors').innerHTML = s.choices.map(c =>
    `<li>${icon(c.type)}<span>×${T.multipliers[c.hordeBefore]}</span></li>`).join('');
  $('label').after($('calm-label')); // the same switch serves both screens
  $('result').classList.remove('buka', 'siap');
  $('result').classList.toggle('tenang', calm);
  $('result').style.setProperty('--lewat', `${late}s`);
  $('result').style.setProperty('--kunci', `${lock}ms`);
  $('result').hidden = false;
  $('result').scrollTop = 0;
  $('again').focus({ preventScroll: true });
}

/** Draws the closed book once behind the title, too faint to see. The first drawing makes the browser build what it needs, up to a second on a PC, which must not happen as the book slams shut. */
export function warmBook() {
  const el = $('result');
  el.classList.add('siap');
  el.hidden = false;
  setTimeout(() => { if (el.classList.contains('siap')) { el.classList.remove('siap'); el.hidden = true; } }, 400);
}

/** The scarf is pulled, then the cover swings open to the left, over a run that is already going. */
export function openBook(calm: boolean) {
  const el = $('result');
  if (el.hidden) return;
  if (calm || el.classList.contains('siap')) { el.hidden = true; return; }
  el.classList.add('buka');
  setTimeout(() => { if (el.classList.contains('buka')) el.hidden = true; }, 440);
}
