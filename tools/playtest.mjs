// Plays the production build in headless Chrome with an emulated phone. Run: npm run playtest
// Real touch and key events go through the browser; two scenarios run side by side.
// Builds to dist-dev, so a preview of dist can stay in use.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { preview } from 'vite';
import { openPhone, sleep } from './browser.mjs';
import { findPath } from '../src/dungeon.ts';
import { BAB, babFor } from '../src/bab.ts';
import { createRun } from '../src/sim.ts';
import { botRoom } from '../test/bot.ts';

const SHOTS = 'playtest';
mkdirSync(`${SHOTS}/tertangkap`, { recursive: true });
mkdirSync(`${SHOTS}/kalimat`, { recursive: true });
const server = await preview({ build: { outDir: 'dist-dev' }, preview: { port: Number(process.env.PORT ?? 5198) }, logLevel: 'error' });
const URL = `${server.resolvedUrls.local[0]}?debug`;
const SNAP = `(() => { const r = game.run; return { z: r.z, lane: r.lane, x: r.x, speed: r.speed, spacing: r.spacing, first: r.firstRowZ, rows: r.rows,
  room: r.room, floor: r.floor, dead: r.dead, horde: r.hordeLevel, tick: r.tick, coins: r.coins, chain: r.chain, shield: r.shield, bounties: r.bounties, rewardZ: r.rewardZ, bounty: r.rewardBounty, pays: r.payout, noisy: r.noisyTick, relics: r.relics, door: r.door, type: r.roomType, phase: game.phase }; })()`;

/** A screenshot can take a second, so time stands still for the game meanwhile. */
async function still(p, file) {
  await p.evaluate(`(() => { const l = game.loop; window.__held = Object.hasOwn(l, 'frame') ? l.frame : null; l.frame = () => {}; })()`);
  await p.shot(`${SHOTS}/${file}.png`);
  await p.evaluate('(() => { if (window.__held) game.loop.frame = window.__held; else delete game.loop.frame; })()');
}

const HOLD = 'game.loop.frame = () => {}, 0';
const FRAMES = 'new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok())))';
const VISIBLE = `window.__see = id => { const e = document.getElementById(id); return e.checkVisibility({ visibilityProperty: true }) ? e.innerText.replace(/\\s+/g, ' ') : ''; }, 0`;
const UNLOCK = 1350; // the result screen ignores taps until 1.3 s after death; calm mode shows it at once
/** Starts a run nobody steers. The page itself freezes it or keeps it alive, so a stalled debugger cannot let it die. */
const begin = async (p, hold = false) => {
  await p.evaluate(`(() => { const watch = () => { if (game.phase === 'run' && game.run.tick > 5) { ${hold ? HOLD : 'game.run.immune = 99999'}; window.__begun = true; } else requestAnimationFrame(watch); }; watch(); })()`);
  await p.tap(160, 300);
  await p.until('window.__begun');
};
/** Ends the run now with this many coins and waits for the result screen. */
const finish = async (p, coins) => {
  await p.evaluate(`game.run.coins = ${coins}; game.run.dead = true`);
  await p.until('game.phase === "result"');
};
/** Hides the page and returns how, plus the way back. A real second tab in front, as when the player switches apps. */
const hide = async p => {
  const { targetId } = await p.send('Target.createTarget', { url: 'about:blank' });
  await sleep(300);
  const real = await p.evaluate('document.hidden');
  if (!real) await p.evaluate(`Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__hidden }); window.__hidden = true; document.dispatchEvent(new Event('visibilitychange'))`);
  return { real, show: async () => {
    await p.send('Target.closeTarget', { targetId });
    await p.send('Page.bringToFront');
    if (!real) await p.evaluate(`window.__hidden = false; document.dispatchEvent(new Event('visibilitychange'))`);
    await p.until('!document.hidden', 3000);
  } };
};
const size = (p, width, height, mobile = true) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile });

/**
 * `doorTypes[room]` is the door to take out of each room.
 * Plays the checker's path with real input events until `done`. The page stops the game at each
 * decision point, so a slow debugger round trip cannot make an input late.
 * `everyZombie` plays the way that smashes them all.
 */
async function autopilot(p, log, send, doorTypes, done, hooks = () => {}, everyZombie = false) {
  await p.evaluate(`window.__until = z => new Promise(ok => {
    const { loop } = game, room = game.run.room, horde = game.run.hordeLevel, paid = game.run.payout, frame = Object.getPrototypeOf(loop).frame;
    let stop = false;
    loop.frame = (dt, step) => {
      if (stop) return;
      frame.call(loop, dt, a => {
        if (stop) return;
        step(a);
        const r = game.run;
        if (r.dead || r.room !== room || r.hordeLevel > horde || r.payout !== paid || r.z >= z) { stop = true; ok(${SNAP}); }
      });
    };
  })`);
  let s = await p.evaluate(SNAP);
  try {
    for (;;) {
      const path = findPath(s.rows, s.spacing / s.speed, s.relics.includes('shoes'), s.lane, everyZombie), room = s.room;
      path.push({ lane: s.door.order.indexOf(doorTypes[room]), press: null });
      for (let i = 0; s.room === room; i = Math.min(i + 1, path.length - 1)) {
        const { lane, press } = path[i], rowZ = s.first + i * s.spacing;
        const at = async z => {
          const before = s.horde;
          s = await p.evaluate(`__until(${z})`);
          if (s.horde > before && s.room === room) log(`autopilot tersandung di ruangan ${room}, baris ${i}: ${s.rows[i]}`);
          await hooks(s);
          return s.dead || done(s);
        };
        while (s.lane !== lane && s.room === room) {
          await send(lane < s.lane ? 'left' : 'right');
          if (await at(s.z + 0.01)) return s;
        }
        if (press) {
          if (await at(rowZ - 0.2 * s.speed)) return s;
          await send(press);
        }
        if (await at(i < path.length - 1 ? rowZ + 0.6 : Infinity)) return s;
      }
    }
  } finally { await p.evaluate('delete game.loop.frame, 0'); }
}

/** The lesson on one screen size, played with real swipes on the real clock. */
const lessonPlay = (width, height) => async (p, log) => {
  await size(p, width, height);
  const state = () => p.evaluate(`(() => { const r = game.run; return { z: r.z, tick: r.tick, lane: r.lane, air: r.air, slide: r.slide, chain: r.chain, horde: r.hordeLevel, lessonZ: r.lessonZ, prompt: __see('lesson'), seed: r.seed }; })()`);
  const open = async (query = '', clear = true) => {
    if (clear) await p.evaluate('localStorage.clear()').catch(() => {});
    await p.goto(URL + query);
    await p.evaluate(VISIBLE);
  };
  const go = async () => { await p.tap(width / 2, height * 0.6); await p.until('game.phase === "run"'); };
  /** Waits until the simulation has stood still for `ms` of real time. */
  const frozen = async (ms = 400) => {
    await p.until('game.run.lessonZ - game.run.z <= 3.5');
    for (;;) { const a = await state(); await sleep(ms); const b = await state(); if (a.tick === b.tick) return b; }
  };
  const taught = async label => {
    await p.until('game.run.z > 32', 5000);
    const s = await state();
    assert.deepEqual([s.chain, s.horde, s.prompt], [1, 0, ''], label);
  };
  const untaught = async label => {
    assert.equal((await state()).lessonZ, null, label);
    await go();
    const seen = await p.evaluate(`new Promise(ok => { let seen = false; const f = () => { seen ||= !!__see('lesson'); game.run.z > 14 ? ok(seen) : requestAnimationFrame(f); }; f(); })`);
    assert.equal(seen, false, label);
  };
  const again = async () => {
    await finish(p, 5);
    await sleep(UNLOCK);
    const at = await p.evaluate('(() => { const b = document.getElementById("again").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()');
    await p.evaluate('window.__old = game.run, 0');
    await p.tap(...at);
    await p.until('game.phase === "run" && game.run !== window.__old');
  };

  await p.goto(`${URL}&seed=5`);
  await open();
  const title = await p.evaluate(`(() => { const e = [...document.querySelectorAll('#title :is(.touch, .keys)')].filter(e => e.checkVisibility()); const r = e[0].getBoundingClientRect(); return [e.map(e => e.innerText), r.height < 30, r.left >= 0 && r.right <= innerWidth]; })()`);
  assert.deepEqual(title, [['Geser untuk pindah jalur, lompat, dan slide.'], true, true]);
  await p.shot(`${SHOTS}/50-judul-${width}.png`);

  // Stands still for five seconds, then swipes up. The page stops itself just after the smash for the picture.
  await go();
  assert.equal((await state()).prompt, '');
  await p.until(`__see('lesson')`);
  await still(p, `51-tulisan-${width}`);
  let a = await frozen(), b;
  await sleep(5000);
  b = await state();
  assert.deepEqual([b.tick, b.prompt, b.chain], [a.tick, '↑ Lompat!', 0]);
  assert.ok(30 - b.z > 3.3 && 30 - b.z <= 3.5, `berhenti ${30 - b.z} m di depan`);
  await p.shot(`${SHOTS}/52-berhenti-${width}.png`);
  await p.evaluate(`(() => { const l = game.loop, f = Object.getPrototypeOf(l).frame; l.frame = (dt, step) => { if (!game.run.obstacles.some(o => o.smashed !== undefined && game.run.tick - o.smashed >= 8)) f.call(l, dt, step); }; })()`);
  await p.swipe('up');
  await p.until('game.run.chain === 1');
  await sleep(300);
  await p.shot(`${SHOTS}/53-dihantam-${width}.png`);
  await p.evaluate('delete game.loop.frame, 0');
  await taught('diam lalu lompat');
  log(`diam 5 dtk: langkah tetap ${a.tick}, ${(30 - b.z).toFixed(2)} m di depan baris; geser ke atas menghantam`);
  assert.equal(await p.evaluate('localStorage.getItem("deadlane.smashed")'), '1');
  await again();
  assert.equal((await state()).lessonZ, null, 'Lari lagi');
  await open('', false);
  await untaught('muat ulang');
  log('"Lari lagi" dan muat ulang: tanpa pelajaran');

  await open();
  await go();
  await p.until('game.run.z >= 22.5');
  await p.swipe('up');
  a = await frozen();
  assert.ok(a.air <= 1 && a.chain === 0 && a.prompt, 'melompat terlalu awal');
  await p.swipe('down');
  await taught('terlalu awal lalu slide');
  log(`melompat terlalu awal: mendarat dan menunggu ${(30 - a.z).toFixed(2)} m di depan; slide menghantam`);

  for (const [dir, press] of [['left', 'down'], ['right', 'up'], ['', 'down']]) {
    await open();
    await go();
    if (dir) await p.swipe(dir);
    await p.until('game.run.z >= 25.6');
    await p.swipe(press);
    await p.until('game.run.chain === 1');
    const s = await state();
    assert.equal(s.lane, { left: 0, right: 2, '': 1 }[dir]);
    await taught(`${dir} lalu ${press}`);
  }
  log('slide dari tengah; pindah ke kiri lalu slide; pindah ke kanan lalu lompat: rantai 1');

  await p.evaluate(`localStorage.setItem('deadlane.best', '77')`);
  for (const query of ['&baru', '&baru&seed=5', '&baru']) {
    await open(query, false);
    assert.equal((await state()).lessonZ, 30, query);
    assert.equal(await p.evaluate('localStorage.getItem("deadlane.best")'), '77');
  }
  await go();
  await frozen();
  await p.swipe('left');
  await sleep(200);
  await p.swipe('up');
  await taught('pindah jalur saat berhenti');
  await again();
  assert.equal((await state()).lessonZ, null, 'Lari lagi pada ?baru');
  await open('&seed=5');
  await untaught('?seed=5');
  log('?baru dan ?baru&seed=5 memunculkannya lagi, rekor tetap; ?seed=5 tanpa pelajaran');

  // Leaves while time stands still: another tab, then a lost focus.
  await open();
  await go();
  a = await frozen();
  const away = await hide(p);
  assert.equal(await p.evaluate('game.loop.paused'), true);
  await sleep(1000);
  await away.show();
  await p.swipe('up'); // resumes at most: the countdown takes no input
  await p.until('!game.loop.paused && game.loop.countdown === 0', 6000);
  b = await frozen();
  assert.deepEqual([b.tick, b.chain, !!b.prompt], [a.tick, 0, true]);
  await p.evaluate('window.dispatchEvent(new Event("blur"))');
  await p.until('__see("pause").includes("Jeda")', 1000);
  await p.shot(`${SHOTS}/54-jeda-${width}.png`);
  await p.tap(width / 2, height - 30);
  await p.until('!game.loop.paused && game.loop.countdown === 0', 6000);
  assert.equal((await frozen()).tick, a.tick);
  await p.swipe('up');
  await taught('sesudah jeda');
  log(`pindah tab (${away.real ? 'sungguhan' : 'ditiru'}) dan jeda saat waktu berhenti: tetap menunggu, lalu menghantam`);

  // The explanation of a clinging horde: once per device, and gone once it is no longer true.
  const cling = 'Horde menempel. Tersandung sekarang berarti mati.';
  const level = n => p.evaluate(`Object.assign(game.run, { hordeLevel: ${n}, immune: 1e6 }), 0`);
  await level(2);
  await p.until(`__see('toast') === '${cling}'`, 1000);
  await still(p, `55-menempel-${width}`);
  await level(1);
  await p.until(`__see('toast') !== '${cling}'`, 1000);
  await level(2);
  await sleep(300);
  assert.notEqual(await p.evaluate(`__see('toast')`), cling, 'sekali saja');
  for (const [query, shown] of [['&seed=5', false], ['&baru&seed=5', true]]) {
    await open(query, false);
    await go();
    await level(2);
    await sleep(300);
    assert.equal(await p.evaluate(`__see('toast')`) === cling, shown, query);
  }
  log('penjelasan horde menempel: sekali per perangkat, hilang saat horde mundur, diulang ?baru');

  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } })` });
  await open('', false);
  await go();
  await frozen();
  await p.swipe('up');
  await taught('penyimpanan diblokir');
  await again();
  assert.equal((await state()).lessonZ, null);
  await open('', false);
  assert.equal((await state()).lessonZ, 30);
  log('penyimpanan diblokir: diingat selama halaman terbuka, muncul lagi setelah muat ulang');
};

/**
 * One chapter on trial (`?bab=`), on both phones: the test bot's inputs arrive as real swipes, the real clock runs in between, and the
 * run must end exactly where the simulation alone ends, although it was paused and hidden in the middle of the strike.
 * The second phone has the calm option on.
 */
const babPlay = bab => async (p, log) => {
  const FACTS = 'r => [r.tick, r.z, r.x, r.lane, r.hordeLevel, r.coins, r.chain, r.rewardBounty, r.obstacles.length, r.dead]';
  const facts = (0, eval)(FACTS), uniform = 'game.view.scene.children.find(o => o.isInstancedMesh).material.uniforms.uGelap.value';
  const count = `(n => { let c = 0; game.view.scene.traverse(o => { if (o.name === n && o.visible) c += o.count; }); return c; })`;
  let worst = [0, 0];
  await p.goto(`${URL}&bab=${bab}`);
  for (const [width, height, calm] of [[390, 844, false], [320, 568, true]]) {
    // A seed whose first strike is early, so a run is short.
    let seed = 1, s, middle, end;
    for (; ; seed++) {
      s = createRun(seed, false, bab);
      const e = s.strikes[0];
      if (e ? e.chunk === 1 : s.obstacles.some(o => o.alt !== undefined && o.z < s.firstRowZ + 5 * s.spacing)) { [middle, end] = e ? [(e.from + e.to) / 2, e.to + 6] : [s.firstRowZ + 4.6 * s.spacing, s.firstRowZ + 8 * s.spacing]; break; }
    }
    const inputs = [], stops = {};
    let final;
    botRoom(s, 1, { watch: (r, actions) => {
      if (final) return;
      for (const a of actions) inputs.push([r.tick - 1, a]);
      if (r.z >= middle) stops.middle ??= r.tick;
      if (r.z >= end) final = facts(r);
    } });
    await size(p, width, height);
    await p.evaluate(`localStorage.clear(); localStorage.setItem('deadlane.best', '77'); localStorage.setItem('deadlane.cut', '99'); ${calm ? "localStorage.setItem('deadlane.calm', '1')" : ''}`);
    const kept = await p.evaluate('JSON.stringify(Object.entries(localStorage).sort())');
    await p.goto(`${URL}&bab=${bab}&seed=${seed}`);
    await p.evaluate(VISIBLE);
    assert.deepEqual(await p.evaluate('[game.run.bab, game.run.floor, game.run.room, game.run.lessonZ, game.phase, __see("toast")]'), [bab, 2, 3, null, 'title', '']);
    await p.evaluate(`window.__stop = tick => new Promise(ok => { const { loop } = game, frame = Object.getPrototypeOf(loop).frame; loop.frame = (dt, step) => {
        if (game.run.tick >= tick && game.phase === 'run') return ok(0);
        frame.call(loop, dt, a => { if (game.run.tick < tick) step(a); }); }; });
      window.__log = []; (() => { const f = () => { const i = game.view.renderer.info.render; __log.push([game.run.z, ${uniform}, i.calls, i.triangles]); requestAnimationFrame(f); }; f(); })()`);
    const first = p.evaluate(`__stop(${inputs[0][0]})`);
    await p.tap(width / 2, height * 0.6);
    await first;
    await p.evaluate(FRAMES);
    assert.equal(await p.evaluate('__see("toast")'), BAB[bab].hint);
    let paused = false;
    for (const [tick, a] of [...inputs, [final[0], null]]) {
      if (tick > final[0]) break;
      if (!paused && tick >= stops.middle) {
        paused = true;
        await p.evaluate(`__stop(${stops.middle})`);
        const now = `[${uniform}, ${count}('rintangan'), game.run.obstacles.filter(o => o.kind !== 'Z' && o.z - game.run.z < 40).length]`;
        await p.evaluate(FRAMES);
        if (bab === 'pasar') assert.deepEqual((await p.evaluate(now)).slice(0, 2), [1, 0], 'padam: rintangan tidak digambar');
        // Lost focus, then another tab in front, then back; the road is lit all the while.
        await p.evaluate(`delete game.loop.frame; window.dispatchEvent(new Event('blur'))`);
        await p.evaluate(FRAMES);
        const shown = await p.evaluate(now);
        assert.ok(shown[0] === 0 && (!shown[2] || shown[1] > 0), `jeda: lampu menyala ${shown}`);
        await p.shot(`${SHOTS}/bab-jeda-${bab}-${width}.png`);
        const away = await hide(p);
        await sleep(300);
        await away.show();
        assert.equal(await p.evaluate('game.run.tick'), stops.middle);
        const next = p.evaluate(`__stop(${tick})`);
        await p.tap(width / 2, height / 2);
        await p.until('game.loop.countdown > 0', 1500);
        await p.evaluate(FRAMES);
        assert.equal(await p.evaluate(uniform), 0, 'hitung mundur: lampu menyala');
        await next;
      } else await p.evaluate(`__stop(${tick})`);
      if (a) await p.swipe(a);
    }
    assert.ok(paused);
    assert.deepEqual(await p.evaluate(`(${FACTS})(game.run)`), final, 'sama dengan simulasi tanpa jeda');
    const frames = await p.evaluate('__log');
    worst = [Math.max(worst[0], ...frames.map(f => f[2])), Math.max(worst[1], ...frames.map(f => f[3]))];
    if (bab === 'pasar') {
      const { from } = createRun(seed, false, bab).strikes[0], dim = frames.filter(f => f[0] > from - 11.5 && f[0] < from - 0.3).map(f => f[1]);
      const dips = dim.filter((v, i) => i && i < dim.length - 1 && v > 0.4 && v >= dim[i - 1] && v > dim[i + 1]).length;
      assert.equal(dips, calm ? 0 : 2, `redup ${dips} kali`);
    }
    await p.evaluate('delete game.loop.frame, 0');
    // Dying and starting again: same chapter, nothing left of the last run, and the record untouched.
    await finish(p, 500);
    assert.equal(await p.evaluate('document.getElementById("result-best").innerText'), 'Percobaan, rekor tidak dicatat');
    await sleep(UNLOCK);
    await p.tap(width / 2, 60);
    await p.until('game.phase === "run" && game.run.tick > 10');
    assert.deepEqual(await p.evaluate(`[game.run.bab, game.run.floor, ${uniform}, __see('toast')]`), [bab, 2, 0, BAB[bab].hint]);
    const away = await hide(p);
    await away.show();
    await p.goto(`${URL}&bab=${bab}`);
    assert.equal(await p.evaluate('JSON.stringify(Object.entries(localStorage).sort())'), kept, 'penyimpanan tidak disentuh');
    log(`${width}x${height}${calm ? ', opsi tenang' : ''}: seed ${seed}, ${inputs.filter(i => i[0] < final[0]).length} usapan, jeda dan pindah tab di tengah kejadian, rantai ${final[6]}, tersandung ${final[4]}; sama dengan simulasi`);
  }
  assert.ok(worst[0] <= 60 && worst[1] <= 50000, String(worst));
  log(`terberat: ${worst[0]} draw call, ${worst[1]} segitiga`);
};

/**
 * Caught, on the real clock with real touches. Every way of dying plays the same scene, a log inside the page notes each frame of it,
 * and the closed book must let go again by a tap on the scarf, a pull on it, and "Edisi sama".
 */
const caught = (width, height) => async (p, log) => {
  await size(p, width, height);
  const uniforms = 'game.view.scene.children.find(o => o.isInstancedMesh).material.uniforms';
  // `eyes`: horde members around the player (all of them have eyes; the ones on the road are folded away by then).
  const install = () => p.evaluate(`(() => { ${VISIBLE};
    const eyes = () => { let all = [], m = game.view.camera.matrix.clone(); const x = (game.run.x - 1) * 1.6;
      const mesh = game.view.scene.children.filter(o => o.name === 'zombie').reduce((a, b) => a.count >= b.count ? a : b);
      for (let i = mesh.count - 7; i < mesh.count; i++) { mesh.getMatrixAt(i, m); const e = m.elements; if (Math.abs(e[12] - x) < 1.2 && e[14] > -1 && e[14] < 1.6 && e[13] < .9) all.push(i); } return all.length; };
    window.__film = () => { const f = window.__frames = []; let from = 0; const look = now => { if (game.run.dead || game.phase === 'dying') { from ||= now;
        f.push([(now - from) / 1000, ${uniforms}.uSisi.value, eyes(), +document.getElementById('coret').checkVisibility(), game.phase, Math.abs(game.view.camera.position.x), +getComputedStyle(document.querySelector('#again span')).opacity]); if (now - from > 1450) return; }
      requestAnimationFrame(look); }; requestAnimationFrame(look); };
    window.__wait = (test, act) => new Promise(ok => { const f = () => { if (test()) { act?.(); ok(game.run.tick); } else requestAnimationFrame(f); }; f(); });
  })()`);
  const open = async (query = '&seed=7') => { await p.goto(URL + query); await install(); await p.tap(width / 2, height * 0.6); await p.until('game.phase === "run" && game.run.tick > 2'); await p.evaluate('game.run.immune = 99999, game.run.hordeLevel = 2, 0'); };
  /** The horde has caught up; then the run dies on its own. */
  const settle = () => p.until(`${uniforms}.uSisi.value > 0.4`, 4000);
  const filmed = async label => {
    await p.until('window.__frames.length && window.__frames.at(-1)[0] > 1.45', 5000);
    const f = await p.evaluate('__frames'), scene = f.filter(x => x[4] === 'dying'), slam = f.find(x => x[4] === 'result')[0], ready = f.find(x => x[4] === 'result' && x[6] === 1)[0];
    assert.ok(slam >= 0.75 && slam <= 0.95, `${label}: buku terbanting ${slam}`);
    assert.ok(ready <= 1.36, `${label}: tombol tampak penuh ${ready}`);
    assert.ok(scene.every((x, i) => !i || x[1] >= scene[i - 1][1] - 1e-9) && scene.at(-1)[1] > 1.1, `${label}: halaman menutup ${scene.at(-1)}`);
    const pile = scene.filter(x => x[0] > 0.45);
    assert.ok(pile.length && pile.every(x => x[2] === 7), `${label}: ${pile.map(x => x[2])} zombie di sekeliling pemain`);
    assert.ok(scene.every(x => x[0] > 0.45 && x[0] < 0.75 ? x[3] : x[0] > 0.4 || !x[3]) && !f.at(-1)[3], `${label}: coretan`);
    return slam;
  };
  const at = id => p.evaluate(`(() => { const b = document.getElementById('${id}').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height * .62]; })()`);
  const slams = [];

  for (const [label, lane, swipe] of [['kiri', 0], ['tengah', 1], ['kanan', 2], ['lompat', 1, 'up'], ['slide', 1, 'down'], ['gelap', 1], ['gelap, kiri, slide', 0, 'down']]) {
    await open();
    await p.evaluate(`Object.assign(game.run, { obstacles: [], coinItems: [] }${label.startsWith('gelap') ? ", { roomType: 'cursed' }" : ''}), 0`);
    if (lane !== 1) await p.swipe(lane ? 'right' : 'left');
    await settle();
    await p.evaluate(`__film(), window.__hit = __wait(() => ${swipe ? `game.run.${swipe === 'up' ? 'air' : 'slide'} > 0` : 'true'}, () => { const r = game.run; r.immune = 0; r.obstacles = [{ lane: r.lane, z: r.z + 1.5, kind: 'W', hit: false }]; }), 0`);
    if (swipe) await p.swipe(swipe);
    slams.push(await filmed(label));
    assert.deepEqual(await p.evaluate('[game.run.dead, game.run.lane, game.run.air > 0, game.run.slide > 0]'), [true, lane, swipe === 'up', swipe === 'down'], label);
  }
  log(`mati di ketiga jalur, lompat, slide, dan gelap: tujuh zombie mengerubungi, tiga coretan, buku terbanting ${Math.min(...slams).toFixed(2)} sampai ${Math.max(...slams).toFixed(2)} dtk`);

  for (const bab of ['pasar', 'sekolah', 'kampung']) {
    await open(`&bab=${bab}&seed=5`);
    // Stands where the chapter's own rule strikes: before the line, before a shadow, or before something unseen in the dark.
    await p.evaluate(`(() => { const r = game.run, e = r.strikes[0], o = r.obstacles.find(o => e ? o.z > e.from + ${bab === 'pasar' ? 1 : -1} && o.z < e.to : o.alt !== undefined), z = o.z;
      r.coinItems = []; r.obstacles = r.obstacles.filter(q => q === o || q.z > z + 1); r.z = Math.max(r.z, z - 3.2 * r.speed);
      window.__cause = o; const keep = () => { r.immune = 9999; r.lane = r.x = o.lane; if (r.z < z - 1.4) requestAnimationFrame(keep); else { r.immune = 0; __film(); } }; keep(); })()`);
    await p.until('game.run.dead', 8000);
    assert.equal(await p.evaluate('__cause.hit'), true, bab);
    await filmed(bab);
    assert.equal(await p.evaluate('document.getElementById("result-best").innerText'), 'Percobaan, rekor tidak dicatat');
  }
  log('mati karena lampu padam, barisan, dan bayangan: adegan yang sama');

  // Leaves at an exact moment of the scene. Hidden time does not count, a lost focus changes nothing, and the next run starts clean.
  for (const [label, moment] of [['sergapan', `game.phase === 'dying' && performance.now() - __died > 200`], ['buku terbanting', `game.phase === 'result'`]]) {
    await open();
    await settle();
    await p.evaluate(`window.__died = 0; __wait(() => game.run.dead, () => { window.__died = performance.now(); }); window.__left = __wait(() => __died && ${moment}, () => {
      window.dispatchEvent(new Event('blur')); Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.__away }); window.__away = true; document.dispatchEvent(new Event('visibilitychange')); });
      Object.assign(game.run, { immune: 0, obstacles: [{ lane: 1, z: game.run.z + 1, kind: 'W', hit: false }] }), 0`);
    await p.evaluate('__left.then(() => 0)');
    const state = `[game.phase, ${uniforms}.uSisi.value, document.getElementById('result').hidden]`;
    await p.evaluate(FRAMES);
    const before = await p.evaluate(state);
    const { targetId } = await p.send('Target.createTarget', { url: 'about:blank' });
    await sleep(900);
    assert.deepEqual(await p.evaluate(state), before, `${label}: diam selama ditinggal`);
    assert.equal(before[0], label === 'sergapan' ? 'dying' : 'result');
    await p.send('Target.closeTarget', { targetId });
    await p.send('Page.bringToFront');
    await p.evaluate(`window.__away = false; document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new Event('focus')); window.__back = performance.now(), 0`);
    await p.until('game.phase === "result"', 3000);
    if (label === 'sergapan') assert.ok(await p.evaluate('performance.now() - __back') > 300, 'sisa adegan tetap dimainkan');
    await sleep(UNLOCK);
    await p.tap(...await at('again'));
    await p.until('game.phase === "run" && game.run.tick > 30', 3000);
    assert.deepEqual(await p.evaluate(`[game.loop.paused, ${uniforms}.uSisi.value, ${uniforms}.uTepi.value, document.getElementById('result').hidden, document.getElementById('coret').hasAttribute('hidden'), game.view.camera.position.x]`), [false, 0, 2.6, true, true, 0], label);
  }
  log('jeda dan pindah tab di tengah sergapan dan saat buku terbanting: adegan menunggu, lalu selesai; run berikutnya bersih');

  /** Leaves the book by `leave` and times the cover from the first frame of the new run until it is gone. */
  const again = async (leave, label) => {
    await finish(p, 5);
    await sleep(UNLOCK);
    await p.evaluate(`window.__cover = new Promise(ok => { const old = game.run; let from = 0; const f = now => { if (game.run !== old) { from ||= now; if (document.getElementById('result').hidden) return ok([now - from, game.run.tick]); } requestAnimationFrame(f); }; f(0); }), 0`);
    const seed = await p.evaluate('game.run.seed');
    await leave();
    const [ms, tick] = await p.evaluate('__cover');
    assert.ok(ms >= 350 && ms <= 560 && tick >= 15, `${label}: sampul ${Math.round(ms)} ms, ${tick} langkah berjalan di bawahnya`);
    assert.equal(await p.evaluate('game.run.slide'), 0, `${label}: usapannya bukan slide`);
    return seed;
  };
  const pull = async (x, y, dy = 70) => { await p.touch('touchStart', x, y); await p.touch('touchMove', x, y + dy / 2); await p.touch('touchMove', x, y + dy); await p.touch('touchEnd'); };
  await open('&seed=3');
  let seed = await again(async () => p.tap(...await at('again')), 'ketuk syal');
  assert.notEqual(await p.evaluate('game.run.seed'), seed);
  seed = await again(async () => pull(...await at('again'), 40), 'usap syal');
  assert.notEqual(await p.evaluate('game.run.seed'), seed);
  seed = await again(async () => p.tap(...await at('same-seed')), 'Edisi sama');
  assert.equal(await p.evaluate('game.run.seed'), seed);
  // A pull before the button is ready, and one that starts on the cover, do nothing. A swipe during the opening cover already steers.
  await p.evaluate('game.run.dead = true');
  await p.until('game.phase === "result"');
  await pull(...await at('again'), 40);
  assert.equal(await p.evaluate('game.phase'), 'result', 'usapan sebelum tombol aktif');
  await sleep(UNLOCK);
  await pull(width / 2, height * 0.2);
  assert.equal(await p.evaluate('game.phase'), 'result', 'usapan di sampul');
  await p.evaluate(`window.__steer = __wait(() => game.phase === 'run' && game.run.lane === 0).then(() => !document.getElementById('result').hidden), 0`);
  await p.tap(...await at('again'));
  await p.touch('touchStart', width / 2, height / 2);
  await p.touch('touchMove', width / 2 - 60, height / 2);
  await p.touch('touchEnd');
  assert.equal(await p.evaluate('__steer'), true, 'geser diterima selagi sampul terbuka');
  log('ketuk syal, usap syal, dan "Edisi sama" memulai run; terkunci sampai aktif; input diterima di bawah sampul');

  await p.evaluate(`localStorage.setItem('deadlane.calm', '1')`);
  await open();
  await p.evaluate(`window.__calm = [0, 0, 0]; (() => { const f = () => { __calm = [Math.max(__calm[0], ${uniforms}.uSisi.value), Math.max(__calm[1], Math.abs(game.view.camera.position.x)), Math.max(__calm[2], +document.getElementById('coret').checkVisibility())]; requestAnimationFrame(f); }; f(); })()`);
  await sleep(1500);
  await finish(p, 5);
  await sleep(700);
  assert.deepEqual(await p.evaluate('[__calm, getComputedStyle(document.getElementById("buku")).animationName, getComputedStyle(document.getElementById("result")).opacity]'), [[0, 0, 0], 'none', '1']);
  await p.shot(`${SHOTS}/tertangkap/tenang-${width}.png`);
  await sleep(700);
  await p.tap(...await at('calm'));
  assert.equal(await p.evaluate('document.getElementById("calm").checked'), false, 'opsi terjangkau dari buku');
  await p.tap(...await at('calm'));
  await p.tap(...await at('again'));
  await p.until('game.phase === "run"');
  assert.equal(await p.evaluate('document.getElementById("result").hidden'), true, 'tanpa sampul berayun');
  await p.evaluate(`localStorage.removeItem('deadlane.calm')`);
  log('opsi tenang: halaman datar, tanpa sergapan, coretan, dan guncangan; buku memudar masuk dan hilang seketika');
};

/** The chapter's name and line of story stay over the road for 2.2 s: at the start of a run and behind the door into every chapter. */
const storyLine = (width, height) => async (p, log) => {
  const sheet = `(() => { const e = document.getElementById('lembar'); return e.checkVisibility() ? [e.innerText.replace(/\\s+/g, ' ').trim(), e.classList.contains('tinta')] : null; })()`;
  // On the real clock. `film` notes every frame until tick `end` of this run, or until the run is another one.
  const line = bab => `${BAB[bab].nama} ${BAB[bab].kalimat}`;
  const install = () => p.evaluate(`(() => { ${VISIBLE};
    window.__filmed = end => { const run = game.run, f = [], box = id => document.getElementById(id).getBoundingClientRect(), V = game.view.camera.position.constructor;
      const over = () => { const t = box('toast'), c = box('view'), far = c.top + (1 - new V(0, 2.6, -60).project(game.view.camera).y) / 2 * c.height; return document.getElementById('toast').classList.contains('cerita') && t.height ? (t.top < box('hud').bottom || t.bottom > far || t.left < 4 || t.right > innerWidth - 4) && [t.top, box('hud').bottom, t.bottom, far, t.left, t.right].map(Math.round).join(' ') : 0; };
      return new Promise(ok => { const look = () => { if (game.run !== run) return ok(f); f.push([run.tick, __see('toast'), __see('lesson'), +!!${sheet}, __see('noisy'), over(), +!document.getElementById('doors').hidden]); run.tick >= end ? ok(f) : requestAnimationFrame(look); }; look(); }); };
  })()`);
  /** First and last tick at which the toast said `text`. */
  const span = (film, text) => { const t = film.filter(f => f[1] === text).map(f => f[0]); return t.length ? [Math.min(...t), Math.max(...t)] : null; };
  const clean = (film, label) => assert.equal(film.find(f => f[5] || (f[1] && (f[2] || f[6])))?.join(), undefined, `${label}: menutupi jalan, HUD, pelajaran, atau kartu`);
  const lasts = (film, text, from, label) => { const s = span(film, text); assert.ok(s && Math.abs(s[0] - from) <= 4 && Math.abs(s[1] - s[0] - 131) <= 4, `${label}: ${s}, seharusnya mulai ${from}`); return s; };
  /** A picture of the road as it is now, without the blinking of an invulnerable runner. */
  const photo = async file => { await p.evaluate(`(() => { const l = game.loop; l.frame = () => {}; window.__immune = game.run.immune; game.run.immune = 0; })()`); await p.evaluate(FRAMES); await p.shot(`${SHOTS}/kalimat/${file}.png`); await p.evaluate('game.run.immune = __immune, delete game.loop.frame, 0'); };
  /** The next run is filmed from its first frame until tick `end`, and nothing on the road can trip it. */
  const next = end => p.evaluate(`window.__next = (old => new Promise(ok => { const f = () => game.phase === 'run' && (game.run !== old || !game.run.tick || game.run.tick < 3) ? (game.run.immune = 99999, ok(__filmed(${end}))) : requestAnimationFrame(f); f(); }))(game.run), 0`);
  const press = async (end = 1) => { await next(end); await p.tap(width / 2, height * .6); await p.until('game.phase === "run"'); };
  const spans = [];
  await size(p, width, height);
  // A new player: it is gone when the lesson's prompt comes, and the prompt comes as early as ever.
  await p.goto(URL); // a fresh profile
  await install(); await press(150);
  await p.until('game.run.tick >= 60'); await photo(`baru-${width}`);
  await p.until('__see("lesson")'); await photo(`pelajaran-${width}`);
  let film = await p.evaluate('__next'); clean(film, 'pemain baru');
  let s = span(film, line('kuburan'));
  const prompt = film.find(f => f[2])[0];
  assert.ok(Math.abs(s[0] - 15) <= 4 && Math.abs(s[1] - 119) <= 4 && Math.abs(prompt - 120) <= 4, `pemain baru: ${s}, pelajaran ${prompt}`);
  spans.push(`pemain baru ${((s[1] - s[0] + 1) / 60).toFixed(2)}`);

  // Someone who knows the game: whole, also with a lost focus and another tab in the middle.
  await p.evaluate(`localStorage.setItem('deadlane.smashed', '1')`);
  await p.goto(URL); await install(); await press(200);
  s = lasts(await p.evaluate('__next'), line('kuburan'), 15, 'pemain lama');
  spans.push(`pemain lama ${((s[1] - s[0] + 1) / 60).toFixed(2)}`);
  await p.goto(`${URL}&seed=5`); await install(); await press(200);
  await p.until('game.run.tick >= 70');
  const away = await hide(p), at = await p.evaluate('game.run.tick');
  await sleep(2500);
  assert.deepEqual(await p.evaluate('[game.run.tick, __see("toast")]'), [at, line('kuburan')], 'jeda');
  await away.show();
  await p.tap(width / 2, height * .6);
  await p.until('!game.loop.paused && game.loop.countdown === 0', 6000);
  film = await p.evaluate('__next'); clean(film, 'jeda'); lasts(film, line('kuburan'), 15, 'jeda di tengahnya');

  // Caught in the middle of it, then "Lari lagi": gone at once, and whole again in the new run.
  await p.goto(`${URL}&seed=5`); await install(); await press();
  await p.until('game.run.tick >= 60');
  assert.equal(await p.evaluate('__see("toast")'), line('kuburan'));
  await p.evaluate('game.run.dead = true, 0');
  await p.evaluate(FRAMES);
  assert.equal(await p.evaluate('document.getElementById("toast").hidden'), true, 'hilang saat mati');
  await p.until('game.phase === "result"');
  await sleep(UNLOCK);
  const scarf = await p.evaluate('window.__old = game.run, (r => [r.x + r.width / 2, r.y + r.height * .62])(document.getElementById("again").getBoundingClientRect())');
  await next(200);
  await p.tap(...scarf);
  await p.until('game.run !== __old && game.run.tick >= 60'); await photo(`lari-lagi-${width}`);
  film = await p.evaluate('__next'); clean(film, 'Lari lagi'); lasts(film, line('kuburan'), 15, 'Lari lagi');

  // Into every chapter through its door. The hint of a rule is never late; the story follows it. A stumble has its own place.
  for (const bab of Object.keys(BAB)) {
    const floor = bab === 'kuburan' ? 5 : 2;
    let seed = 1;
    while (babFor(seed, floor) !== bab) seed++;
    await p.goto(`${URL}&seed=${seed}`); await install(); await press();
    await p.evaluate(`window.__next = __filmed(1360), Object.assign(game.run, { tick: 1000, room: ${floor * 3 - 4}, floor: ${floor - 1}, bab: '', door: { z: game.run.z + 3, order: ['safe', 'safe', 'safe'], relic: null } }), 0`);
    await p.until(`game.run.floor === ${floor}`);
    const from = await p.evaluate(`Math.round(game.run.tick - (game.run.z - game.run.firstRowZ + 1.5 * game.run.speed) / game.run.speed * 60)`), { hint } = BAB[bab], begins = hint ? 168 : 30;
    if (hint) { await p.until(`game.run.tick >= ${from + 60}`); await photo(`petunjuk-${bab}-${width}`); }
    await p.until(`game.run.tick >= ${from + begins + 50}`); await photo(`${bab}-${width}`);
    await p.evaluate('game.run.immune = 0, game.run.hordeLevel = 0, game.run.obstacles.push({ lane: game.run.lane, z: game.run.z + .3, kind: "W", hit: false }), 0');
    await p.evaluate(`new Promise(ok => { const f = () => __see('noisy').startsWith('Tersandung!') ? ok(game.run.immune = 99999) : requestAnimationFrame(f); f(); })`); await photo(`tersandung-${bab}-${width}`);
    film = (await p.evaluate('__next')).filter(f => f[0] >= from); clean(film, bab);
    assert.ok(film.some(f => f[1] === line(bab) && f[4].startsWith('Tersandung!')), `${bab}: kabar tersandung bersamaan`);
    assert.equal(film.some(f => f[3] && f[1] === line(bab)), false, `${bab}: di balik lembar`);
    if (hint) { const h = span(film, hint); assert.ok(h[0] - from <= 4 && Math.abs(h[1] - from - 167) <= 4, `${bab}: petunjuk ${h}, pintu ${from}`); }
    s = lasts(film, line(bab), from + begins, bab);
    spans.push(`${bab} ${((s[1] - s[0] + 1) / 60).toFixed(2)} mulai ${((s[0] - from) / 60).toFixed(2)}`);
  }

  // An explanation that comes in the middle takes over at once.
  await p.goto(`${URL}&seed=5`); await install(); await press();
  await p.until('game.run.tick >= 30');
  await p.evaluate(`Object.assign(game.run, { relics: ['shoes', 'bait', 'heart'], shield: true }), 0`);
  clean(await p.evaluate('__filmed(50)'), 'HUD penuh relic'); await photo(`relic-${width}`);
  await p.evaluate(`Object.assign(game.run, { rewardZ: game.run.z, rewardRelic: 'pouch' }), 0`);
  await p.until('game.run.relics.length === 4'); await p.evaluate(FRAMES);
  assert.match(await p.evaluate('__see("toast")'), /Kantong Bocor/);
  log(`kalimat bab di atas jalan (dtk): ${spans.join(', ')}`);
};

const scenarios = {
  'kalimat bab 390x844': storyLine(390, 844),
  'kalimat bab 320x568': storyLine(320, 568),
  'tertangkap 390x844': caught(390, 844),
  'tertangkap 320x568': caught(320, 568),
  'bab pasar': babPlay('pasar'),
  'bab sekolah': babPlay('sekolah'),
  'bab kampung': babPlay('kampung'),
  async 'poles: ?bab lain, garis bawah tombol, tepi tulisan jeda, layar judul'(p, log) {
    await p.goto(`${URL}&bab=kuburan&seed=4`);
    await p.evaluate(VISIBLE);
    await begin(p, true); // frozen, so a busy computer cannot let the runner trip before the message is read
    await p.evaluate(FRAMES);
    assert.deepEqual(await p.evaluate('[game.run.bab, game.run.floor, game.run.strikes.length]'), ['kuburan', 2, 0]);
    for (const q of ['&bab=toString', '&bab=kosong', '&bab=', '&bab=Pasar']) { await p.goto(`${URL}${q}&seed=4`); assert.deepEqual(await p.evaluate('[game.run.floor, game.run.onlyBab]'), [1, null], q); }
    log('?bab=kuburan tanpa aturan; nama yang tidak dikenal diabaikan');

    const line = 'getComputedStyle(document.getElementById("again")).textDecorationLine';
    await p.goto(`${URL}&seed=3`);
    await p.evaluate('document.getElementById("go").focus()');
    assert.equal(await p.evaluate('getComputedStyle(document.getElementById("go")).textDecorationLine'), 'none', '"Lari" sebelum disentuh');
    await begin(p, true);
    await finish(p, 5);
    assert.equal(await p.evaluate(line), 'none', 'sesudah sentuhan');
    await p.key('Tab');
    await p.evaluate('document.getElementById("again").focus()');
    assert.equal(await p.evaluate(line), 'underline', 'sesudah papan ketik');
    log('"Lari lagi" bergaris bawah hanya sesudah papan ketik');

    const gaps = [];
    for (const [width, height] of [[320, 568], [360, 640], [390, 844], [412, 915]]) {
      await size(p, width, height);
      await p.goto(`${URL}&seed=3`);
      await p.evaluate('document.fonts.ready.then(() => 0)');
      const label = await p.evaluate(`(() => { const e = document.getElementById('calm-label'), r = e.getBoundingClientRect(); return [r.left >= 16, r.right <= innerWidth - 16, r.bottom <= innerHeight, getComputedStyle(e).backgroundColor]; })()`);
      assert.deepEqual(label, [true, true, true, 'rgb(248, 232, 203)']);
      if (width < 400) await p.shot(`${SHOTS}/64-judul-${width}.png`);
      await begin(p);
      await p.evaluate(`delete game.loop.frame; window.dispatchEvent(new Event('blur'))`);
      await p.until('!document.getElementById("pause").hidden', 1000);
      const [left, right, lines] = await p.evaluate(`(() => { const g = document.createRange(); g.selectNodeContents(document.getElementById('pause')); const r = g.getBoundingClientRect(); return [r.left, innerWidth - r.right, g.getClientRects().length]; })()`);
      assert.ok(Math.min(left, right) >= 16 && lines === 1, `${width}: ${[left, right, lines]}`);
      gaps.push(`${width}: ${Math.round(Math.min(left, right))}`);
      if (width === 390) await p.shot(`${SHOTS}/63-jeda-390.png`);
    }
    log(`sisa tepi "Jeda. Ketuk untuk lanjut" (px): ${gaps.join(', ')}`);
  },
  'pelajaran 390x844': lessonPlay(390, 844),
  'pelajaran 320x568': lessonPlay(320, 568),
  async 'hantam: lompat, slide, terlewat, tabrak berdiri, perisai, opsi tenang'(p, log) {
    await p.goto(`${URL}&seed=12`);
    await p.tap(195, 520);
    await p.until('game.phase === "run" && game.run.tick > 0');
    await p.evaluate(VISIBLE);
    // Real play first: opening, cursed and treasure rooms, every zombie smashed with a swipe.
    const shots = new Set(), gains = new Set();
    const shot = async (name, when) => { if (when && !shots.has(name)) { shots.add(name); await still(p, name); } };
    let s = await autopilot(p, log, p.swipe, ['cursed', 'treasure'], s => s.room === 2 && s.chain === 11, async s => {
      await p.evaluate(FRAMES);
      if (s.chain) { gains.add(await p.evaluate('document.getElementById("gain").textContent')); assert.equal(await p.evaluate('__see("horde-text") || "tertutup kabar"').then(t => t === `Rantai ${s.chain}` || t === 'tertutup kabar'), true); }
      await shot('30-hantam-pertama', s.chain === 1);
      await shot('31-gelap-bermain', s.type === 'cursed' && s.z > s.first + s.spacing);
      await shot('32-perisai', s.shield);
    }, true);
    assert.deepEqual([s.dead, s.horde, s.chain, s.shield], [false, 1, 11, true]);
    assert.deepEqual([...gains], ['+1', '+2', '+3', '+4', '+5', '+6', '+7', '+8', '+9', '+10']);
    assert.ok(await p.evaluate('__see("relics").includes("Perisai")'));
    log('usapan nyata: 11 zombie di 3 ruangan dihantam beruntun, +1 sampai +10, perisai didapat, tidak pernah tersandung');

    /** Freezes the game, puts one zombie `metres` ahead in `lane`, swipes, then lets real frames run for `ticks` steps. */
    await p.evaluate(`window.__go = ticks => new Promise(ok => { const { loop } = game, end = game.run.tick + ticks; delete loop.frame; const frame = loop.frame;
      loop.frame = (dt, step) => frame.call(loop, dt, a => { if (game.run.tick < end && !game.run.dead) step(a); if (game.run.tick >= end || game.run.dead) { loop.frame = () => {}; ok(${SNAP}); } }); })`);
    const zombie = async (setup, swipe, ticks = 40) => {
      await p.evaluate(`${HOLD}; Object.assign(game.run, { immune: 0, coinItems: [], obstacles: [], air: 0, slide: 0, x: 1, lane: 1, rewardZ: Infinity }, ${setup}); game.run.door.z = 1e9; game.run.obstacles = [{ lane: game.run.testLane ?? 1, z: game.run.z + 2, kind: 'Z', hit: false }], 0`);
      if (swipe) await p.swipe(swipe);
      const s = await p.evaluate(`__go(${ticks})`);
      await p.evaluate(FRAMES);
      return s;
    };
    for (const swipe of ['up', 'down']) assert.equal((await zombie('{ chain: 3 }', swipe)).chain, 4, swipe);
    // The shield is explained once the relic text ahead of it in the queue is done.
    const toasts = [];
    for (let i = 0; i < 9; i++) {
      await p.evaluate(`Object.assign(game.run, { obstacles: [], coinItems: [] }); game.run.door.z = 1e9; __go(60).then(() => ${FRAMES})`);
      toasts.push(await p.evaluate('__see("toast")'));
    }
    assert.ok(toasts.includes('▣ Perisai: menahan satu kali tersandung.') && toasts.at(-1) === '', toasts.join(' | '));
    // A second shield in the same run is not explained again.
    s = await zombie('{ chain: 9, shield: false, tick: game.run.tick + 300 }', 'up');
    assert.deepEqual([s.chain, s.shield, await p.evaluate('__see("toast")')], [10, true, '']);
    // One zombie left in another lane.
    s = await zombie('{ chain: 5, testLane: 0 }', null);
    assert.deepEqual([s.chain, s.horde], [0, 1]);
    assert.equal(await p.evaluate('__see("noisy")'), 'Rantai putus');
    await zombie('{ chain: 4, testLane: 0, tick: game.run.tick + 300 }', null);
    assert.equal(await p.evaluate('__see("noisy")'), '', 'rantai pendek putus tanpa kabar');
    // Standing into one with the shield from the real run, at the deadliest level; then without.
    s = await zombie('{ chain: 11, testLane: 1, hordeLevel: 2, coins: 500, relics: ["pouch", "bait"], leaked: 7 }', null, 22);
    assert.deepEqual([s.dead, s.horde, s.chain, s.shield, s.coins], [false, 2, 0, false, 500]);
    assert.equal(await p.evaluate('__see("noisy")'), 'Perisai pecah!');
    await p.shot(`${SHOTS}/33-perisai-pecah.png`);
    s = await zombie('{ relics: [], hordeLevel: 1 }', null);
    assert.deepEqual([s.dead, s.horde], [false, 2]);
    assert.match(await p.evaluate('__see("noisy")'), /^Tersandung!/);
    log('lompat dan slide menghantam; terlewat memutus rantai dengan kabar hanya bila >= 5; berdiri dengan perisai: horde tetap 2, 500 koin utuh; tanpa perisai: tersandung');

    // Wall clock against simulated time around one smash, and the furthest the camera moved sideways.
    const measure = async calm => {
      await p.evaluate(`document.getElementById('calm').checked = ${calm}; ${HOLD}; Object.assign(game.run, { immune: 0, hordeLevel: 0, chain: 1, obstacles: [], air: 0, slide: 0 }), 0`);
      await sleep(1200); // earlier shakes die down
      await p.evaluate(`game.run.obstacles = [{ lane: game.run.lane, z: game.run.z + 2, kind: 'Z', hit: false }], 0`);
      await p.swipe('up');
      return p.evaluate(`new Promise(ok => { const r = game.run, tick = r.tick; let from = 0, base = 0, far = 0; delete game.loop.frame;
        const f = now => { if (!from) { from = now; base = game.loop.acc + r.tick / 60; } far = Math.max(far, Math.abs(game.view.camera.position.x));
          if (r.tick - tick < 60) requestAnimationFrame(f); else { game.loop.frame = () => {}; ok([Math.round(now - from - 1000 * (game.loop.acc + r.tick / 60 - base)), far, r.chain]); } };
        requestAnimationFrame(f); })`);
    };
    const [loud, quiet] = [await measure(false), await measure(true)];
    assert.ok(loud[0] >= 40 && loud[0] <= 75 && loud[1] > 0 && loud[2] === 2, `biasa: ${loud}`);
    assert.ok(Math.abs(quiet[0]) <= 10 && quiet[1] === 0 && quiet[2] === 2, `tenang: ${quiet}`);
    log(`satu hantaman: jeda gambar ${loud[0]} ms dan sentakan ${loud[1].toFixed(3)} m; opsi tenang ${quiet[0]} ms dan ${quiet[1]} m`);

    // Staged pictures at both sizes, one hand-stepped state each.
    await p.evaluate(`document.getElementById('calm').checked = false; window.__steps = (n, ...first) => { for (let i = 0; i < n; i++) { game.run.immune = 9999; game.step(game.run, i ? [] : first); } game.run.immune = 0; }, 0`);
    const row = (d, cells) => `...[...'${cells}'].map((kind, lane) => ({ lane, z: r.z + ${d} * r.speed, kind, hit: false })).filter(o => o.kind !== '.')`;
    for (const [width, height] of [[390, 844], [320, 568]]) {
      await size(p, width, height);
      const stage = async (name, state, after = '') => {
        await p.evaluate(`(() => { const r = game.run; ${HOLD}; Object.assign(r, { relics: ['bait'], roomType: 'safe', floor: 1, room: 1, speed: 10, chain: 0, shield: false, hordeLevel: 0, x: 1, lane: 1, air: 0, slide: 0,
          rewardZ: Infinity, payZ: 1e9, rewardBounty: 0, coinItems: [], obstacles: [], door: { z: 1e9, order: [], relic: null }, tick: r.tick + 400, payout: null, noisyTick: -1e9 }, ${state}); __steps(200);
          r.obstacles = [${row(0.35, '.Z.')}, ${row(1.35, 'L.Z')}, ${row(2.25, 'ZWH')}, ${row(3.15, '.Z.')}]; ${after} })()`);
        await sleep(1000);
        await p.shot(`${SHOTS}/${name}-${width}.png`);
      };
      await stage('40-zombie-di-depan', '{ hordeLevel: 0, chain: 4, rewardBounty: 10 }');
      for (const n of [4, 12, 22]) await stage(`41-dihantam-${n}`, '{ chain: 6, rewardBounty: 21 }', `__steps(10); __steps(5, 'up'); while (r.obstacles[0].smashed === undefined) __steps(1); __steps(${n})`);
      await stage('42-horde-1', '{ hordeLevel: 1 }');
      for (const [lane, name] of ['kiri', 'tengah', 'kanan'].entries()) {
        await stage(`43-horde-2-${name}`, `{ hordeLevel: 2, x: ${lane}, lane: ${lane} }`);
        await stage(`44-horde-2-slide-${name}`, `{ hordeLevel: 2, x: ${lane}, lane: ${lane} }`, "r.obstacles = []; __steps(8, 'down')");
      }
      await stage('45-gelap', '{ roomType: "cursed", hordeLevel: 1 }');
      await stage('46-kartu-aman-rantai', '{ hordeLevel: 1, chain: 12, shield: true, bounties: { safe: 15, treasure: 30, cursed: 0 } }', "r.obstacles = []; r.room = 8; r.floor = 3; r.door = { z: r.z + 24, order: ['safe', 'treasure', 'cursed'], relic: 'pouch' }");
      assert.deepEqual(await p.evaluate('[...document.querySelectorAll("#doors small")].map(e => e.innerText)'), ['Horde tetap', 'Banyak koin, horde maju', 'Gelap, horde maju']);
      await p.evaluate('game.run.door = { z: game.run.z, order: ["cursed", "cursed", "cursed"], relic: null }, game.step(game.run)');
      await p.evaluate(FRAMES);
      assert.deepEqual(await p.evaluate('[__see("noisy"), game.run.hordeLevel, game.run.floor]'), ['Horde menyusul!', 2, 4]);
    }
    log('lantai 4: kartu dan kabar "Horde menyusul!" cocok; tangkapan layar 390x844 dan 320x568 dibuat');
    await finish(p, 5);
    assert.match(await p.evaluate('document.getElementById("result").innerText'), /Rantai terpanjang: 11/);
  },

  async 'sentuh: mulai, lari, pintu, gelap, tersandung, mati, ulang'(p, log) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `
      window.__listeners = 0;
      const add = EventTarget.prototype.addEventListener, del = EventTarget.prototype.removeEventListener;
      EventTarget.prototype.addEventListener = function (...a) { window.__listeners++; return add.apply(this, a); };
      EventTarget.prototype.removeEventListener = function (...a) { window.__listeners--; return del.apply(this, a); };` });
    await p.goto(`${URL}&seed=12`);
    await p.shot(`${SHOTS}/01-mulai.png`);
    await p.tap(195, 520);
    await p.until('game.phase === "run" && game.run.tick > 5');
    let shotRun = false, shotDoor = false;
    let s = await autopilot(p, log, p.swipe, ['cursed'], s => s.room === 1, async s => {
      if (!shotRun && s.z > 40) { shotRun = true; await still(p, '02-lari'); }
      if (!shotDoor && s.door.z - s.z < 2.4 * s.speed) { shotDoor = true; await still(p, '03-pintu'); }
    });
    assert.deepEqual([s.dead, s.type, s.horde], [false, 'cursed', 0], 'melewati ruangan 1 tanpa tersandung lalu masuk Terkutuk');
    log(`ruangan 1 dilewati dengan swipe, koin ${s.coins}, pintu Terkutuk terpilih`);
    await p.until('game.run.z > game.run.firstRowZ - 8');
    await still(p, '04-gelap');
    for (const level of [1, 2]) {
      await p.until(`game.run.hordeLevel >= ${level}`, 30000);
      await sleep(300);
      await still(p, `0${4 + level}-horde-${level}`);
    }
    await p.until('game.run.dead', 30000);
    await sleep(250);
    await p.shot(`${SHOTS}/07-mati.png`);
    await p.until('game.phase === "result"');
    await p.shot(`${SHOTS}/08-hasil.png`);
    const result = await p.evaluate('document.getElementById("result").innerText');
    assert.match(result, /Bab 1, halaman 2 · Edisi 12\b/);
    assert.doesNotMatch(result, /%|Lantai|[Rr]uang|Seed/);
    assert.equal(await p.evaluate('document.querySelectorAll("#result-doors .cursed").length'), 1);
    log('layar hasil memuat edisi dan deretan pintu, tanpa persentase dan istilah lama');

    // Cards, relics, the reward slot and the door list are rewritten in place and differ from run to run.
    const count = () => p.evaluate(`(() => { const changing = '#doors > *, #relics > *, #reward > *, #result-doors > *'; let n = 0; game.view.scene.traverse(() => n++); const m = game.view.renderer.info.memory;
      return [window.__listeners, n, m.geometries, m.textures, [...document.querySelectorAll('*')].filter(e => !e.closest(changing)).length, document.querySelectorAll('#doors > *').length <= 3]; })()`);
    const die = async () => {
      await p.evaluate('while (!game.run.dead) game.step(game.run)');
      await p.until('game.phase === "result"');
    };
    let before = null, slowest = 0;
    // Timed inside the page, from the finger lifting to the first simulated step, so debugger stalls do not count.
    await p.evaluate(`addEventListener('pointerup', () => { const old = game.run, from = performance.now(); window.__restart = null;
      const watch = () => { if (game.run !== old && game.run.tick > 0) window.__restart = performance.now() - from; else requestAnimationFrame(watch); }; watch(); }, true)`);
    for (let i = 0; i < 21; i++) {
      const seed = await p.evaluate('game.run.seed');
      await sleep(UNLOCK);
      await p.tap(195, 180); // anywhere on the result screen
      await p.until('window.__restart');
      slowest = Math.max(slowest, Math.round(await p.evaluate('window.__restart')));
      assert.notEqual(await p.evaluate('game.run.seed'), seed);
      await die();
      before ??= await count(); // the first restart is the baseline, then 20 more
    }
    assert.deepEqual(await count(), before);
    assert.ok(slowest <= 1000, `ulang paling lama ${slowest} ms`);
    log(`T9: 20 ulang, [listener, objek scene, geometri, tekstur, elemen DOM tetap, kartu <= 3] tetap [${before}]; satu ketukan sampai lari paling lama ${slowest} ms`);
  },

  async 'papan ketik: panah, WASD, Enter, seed sama'(p, log) {
    await p.goto(`${URL}&seed=7`);
    await sleep(1500); // a new browser draws the closed book for the first time behind the title
    await p.key('Enter');
    await p.until('game.phase === "run" && game.run.tick > 0');
    await p.evaluate('game.run.immune = 99999');
    for (const [code, check] of [['ArrowLeft', 'lane === 0'], ['KeyD', 'lane === 1'], ['ArrowRight', 'lane === 2'], ['KeyA', 'lane === 1'],
      ['ArrowUp', 'air > 0'], ['KeyS', 'slide > 0'], ['KeyW', 'air > 0'], ['ArrowDown', 'slide > 0']]) {
      await p.key(code);
      await p.until(`game.run.${check}`, 400);
    }
    log('delapan tombol bekerja');
    await p.goto(`${URL}&seed=7`);
    await p.key('Enter');
    await p.until('game.phase === "run" && game.run.tick > 0');
    const codes = { left: 'ArrowLeft', right: 'KeyD', up: 'KeyW', down: 'ArrowDown' };
    // Treasure, then cursed: the second door carries a bounty of 15 and a relic, earned by real play.
    const doors = ['treasure', 'cursed', 'treasure'], shots = new Set();
    const shot = async (name, when) => { if (when && !shots.has(name)) { shots.add(name); await still(p, name); } };
    const text = id => p.evaluate(`document.getElementById('${id}').innerText.replace(/\\s+/g, ' ')`);
    const seen = {};
    const s = await autopilot(p, log, a => p.key(codes[a]), doors, s => s.room === 3, async s => {
      // The HUD is drawn after the step that stopped the game, so give it a frame.
      await p.evaluate('new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(() => ok())))');
      if (s.room === 1) {
        if (!seen.noisy) { seen.noisy = await text('noisy'); assert.equal(s.horde, 1); }
        await shot('09-harta-berisik', s.z > s.first - 14);
        if (s.door.z - s.z < 2.2 * s.speed) { seen.cards ??= await text('doors'); await shot('14-kartu-hadiah', true); }
      }
      if (s.room === 2 && s.bounty) { const t = await text('reward'); if (t.startsWith('Di ujung')) seen.waiting ??= [t, s.bounty]; /* the last payout may still be on screen */ await shot('15-di-ujung', s.z > s.first + 13 * s.spacing); }
      if (s.room === 2 && !s.bounty) { seen.paid ??= await text('reward'); await shot('16-pembayaran', true); }
    });
    assert.deepEqual([s.dead, s.room], [false, 3]);
    assert.match(seen.noisy, /×2/);
    assert.match(seen.cards, /\+15/);
    assert.ok(seen.waiting[0].startsWith(`Di ujung: +${seen.waiting[1]}`) && seen.waiting[1] >= 15, seen.waiting.join());
    assert.ok(s.pays.bounty >= 15);
    assert.equal(seen.paid, `+${s.pays.bounty} ×${s.pays.multiplier} = ${s.pays.bounty * s.pays.multiplier}`);
    assert.deepEqual(s.bounties, { safe: 45, treasure: 0, cursed: 15 });
    assert.equal(s.relics.length, 1);
    log(`Harta lalu Terkutuk dengan papan ketik: "${seen.noisy}" | "${seen.waiting[0]}" | "${seen.paid}", koin ${s.coins}`);
    await p.until('game.phase === "result"', 60000);
    const seed = await p.evaluate('game.run.seed');
    assert.equal(seed, 7);
    await sleep(UNLOCK);
    await p.evaluate('document.getElementById("same-seed").click()');
    await p.until('game.phase === "run" && game.run.tick > 0');
    assert.equal(await p.evaluate('game.run.seed'), 7);
    await p.evaluate('while (!game.run.dead) game.step(game.run)');
    await p.until('game.phase === "result"');
    await sleep(UNLOCK);
    await p.key('Enter');
    await p.until('game.phase === "run" && game.run.tick > 0');
    assert.notEqual(await p.evaluate('game.run.seed'), 7);
    log('Edisi sama dan Enter untuk ulang bekerja');
    assert.ok(Number(await p.evaluate('localStorage.getItem("deadlane.best")')) > 0);
    assert.deepEqual(await p.evaluate('Object.keys(localStorage).sort()'), ['deadlane.best', 'deadlane.cling', 'deadlane.smashed']);
  },

  async 'jeda, pointercancel, blur, tab tersembunyi 10 dtk'(p, log) {
    await p.goto(`${URL}&seed=3`);
    await p.tap(195, 520);
    await p.until('game.run.tick > 5');
    await p.touch('touchStart', 195, 500);
    await p.touch('touchMove', 185, 500);
    await p.touch('touchCancel');
    await p.touch('touchStart', 100, 500);
    await p.touch('touchEnd');
    await sleep(100);
    assert.equal(await p.evaluate('game.run.lane'), 1);
    await p.touch('touchStart', 195, 500);
    for (const x of [150, 100, 50, 10]) await p.touch('touchMove', x, 500);
    await p.touch('touchEnd');
    await sleep(100);
    assert.equal(await p.evaluate('game.run.lane'), 0);
    await p.swipe('right');
    await sleep(100);
    assert.equal(await p.evaluate('game.run.lane'), 1);
    log('pointercancel tidak memicu aksi; satu usapan panjang = satu aksi');

    const { real, show } = await hide(p);
    const tick = await p.evaluate('game.run.tick');
    await p.evaluate(`(() => { let from = 0; const watch = now => {
      if (!from && game.loop.countdown > 0) from = now;
      if (game.run.tick > ${tick}) window.__resumed = [Math.round(now - from), game.run.tick - ${tick}]; else requestAnimationFrame(watch); };
      requestAnimationFrame(watch); })()`);
    await sleep(10000);
    assert.equal(await p.evaluate('game.run.tick'), tick);
    await show();
    await p.until('game.loop.countdown > 0', 3000);
    await sleep(700);
    assert.equal(await p.evaluate('game.run.tick'), tick);
    await p.until('!!window.__resumed', 8000);
    const [waited, jump] = await p.evaluate('window.__resumed');
    assert.ok(waited > 2500 && jump < 20, `hitung mundur ${waited} ms, lompatan ${jump} langkah`);
    log(`T12: 10 dtk tersembunyi (${real ? 'tab lain di depan, document.hidden asli' : 'peristiwa visibilitychange tiruan'}), simulasi diam di langkah ${tick}, lanjut setelah ${waited} ms, lompatan ${jump} langkah`);

    // Nobody is steering here, so keep the run alive for the focus check.
    await p.evaluate('game.run.immune = 99999');
    assert.equal(await p.evaluate('game.phase'), 'run');
    await p.evaluate('window.dispatchEvent(new Event("blur"))');
    assert.equal(await p.evaluate('game.loop.paused'), true);
    await p.tap(195, 500);
    await p.until('game.loop.countdown > 0', 1000);
    await still(p, '10-hitung-mundur');
    log('kehilangan fokus menjeda; ketukan melanjutkan dengan hitung mundur');
  },

  async 'horde tidak menutupi jalur; HUD terpadat; draw call dan segitiga'(p, log) {
    await p.goto(`${URL}&seed=5`);
    await begin(p);
    const visible = [];
    for (const [width, height] of [[390, 844], [360, 640], [412, 915], [320, 568], [768, 1024], [1280, 720]]) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
      for (const level of [0, 1, 2]) {
        await p.evaluate(`game.run.hordeLevel = ${level}; game.run.immune = 99999; game.run.z = 30; game.run.door.z = 1e9; game.run.obstacles = []`);
        // Highest point of the horde on screen, against the bottom edge (-1) and the ground just ahead of the player.
        const [top, ahead, sides] = await p.evaluate(`(async () => {
          for (let i = 0; i < 240; i++) { game.run.immune = 99999; game.step(game.run); }
          await ${FRAMES};
          const cam = game.view.camera, V = cam.position.constructor, y = (x, h, z) => new V(x, h, z).project(cam).y;
          let top = -Infinity;
          game.view.scene.traverse(o => {
            if (o.name !== 'zombie') return;
            const at = o.geometry.getAttribute('position');
            for (let i = 0; i < o.count; i++) {
              const m = cam.matrix.clone(); o.getMatrixAt(i, m);
              for (let k = 0; k < at.count; k++) top = Math.max(top, new V().fromBufferAttribute(at, k).applyMatrix4(m).project(cam).y);
            }
          });
          const reach = -cam.position.y / Math.tan(cam.fov * Math.PI / 360 + Math.atan(1 / 3)) + cam.position.z;
          return [top, y(0, 0, -1), Math.abs(new V(2.4, 0, Math.min(0, reach)).project(cam).x)]; })()`);
        assert.ok(top < ahead && sides <= 1, `${width}x${height} tingkat ${level}: horde sampai ${top}, jalur di depan mulai ${ahead}, tepi ${sides}`);
        assert.equal(top > -1, level > 0, `${width}x${height} tingkat ${level}: horde ${level ? 'harus' : 'tidak boleh'} terlihat (${top})`);
      }
      // Share of the player's blue pixels left once the horde (level 2) is drawn over them, standing and sliding in each lane.
      const seen = await p.evaluate(`(() => {
        const r = game.run, { view } = game, horde = [], c = document.createElement('canvas'), el = view.renderer.domElement;
        view.scene.traverse(o => { if (o.name === 'zombie') horde.push(o); });
        c.width = el.width; c.height = el.height;
        const g = c.getContext('2d', { willReadFrequently: true });
        const blue = shown => { for (const o of horde) o.visible = shown; view.draw(r, 0, 0); g.drawImage(el, 0, 0); let n = 0; const d = g.getImageData(0, 0, c.width, c.height).data;
          for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 150 && d[i + 2] > d[i] + 60) n++; return n; };
        const out = [];
        for (const lane of [0, 1, 2]) for (const slide of [0, 15]) {
          r.lane = r.x = lane;
          for (let i = 0; i < 90; i++) { r.immune = 9; game.step(r); }
          let worst = 1; // over one running cycle
          for (let i = 0; i < 8; i++) { for (let k = 0; k < 5; k++) game.step(r); r.immune = 0; r.slide = slide; const all = blue(false); worst = Math.min(worst, all > 500 ? blue(true) / all : 0); }
          out.push(+worst.toFixed(3));
        }
        r.lane = r.x = 1; r.slide = 0; r.immune = 99999;
        return out; })()`);
      assert.ok(Math.min(...seen) >= 0.85, `${width}x${height}: badan pemain terlihat ${seen}`);
      visible.push(Math.min(...seen));
      if (width === 360 || width === 1280) await p.shot(`${SHOTS}/11-horde-${width}x${height}.png`);
    }
    log(`horde tingkat 2: paling sedikit ${Math.round(100 * Math.min(...visible))}% badan pemain terlihat, berdiri dan slide, 3 jalur x 6 ukuran layar`);
    log('horde 3D: di luar layar pada tingkat 0, terlihat pada 1 dan 2, tidak pernah menutupi jalur di depan pemain; 6 ukuran layar x 3 tingkat');
    // Crowded HUD: three relics, a fourth on its way, five-digit coins, three bounties, a floor-8 door.
    for (const [width, height] of [[360, 640], [390, 844], [320, 568], [412, 915], [360, 800]]) {
      const size = `${width}x${height}`, keep = width === 390 || size === '360x640';
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
      await p.evaluate(`game.run.tick += 300; game.loop.frame = () => {}; Object.assign(game.run, { relics: ['bait', 'heart', 'pouch'], hordeLevel: 2, stumbledThisFloor: true, immune: 0, chain: 123, shield: true,
        coins: 12345, room: 0, payout: null, noisyTick: -1e9, speed: 15.6, rewardRelic: 'shoes', rewardBounty: 150, rewardZ: game.run.z + 20,
        bounties: { safe: 45, treasure: 150, cursed: 120 }, door: { z: game.run.z + 3 * 15.6 - 0.1, order: ['safe', 'treasure', 'cursed'], relic: 'shoes' } })`);
      const layout = `(() => {
        const box = id => document.getElementById(id).getBoundingClientRect(), V = game.view.camera.position.constructor, c = box('view');
        const y = z => c.top + (1 - new V(0, 0, z).project(game.view.camera).y) / 2 * c.height;
        const out = [], cards = box('doors'), hud = box('hud');
        if (cards.height && cards.bottom > y(-3 * 15.6)) out.push(\`kartu sampai \${cards.bottom}, garis pintu di \${y(-3 * 15.6)}\`);
        if (cards.height && hud.bottom > cards.top) out.push(\`HUD sampai \${hud.bottom}, kartu mulai \${cards.top}\`);
        const toast = box('toast');
        if (Math.max(hud.bottom, toast.bottom) > y(-55)) out.push('HUD atau toast menutupi jalur');
        if (toast.height && !cards.height && toast.top < hud.bottom) out.push('toast menimpa HUD');
        for (const el of document.querySelectorAll('#coins, #reward, #mult, #noisy, #doors div')) if (el.scrollWidth > el.clientWidth + 1) out.push('terpotong: ' + (el.id || el.className) + ' ' + el.innerText);
        if (box('noisy').width && box('noisy').left < hud.left - 0.5) out.push('kabar melewati tepi HUD');
        return out; })()`;
      await sleep(250);
      assert.deepEqual(await p.evaluate(layout), [], size);
      if (keep) await p.shot(`${SHOTS}/12-pintu-hadiah-${size}.png`);
      // The loop stays frozen; one step by hand reaches each moment, however slow the debugger is.
      await p.evaluate('game.run.obstacles = []; game.run.rewardZ = game.run.z; game.step(game.run)');
      await sleep(400);
      assert.equal(await p.evaluate('document.getElementById("reward").innerText'), '+150 ×4 ×2 = 1200');
      assert.deepEqual(await p.evaluate(layout), [], `${size} saat dibayar`);
      if (keep) await p.shot(`${SHOTS}/13-dibayar-${size}.png`);
      await p.evaluate('game.run.payout = null; game.run.hordeLevel = 1; game.run.door.order = ["treasure", "treasure", "treasure"]; game.run.door.z = game.run.z; game.step(game.run)');
      await sleep(400);
      assert.equal(await p.evaluate('document.getElementById("noisy").innerText'), 'Berisik! Koin kini ×4');
      assert.ok(await p.evaluate('document.getElementById("toast").innerText.includes("Sepatu Licin")'));
      assert.deepEqual(await p.evaluate(layout), [], `${size} saat berisik`);
      if (keep) await p.shot(`${SHOTS}/17-berisik-${size}.png`);
      // Longest news over cards, with all four relics and four digits lost.
      for (const [bait, expected] of [[false, 'Tersandung! Horde menempel · −9999 koin'], [true, 'Umpan terpakai! Depan lebih padat · −9999 koin']]) {
        await p.evaluate(`Object.assign(game.run, { relics: ['bait', 'heart', 'pouch', 'shoes'], stumbledThisFloor: ${!bait}, hordeLevel: 1, coins: 99990, immune: 0, coinItems: [], speed: 15.6, chain: 123, shield: false,
          bounties: { safe: 45, treasure: 150, cursed: 120 }, door: { z: game.run.z + 3 * 15.6 - 0.1, order: ['safe', 'treasure', 'cursed'], relic: null },
          obstacles: [{ lane: game.run.x, z: game.run.z + 0.2, kind: 'W', hit: false }] }); game.step(game.run)`);
        await sleep(400);
        assert.equal(await p.evaluate('document.getElementById("noisy").innerText'), expected);
        assert.ok(await p.evaluate('!document.getElementById("doors").hidden'));
        await p.evaluate('game.run.shield = true, 0');
        await p.evaluate(FRAMES);
        assert.deepEqual(await p.evaluate(layout), [], `${size} kabar "${expected}"`);
        if (keep || width === 320) await p.shot(`${SHOTS}/18-kabar-${bait ? 'umpan' : 'tersandung'}-${size}.png`);
      }
    }
    log('HUD terpadat, kartu berhadiah, pembayaran dan peringatan Harta muat pada 5 ukuran layar tanpa menutupi jalur');
    await p.evaluate('document.getElementById("result").hidden = true');
    // Worst case: a treasure room with a door in view.
    const [calls, triangles] = await p.evaluate(`(async () => {
      delete game.loop.frame; game.run.immune = 99999;
      game.run.floor = 5; game.run.room = 12; game.run.door = { z: game.run.z, order: ['treasure', 'treasure', 'treasure'], relic: null };
      let worst = [0, 0];
      const end = performance.now() + 6000;
      while (performance.now() < end) {
        await new Promise(requestAnimationFrame);
        game.run.immune = 99999;
        if (game.run.door.z > game.run.z + 1000) break;
        // Horde at the back, shield on and breaking, a zombie in flight, dust: every mesh at once.
        if (game.run.roomType === 'treasure') {
          game.run.door.z = game.run.z + 25; game.run.hordeLevel = 2; game.run.slide = 20; game.run.shield = game.run.tick % 20 < 10;
          const zombie = game.run.obstacles.find(o => o.kind === 'Z'); if (zombie) zombie.smashed = game.run.tick;
        }
        const r = game.view.renderer.info.render;
        worst = [Math.max(worst[0], r.calls), Math.max(worst[1], r.triangles)];
      }
      return worst; })()`);
    assert.ok(calls <= 60 && triangles <= 50000);
    log(`terberat yang terlihat: ${calls} draw call, ${triangles} segitiga (anggaran 60 / 50.000)`);
  },

  async 'pesan: tersandung dekat pintu, koin jatuh, relic lalu lantai baru'(p, log) {
    await p.goto(`${URL}&seed=3`);
    await begin(p, true);
    await p.evaluate(VISIBLE);
    // Steps by hand, two per frame, and notes for how many steps each message was visible in total.
    const play = (setup, n) => p.evaluate(`(async () => {
      const r = game.run, wall = z => ({ lane: r.x, z, kind: 'W', hit: false }), from = r.tick, room = r.room, seen = {};
      Object.assign(r, { immune: 0, coinItems: [], obstacles: [], rewardZ: Infinity, payout: null, noisyTick: -1e9 }, (${setup})(r, wall));
      for (let i = 0; i < ${n}; i += 2) {
        game.step(r); game.step(r);
        if (r.room !== room) r.obstacles = [];
        await ${FRAMES};
        for (const id of ['noisy', 'toast']) { const t = __see(id); if (t) { const m = seen[t] ??= { id, first: r.tick - from, steps: 0, afterDoor: 0 }; m.steps += 2; m.last = r.tick - from; if (r.room !== room) m.afterDoor += 2; } }
      }
      return { seen, coins: r.coins, cards: !document.getElementById('doors').hidden }; })()`);
    const door = seconds => `door: { z: r.z + ${seconds} * r.speed, order: ['safe', 'safe', 'safe'], relic: null }`;
    const news = 'Tersandung! Horde dekat · −118 koin';
    for (const seconds of [2.9, 1.45]) {
      const r = await play(`(r, wall) => ({ relics: ['pouch'], coins: 1180, hordeLevel: 0, obstacles: [wall(r.z + 0.2)], ${door(seconds)} })`, 240);
      assert.equal(r.coins, 1062);
      assert.ok(r.seen[news], `kabar saat kartu tampil: ${JSON.stringify(r.seen)}`);
      const m = r.seen[news];
      assert.ok(m.first <= 6 && m.steps >= 90 && m.steps === m.last - m.first + 2 && m.afterDoor <= 6, JSON.stringify(m));
      log(`tersandung ${seconds} dtk sebelum pintu: "${news}" terlihat mulai langkah ${m.first} selama ${m.steps} langkah, ${m.afterDoor} langkah lewat garis`);
    }
    await p.evaluate(`Object.assign(game.run, { relics: ['pouch'], coins: 1180, hordeLevel: 0, immune: 0, obstacles: [{ lane: game.run.x, z: game.run.z + 0.2, kind: 'W', hit: false }], door: { z: game.run.z + 2.5 * game.run.speed, order: ['treasure', 'safe', 'cursed'], relic: 'shoes' } }); game.step(game.run)`);
    await sleep(400);
    await p.shot(`${SHOTS}/19-tersandung-saat-kartu.png`);
    // A relic in the last room of a floor: its text waits for the cards and is not lost to the new chapter or to a stumble.
    // The chapter's line of story only takes what time is left over.
    const setup = `(r, wall) => { setTimeout(() => { r.immune = 0; r.hordeLevel = 0; r.obstacles = [wall(r.z + 1)]; }, 5000); return { relics: ['pouch'], coins: 0, hordeLevel: 0, room: 2, floor: 1, rewardZ: r.z, rewardRelic: 'shoes', ${door(1.4)} }; }`;
    const { seen } = await play(setup.replace('return {', 'r.obstacles = []; return {'), 230);
    await p.shot(`${SHOTS}/20-relic-setelah-lantai.png`);
    const rest = (await play('(r, wall) => ({ door: { z: Infinity, order: [], relic: null }, hordeLevel: 0, obstacles: [wall(r.z + 0.2)] })', 340)).seen;
    const total = start => { let n = 0; for (const s of [seen, rest]) for (const [t, m] of Object.entries(s)) if (t.includes(start)) n += m.steps; return n; };
    const relic = total('Sepatu Licin');
    assert.ok(Math.abs(relic - 270) <= 6 && Object.values(BAB).every(b => total(b.nama) <= 134), `relic ${relic}`);
    log(`penjelasan relic terlihat ${relic} langkah (270) walau Bab berganti dan tersandung; kalimat bab mengalah`);
    await p.evaluate(`Object.assign(game.run, { rewardZ: game.run.z, rewardRelic: 'bait', immune: 0, hordeLevel: 0, obstacles: [{ lane: game.run.x, z: game.run.z + 0.2, kind: 'W', hit: false }] }); game.step(game.run)`);
    await p.evaluate(FRAMES);
    assert.ok(await p.evaluate('__see("toast").includes("Umpan") && __see("noisy").includes("Tersandung")'));
    await p.evaluate('delete game.loop.frame, 0');
    await finish(p, 1);
    await sleep(UNLOCK);
    await p.tap(195, 180);
    await p.until('game.phase === "run" && game.run.tick > 0');
    assert.deepEqual(await p.evaluate('[__see("toast"), __see("noisy")]'), ['', '']);
    log('tidak ada pesan terbawa ke run berikutnya');
  },

  async 'kartu menulis akibat sebenarnya'(p, log) {
    await p.goto(`${URL}&seed=3`);
    await begin(p, true);
    for (const [level, relics, safe, treasure] of [[0, [], 'tetap', 'maju'], [1, [], 'mundur', 'maju'], [2, [], 'mundur', 'tetap'], [1, ['heart'], 'tetap', 'maju'], [2, ['heart'], 'mundur', 'tetap']]) {
      await p.evaluate(`Object.assign(game.run, { hordeLevel: ${level}, relics: ${JSON.stringify(relics)}, obstacles: [], door: { z: game.run.z + 2.5 * game.run.speed, order: ['safe', 'treasure', 'cursed'], relic: null } }), 0`);
      await p.evaluate(FRAMES);
      assert.deepEqual(await p.evaluate('[...document.querySelectorAll("#doors small")].map(e => e.innerText)'), [`Horde ${safe}`, `Banyak koin, horde ${treasure}`, 'Gelap'], `tingkat ${level} ${relics}`);
      if (level === 1 && relics.length) { await sleep(300); await p.shot(`${SHOTS}/21-aman-jantung-takut.png`); }
    }
    log('teks kartu cocok untuk tingkat 0-2, dengan dan tanpa Jantung Takut');
  },

  async 'mendatar: penutup, usapan di sisi layar, layar pendek'(p, log) {
    await size(p, 844, 390);
    await p.goto(`${URL}&seed=3`);
    await p.tap(422, 200);
    await p.key('Enter');
    await sleep(150);
    assert.equal(await p.evaluate('game.phase'), 'title', 'ponsel mendatar tidak memulai run');
    await size(p, 390, 844);
    await p.until('document.getElementById("rotate").hidden');
    await begin(p);
    await size(p, 844, 390);
    await p.until('game.loop.paused', 2000);
    const tick = await p.evaluate('game.run.tick');
    await p.tap(422, 200);
    await p.key('Enter');
    await p.evaluate('window.dispatchEvent(new Event("focus"))');
    await sleep(300);
    assert.deepEqual(await p.evaluate('[game.loop.paused, game.run.tick, document.getElementById("rotate").checkVisibility()]'), [true, tick, true]);
    await p.shot(`${SHOTS}/23-putar-ponsel.png`);
    await size(p, 390, 844);
    await p.until('game.loop.countdown > 2', 2000);
    assert.equal(await p.evaluate('game.run.tick'), tick);
    log('ponsel mendatar menjeda; ketukan, Enter dan fokus tidak melanjutkan; tegak = hitung mundur 3 dtk');
    await size(p, 1024, 768);
    await p.goto(`${URL}&seed=3`);
    await p.tap(512, 400);
    await p.until('game.run.tick > 0');
    for (const [x, dx, lane] of [[60, 40, 2], [960, -40, 1]]) {
      await p.touch('touchStart', x, 300);
      await p.touch('touchMove', x + dx, 300);
      await p.touch('touchEnd');
      await p.until(`game.run.lane === ${lane}`, 500);
    }
    assert.equal(await p.evaluate('getComputedStyle(document.documentElement).touchAction'), 'none');
    log('tablet: usapan di kedua sisi layar diterima');
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await size(p, 844, 300, false);
    await p.goto(`${URL}&seed=3`);
    const reach = id => p.evaluate(`(() => { const s = document.getElementById('${id}'), kids = [...s.children].filter(e => e.offsetParent), top = s.getBoundingClientRect().top;
      s.scrollTop = 0; const first = kids[0].getBoundingClientRect().top - top;
      s.scrollTop = 1e6; const last = s.getBoundingClientRect().bottom - kids.at(-1).getBoundingClientRect().bottom;
      s.scrollTop = 0; return [first >= 0, last >= 0, kids.every(e => e.getBoundingClientRect().height > 10)]; })()`);
    assert.deepEqual(await reach('title'), [true, true, true]);
    await p.key('Enter');
    await p.until('game.run.tick > 0');
    await p.evaluate('game.run.choices = Array.from({ length: 12 }, (_, i) => ({ type: ["safe", "treasure", "cursed"][i % 3], hordeBefore: i % 3 })), 0');
    await finish(p, 5);
    await p.evaluate('document.getAnimations().forEach(a => a.finish())'); // the book at rest
    assert.deepEqual(await reach('result'), [true, true, true]);
    log('layar pendek 844x300: judul, hasil, dan 12 pintu bisa dijangkau');
  },

  async 'buku: lembar bab, jeda, ruangan gelap, opsi tenang, Tamat muat'(p, log) {
    const sheet = `(() => { const e = document.getElementById('lembar'); return e.checkVisibility() ? [e.innerText.replace(/\\s+/g, ' ').trim(), e.classList.contains('tinta')] : null; })()`;
    /** Stands one step before the door into chapter 2, then goes through and `ticks` further. */
    const chapter = async (type, ticks) => {
      await p.goto(`${URL}&seed=5`);
      await begin(p, true);
      await p.evaluate(`(() => { const r = game.run; Object.assign(r, { room: 2, immune: 99999, obstacles: [], coinItems: [], door: { z: r.z, order: ['${type}', '${type}', '${type}'], relic: null } });
        for (let i = 0; i <= ${ticks}; i++) game.step(r); })()`);
      await p.evaluate(FRAMES);
    };
    for (const [type, dark] of [['safe', false], ['cursed', true]]) {
      await chapter(type, 12);
      assert.deepEqual(await p.evaluate(sheet), [`Bab 2 ${BAB[babFor(5, 2)].nama} ${BAB[babFor(5, 2)].kalimat}`, dark]);
      await p.shot(`${SHOTS}/60-lembar-${type}.png`);
    }
    // Every line of the story on both phones: whole, inside its paper, at least 11 px, and clear of the buttons.
    for (const [width, height] of [[390, 844], [320, 568]]) {
      const text = (ids, box) => p.evaluate(`(() => { const b = document.querySelector('${box}').getBoundingClientRect(), all = ${JSON.stringify(ids)}.map(q => { const e = document.querySelector(q), g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(); return { q, r, kotak: e.getBoundingClientRect(), size: parseFloat(getComputedStyle(e).fontSize), wide: e.scrollWidth > e.clientWidth + 1 }; });
        return all.flatMap(({ q, r, kotak, size, wide }, i) => [size < 11 && 'kecil', wide && 'terpotong', (r.left < Math.max(b.left, 0) + 4 || r.right > Math.min(b.right, innerWidth) - 4 || r.top < b.top || r.bottom > b.bottom) && 'keluar', i && kotak.top < all[i - 1].kotak.bottom - 1 && 'bertumpuk'].filter(Boolean).map(w => q + ' ' + w + ' ' + size + ' ' + [r.left, r.right, r.top, r.bottom, b.left, b.right, b.top, b.bottom].map(Math.round))); })()`);
      await size(p, width, height);
      await p.goto(`${URL}&seed=5`);
      await p.evaluate('document.fonts.ready.then(() => 0)');
      assert.equal(await p.evaluate(`document.querySelector('#kata p').innerText`), 'Find the last page before the ink finds you.');
      assert.deepEqual(await text(['#kata p', '#kata .touch', '#go', '#calm-label'], '#title'), [], `judul ${width}`);
      assert.deepEqual(await text(['#kata p', '#kata .touch'], '#kata'), [], `kertas judul ${width}`);
      await p.shot(`${SHOTS}/65-judul-${width}.png`);
      for (const [bab, { nama, kalimat }] of Object.entries(BAB)) {
        await p.goto(`${URL}&seed=5&bab=${bab}`);
        await begin(p, true);
        await p.evaluate(`(() => { const r = game.run; Object.assign(r, { room: 5, immune: 99999, obstacles: [], coinItems: [], door: { z: r.z, order: ['safe', 'safe', 'safe'], relic: null } }); for (let i = 0; i <= 12; i++) game.step(r); })()`);
        await p.evaluate(FRAMES);
        assert.deepEqual(await p.evaluate(sheet), [`Bab 3 ${nama} ${kalimat}`, false]);
        assert.deepEqual(await text(['#lembar b', '#lembar strong', '#lembar span'], '#lembar'), [], `lembar ${bab} ${width}`);
        await p.shot(`${SHOTS}/66-lembar-${bab}-${width}.png`);
      }
      await p.goto(`${URL}&seed=5`);
      await begin(p);
      await p.evaluate('game.run.hordeLevel = 2, game.run.immune = 0, game.run.obstacles = [{ lane: game.run.lane, z: game.run.z + 1, kind: "W", hit: false }], 0');
      await p.until('game.phase === "result"', 5000);
      await sleep(UNLOCK);
      assert.equal(await p.evaluate(`document.getElementById('sebab').innerText`), 'They almost remembered who they were.');
      assert.deepEqual(await text(['#label h1', '#sebab', '#result-coins', '#result-best', '#result-place', '#result-info', '#same-seed'], '#label'), [], `buku ${width}`);
      await p.shot(`${SHOTS}/67-tertangkap-${width}.png`);
      const again = await p.evaluate('window.__old = game.run, (r => [r.x + r.width / 2, r.y + r.height * .62])(document.getElementById("again").getBoundingClientRect())');
      await p.tap(...again);
      await p.until('game.phase === "run" && game.run !== __old && game.run.tick > 30 && document.getElementById("result").hidden', 3000);
    }
    await size(p, 390, 844);
    log('cerita di layar judul, lembar keempat bab, dan buku tertutup terbaca pada 390x844 dan 320x568; "Lari lagi" memulai run');

    // The real clock again: paused half way through the sheet, resumed, counted down. The road shows all the time.
    await chapter('safe', 8);
    assert.ok(await p.evaluate(sheet));
    await p.evaluate(`delete game.loop.frame; window.dispatchEvent(new Event('blur')); window.__sheet = 0; (() => { const f = () => { if (${sheet}) window.__sheet++; requestAnimationFrame(f); }; requestAnimationFrame(() => requestAnimationFrame(f)); })()`);
    await sleep(300);
    await p.shot(`${SHOTS}/61-jeda-lembar.png`);
    const tick = await p.evaluate('game.run.tick');
    await p.tap(195, 500);
    await p.until('game.loop.countdown > 0', 1000);
    await p.until(`game.run.tick > ${tick} + 40`, 6000);
    assert.equal(await p.evaluate('window.__sheet'), 0, 'lembar tidak muncul selama jeda, hitung mundur, dan sesudahnya');
    log('lembar bab: terang dan tinta; jeda di tengahnya langsung memperlihatkan jalan sampai lari lagi');

    // Another tab in front during the sheet, then while the book closes.
    await chapter('safe', 8);
    await p.evaluate('delete game.loop.frame, 0');
    let away = await hide(p);
    assert.deepEqual(await p.evaluate('[game.loop.paused, game.phase]'), [true, 'run']);
    await away.show();
    await p.evaluate(FRAMES);
    assert.equal(await p.evaluate(sheet), null, 'lembar setelah pindah tab');
    await p.evaluate(`new Promise(ok => { game.run.dead = true; const f = () => game.phase === 'dying' ? ok() : requestAnimationFrame(f); if (game.loop.paused) window.dispatchEvent(new Event('focus')); f(); })`);
    await p.evaluate(`window.dispatchEvent(new Event('blur'))`);
    away = await hide(p);
    await sleep(500);
    await away.show();
    await p.until('game.phase === "result"', 3000);
    await sleep(1400);
    await p.tap(195, 180);
    await p.until('game.phase === "run" && !game.run.dead && game.run.tick > 5', 3000);
    assert.deepEqual(await p.evaluate(`[game.loop.paused, game.view.scene.children.find(o => o.isInstancedMesh).material.uniforms.uSisi.value]`), [false, 0]);
    log('pindah tab saat lembar bab dan saat buku menutup: lembar tidak kembali, "Tamat" muncul, "Lari lagi" bersih');

    // Calm: nothing folds or rises, the sheet stays away and its message is a line of text; death shows at once.
    await p.evaluate(`localStorage.setItem('deadlane.calm', '1')`);
    const tall = `(() => { let low = 1; const m = game.view.camera.matrix.clone(); game.view.scene.traverse(o => { if (o.name !== 'rintangan') return; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); const e = m.elements; if (e[14] < -9) low = Math.min(low, Math.hypot(e[8], e[9], e[10])); } }); return low; })()`;
    for (const ticks of [0, 4, 10, 20, 40]) {
      await chapter('safe', ticks);
      const [seen, flat, low] = [await p.evaluate(sheet), await p.evaluate(`game.view.scene.children.find(o => o.isInstancedMesh).material.uniforms.uDiam.value`), await p.evaluate(tall)];
      assert.deepEqual([seen, flat, low > 0.95], [null, 1, true], `${ticks}: ${low}`);
    }
    // The rule of the new chapter goes first in the queue.
    assert.equal(await p.evaluate(`document.getElementById('toast').innerText`), BAB[babFor(5, 2)].hint);
    await p.evaluate(`(() => { game.run.obstacles = []; game.run.door.z = 1e9; for (let i = 0; i < 100; i++) game.step(game.run); })()`);
    await p.evaluate(FRAMES);
    await p.evaluate(`(() => { for (let i = 0; i < 90; i++) game.step(game.run); })()`);
    await p.evaluate(FRAMES);
    assert.equal(await p.evaluate(`document.getElementById('toast').innerText`), `${BAB[babFor(5, 2)].nama}\n${BAB[babFor(5, 2)].kalimat}`);
    await p.evaluate(`window.__fade = []; delete game.loop.frame; game.run.dead = true; (() => { let from = 0; const f = now => { from ||= now; __fade.push([Math.round(now - from), +getComputedStyle(document.getElementById('result')).opacity * !document.getElementById('result').hidden, +getComputedStyle(document.querySelector('#again span')).opacity]); if (now - from < 1500) requestAnimationFrame(f); }; requestAnimationFrame(f); })()`);
    await sleep(1700);
    const fade = await p.evaluate('__fade'), first = fade.find(f => f[1] > 0)[0], full = fade.find(f => f[1] === 1)[0], button = fade.find(f => f[1] === 1 && f[2] === 1)[0];
    assert.ok(first <= 100 && full >= 300 && full <= 700 && button >= 1200 && button <= 1400, `tenang: ${[first, full, button]}`);
    log(`opsi tenang: tidak ada yang rebah; halaman "Tamat" mulai terlihat ${first} ms, penuh ${full} ms, tombol ${button} ms setelah mati`);
    await p.evaluate(`localStorage.removeItem('deadlane.calm')`);

    for (const [width, height] of [[320, 568], [390, 844], [360, 640]]) for (const doors of [0, 6, 13]) {
      await size(p, width, height);
      await p.goto(`${URL}&seed=3347`);
      await begin(p, true);
      await p.evaluate(`Object.assign(game.run, { bestChain: 123, floor: 5, room: 14, choices: Array.from({ length: ${doors} }, (_, i) => ({ type: ['safe', 'treasure', 'cursed'][i % 3], hordeBefore: i % 3 })) }), 0`);
      await finish(p, 98765);
      // The book at rest: nothing scrolls, the scarf shows at least 64 px below the pages, and the label's lines neither overlap nor leave it.
      const fit = await p.evaluate(`(() => { for (const a of document.getAnimations()) a.finish(); const e = document.getElementById('result'), box = id => document.getElementById(id).getBoundingClientRect(), label = box('label');
        const kids = [...document.getElementById('label').children].map(k => k.getBoundingClientRect()).filter(k => k.height), wide = [...document.querySelectorAll('#label p, #calm-label, #result-coins')].filter(k => k.scrollWidth > k.clientWidth + 1).length;
        return [e.scrollHeight <= e.clientHeight, box('buku').top >= 0, box('again').bottom <= innerHeight, Math.round(box('again').bottom - box('isi').bottom) >= 64, kids.every((k, i) => k.top >= (i ? kids[i - 1].bottom - 5 : label.top) && k.bottom <= label.bottom && k.left >= label.left && k.right <= label.right), box('calm-label').top >= label.bottom && box('calm-label').bottom <= box('sampul').bottom, box('same-seed').height >= 44, wide]; })()`);
      assert.deepEqual(fit, [true, true, true, true, true, true, true, 0], `${width}x${height}, ${doors} pintu`);
      if (doors === 13) { await sleep(900); await p.shot(`${SHOTS}/62-tamat-${width}.png`); }
    }
    log('"Tamat" muat tanpa menggulir pada 320x568, 360x640, 390x844 dengan 0, 6, dan 13 pintu');
  },

  async 'gambar WebGL hilang menjeda run'(p, log) {
    await p.goto(`${URL}&seed=3`);
    await begin(p);
    await p.evaluate('window.__x = game.view.renderer.getContext().getExtension("WEBGL_lose_context"); __x.loseContext(), 0');
    await p.until('game.loop.paused', 1000);
    const tick = await p.evaluate('game.run.tick');
    await p.tap(195, 520);
    await p.evaluate('window.dispatchEvent(new Event("focus"))');
    await sleep(300);
    assert.deepEqual(await p.evaluate('[game.loop.paused, game.run.tick]'), [true, tick]);
    await p.evaluate('__x.restoreContext(), 0');
    await p.until('game.loop.countdown > 0', 2000);
    await p.until(`game.run.tick > ${tick}`, 5000);
    p.problems.splice(0, Infinity, ...p.problems.filter(x => !/context.?lost/i.test(x))); // the browser reports the loss we caused
    log(`dijeda di langkah ${tick}, ketukan dan fokus tidak melanjutkan, pulih dengan hitung mundur`);
  },

  async 'layar hasil: tombol 1,3 dtk setelah mati dan seretan'(p, log) {
    await p.goto(`${URL}&seed=3`);
    await p.tap(195, 520);
    await p.until('game.run.tick > 5');
    await p.evaluate(`window.__left = 0; window.__clicks = []; (() => { let at = 0; addEventListener('click', () => { if (at && !__left) __clicks.push(performance.now() - at); }, true);
      const f = now => { if (!at && game.run.dead) at = now; if (at && !game.run.dead) __left = now - at; else requestAnimationFrame(f); }; f(0); })()`);
    await p.evaluate('game.run.dead = true');
    // Tapping and Enter without pause, as when the run ended mid-tap.
    while (!(await p.evaluate('__left'))) { await p.tap(195, 180); await p.key('Enter'); }
    const kept = Math.round(await p.evaluate('__left'));
    // Counted in clicks, not in time: a stalled debugger may send the next tap late.
    const clicks = await p.evaluate('__clicks');
    assert.ok(kept >= 1250, `hasil bertahan ${kept} ms`);
    assert.ok(clicks.filter(t => t > 1360).length <= 1, `ketukan pertama setelah kunci terbuka memulai run: ${clicks.map(Math.round)}`);
    const [opacity, phase] = await p.evaluate(`new Promise(ok => { game.run.dead = true; const f = () => { if (game.phase !== 'result') return requestAnimationFrame(f);
      const seen = +getComputedStyle(document.querySelector('#again span')).opacity; document.getElementById('same-seed').click(); ok([seen, game.phase]); }; f(); })`);
    assert.ok(opacity < 1, 'kunci terlihat');
    assert.equal(phase, 'result', '"Edisi sama" juga terkunci');
    await sleep(UNLOCK);
    assert.equal(await p.evaluate('+getComputedStyle(document.querySelector("#again span")).opacity'), 1);
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    const mouse = (type, x, y) => p.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const drag = async to => { await mouse('mousePressed', 120, 180); await mouse('mouseMoved', to, 180); await mouse('mouseReleased', to, 180); await sleep(150); };
    await drag(200);
    assert.equal(await p.evaluate('game.phase'), 'result', 'seretan bukan ketukan');
    await drag(125);
    assert.equal(await p.evaluate('game.phase'), 'run');
    log(`ketukan dan Enter beruntun: run baru ${kept} ms setelah mati; seretan 80 px diabaikan, klik biasa memulai`);
  },

  async 'penyimpanan: rekor, opsi tenang, seed kosong'(p, log) {
    const play = async (coins, fresh = true) => {
      if (fresh) { await p.goto(`${URL}&seed=3`); await p.tap(195, 520); } else { await sleep(UNLOCK); await p.tap(195, 180); }
      await p.until('game.phase === "run"');
      await finish(p, coins);
      return p.evaluate('document.getElementById("result-best").innerText');
    };
    await p.goto(`${URL}&seed=3`);
    for (const [stored, text] of [['Infinity', 'Rekor baru!'], ['1e400', 'Rekor baru!'], ['12.7', 'Rekor baru!'], ['99999999999999999999999', 'Rekor baru!'], ['-50', 'Rekor baru!'], ['abc', 'Rekor baru!'], ['7', 'Rekor: 7']]) {
      await p.evaluate(`localStorage.setItem('deadlane.best', '${stored}')`);
      assert.equal(await play(5), text, stored);
      assert.equal(await p.evaluate('localStorage.getItem("deadlane.best")'), text === 'Rekor baru!' ? '5' : stored);
    }
    for (const q of ['&seed=', '&seed=%20']) { await p.goto(URL + q); assert.notEqual(await p.evaluate('game.run.seed'), 0, q); }
    log('7 nilai rekor rusak atau benar terbaca tepat; seed kosong menjadi acak');

    const stored = () => p.evaluate('[localStorage.getItem("deadlane.best"), localStorage.getItem("deadlane.cut")]');
    /** Starts a frozen run with this many coins against this record. */
    const runWith = async (best, coins) => {
      await p.goto(`${URL}&seed=3`);
      await p.evaluate(`localStorage.setItem('deadlane.best', '${best}')`);
      await p.goto(`${URL}&seed=3`); // the game reads the record when it opens
      await begin(p, true);
      await p.evaluate(`game.run.coins = ${coins}, 0`);
    };
    await runWith(5, 12);
    await p.goto(`${URL}&seed=3`);
    assert.deepEqual(await stored(), ['12', null], 'muat ulang dengan koin di atas rekor');
    await runWith(12, 3);
    await p.goto(`${URL}&seed=3`);
    assert.deepEqual(await stored(), ['12', null], 'muat ulang dengan koin di bawah rekor');
    for (const bad of ['Infinity', '12.7', '99999999999999999999999', '-50', 'abc']) {
      await p.evaluate(`localStorage.setItem('deadlane.cut', '${bad}')`);
      await p.goto(`${URL}&seed=3`);
      assert.deepEqual(await stored(), ['12', null], `koin sementara rusak: ${bad}`);
    }
    await runWith(12, 40);
    assert.equal(await p.evaluate(`new Promise(ok => { game.run.dead = true; const watch = () => { if (game.phase !== 'dying') return requestAnimationFrame(watch);
      window.dispatchEvent(new Event('pagehide')); ok(localStorage.getItem('deadlane.cut')); }; watch(); })`), '40', 'ditutup saat fase dying');
    log('muat ulang di tengah run: koin 12 mengalahkan rekor 5, koin 3 tidak mengubah rekor 12, 5 nilai rusak diabaikan, kunci sementara hilang; fase dying ikut tersimpan');

    for (const [end, text, best] of [[20, 'Rekor baru!', '20'], [10, 'Rekor: 12', '12']]) {
      await runWith(12, 30);
      const { show } = await hide(p);
      assert.deepEqual(await stored(), ['12', '30'], 'tersimpan saat tersembunyi');
      await show();
      await finish(p, end);
      assert.equal(await p.evaluate('document.getElementById("result-best").innerText'), text, 'teks setelah kembali');
      assert.deepEqual(await stored(), [best, null], 'hanya hasil akhir yang berlaku');
    }
    log('rekor 12, tersembunyi dengan 30 koin, kembali: mati dengan 20 = "Rekor baru!" 20; mati dengan 10 = rekor tetap 12');
    await p.goto(`${URL}&seed=3`);

    assert.equal(await p.evaluate('localStorage.getItem("deadlane.calm")'), null, 'tidak ditulis sebelum diubah');
    const box = await p.evaluate('(() => { const r = document.getElementById("calm").getBoundingClientRect(); return [r.x + 11, r.y + 11]; })()');
    await p.tap(...box);
    await p.until('localStorage.getItem("deadlane.calm") === "1"', 1000);
    await p.goto(`${URL}&seed=3`);
    assert.equal(await p.evaluate('document.getElementById("calm").checked'), true, 'pilihan diingat');
    await begin(p, true);
    await p.evaluate(`Object.assign(game.run, { immune: 0, obstacles: [{ lane: game.run.x, z: game.run.z + 0.2, kind: 'W', hit: false }] }); game.step(game.run);
      game.run.door = { z: game.run.z, order: ['treasure', 'treasure', 'treasure'], relic: null }; game.step(game.run)`);
    await p.evaluate(FRAMES);
    assert.deepEqual(await p.evaluate('[game.run.hordeLevel, document.querySelectorAll(".pulse").length, game.view.camera.position.x]'), [2, 0, 0]);
    await p.tap(...box);
    await p.evaluate('document.getElementById("calm").click()');
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await p.goto(`${URL}&seed=3`);
    assert.equal(await p.evaluate('document.getElementById("calm").checked'), false, 'pilihan pemain mengalahkan sistem');
    await p.evaluate('localStorage.removeItem("deadlane.calm")');
    await p.goto(`${URL}&seed=3`);
    assert.equal(await p.evaluate('document.getElementById("calm").checked'), true, 'tanpa pilihan, ikut sistem');
    log('opsi tenang: tanpa kilat dan guncangan karena tersandung dan Harta, pilihan diingat');

    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } })` });
    const texts = [await play(8), await play(2, false), await play(9, false)];
    assert.deepEqual(texts, ['Rekor baru!', 'Rekor: 8', 'Rekor baru!']);
    await p.evaluate('document.getElementById("calm").click()');
    await p.goto(`${URL}&seed=3`);
    await begin(p, true);
    await (await hide(p)).show();
    await p.evaluate('window.dispatchEvent(new Event("pagehide"))');
    await p.goto(`${URL}&seed=3`);
    assert.deepEqual(p.problems, [], 'tersembunyi dan muat ulang saat penyimpanan diblokir');
    log(`localStorage diblokir, tersembunyi dan muat ulang di tengah run tanpa galat, koin 8, 2, 9: ${texts.join(' | ')}`);
  },
};

const only = process.argv.slice(2);
setTimeout(() => { console.log('GAGAL: melewati batas 540 dtk'); process.exit(1); }, 540000).unref();
const queue = Object.entries(scenarios).filter(([n]) => !only.length || only.some(o => n.startsWith(o))), results = [];
const playOne = async ([name, play]) => {
  const lines = [];
  const p = await openPhone();
  let ok = true;
  try {
    await play(p, line => lines.push(`  - ${line}`));
    assert.deepEqual(p.problems, [], 'console bersih');
    lines.push('  - console: 0 galat, 0 peringatan');
  } catch (e) {
    ok = false;
    lines.push(`  ! ${e.message}`, ...p.problems.map(x => `  ! console: ${x}`));
    await p.shot(`${SHOTS}/gagal-${name.slice(0, 5)}.png`).catch(() => {});
  } finally { await p.close(); }
  console.log(`${ok ? 'LULUS' : 'GAGAL'} ${name}\n${lines.join('\n')}`);
  results.push(ok);
};
// Two Chromes at a time; more of them stall each other.
await Promise.all(Array.from({ length: 2 }, async () => { while (queue.length) await playOne(queue.shift()); }));
await server.close();
process.exit(results.every(Boolean) ? 0 : 1);
