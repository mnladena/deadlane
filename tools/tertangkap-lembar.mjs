// Gambar berurutan momen tertangkap dari build di dist-dev, dengan jam yang dilangkahkan sendiri supaya tiap gambar tepat waktunya.
// node tools/tertangkap-lembar.mjs [keadaan ...]      menulis playtest/tertangkap/<keadaan>-<lebar>-<detik>.png dan satu lembar gabungan
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { preview } from 'vite';
import { openPhone, sleep } from './browser.mjs';

const SHOTS = process.env.KE ?? 'playtest/tertangkap';
mkdirSync(SHOTS, { recursive: true });
const DETIK = process.env.DETIK?.split(',').map(Number) ?? [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1.1, 1.3];
/** Keadaan pemain saat menabrak dinding dengan horde menempel. `tekan` dimainkan sesaat sebelumnya; `lama` langkah kemudian ia menabrak. */
const KEADAAN = {
  tengah: {}, kiri: { jalur: 0 }, kanan: { jalur: 2 }, lompat: { tekan: 'up', lama: 12 }, slide: { tekan: 'down', lama: 8 }, gelap: { gelap: true },
  'gelap-kiri-slide': { jalur: 0, gelap: true, tekan: 'down', lama: 8 }, 'kanan-lompat': { jalur: 2, tekan: 'up', lama: 12 },
  pasar: { bab: 'pasar' }, sekolah: { bab: 'sekolah' }, kampung: { bab: 'kampung' }, kosong: { bab: 'kosong' },
};
const minta = process.argv.slice(2), nama = minta.length ? minta.filter(n => KEADAAN[n]) : Object.keys(KEADAAN);
const server = await preview({ build: { outDir: process.env.DARI ?? 'dist-dev' }, preview: { port: Number(process.env.PORT ?? 0) }, logLevel: 'error' });
const URL = `${server.resolvedUrls.local[0]}?debug`;
const p = await openPhone();
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { let t = 0; const q = []; window.requestAnimationFrame = f => q.push(f); performance.now = () => t;
  window.__tick = (ms, n = 1) => { for (let i = 0; i < n; i++) { t += ms; for (const f of q.splice(0)) f(t); } return t; }; window.setTimeout = new Proxy(setTimeout, { apply: (f, a, [g, ms, ...r]) => ms === 440 ? 0 : f(g, ms, ...r) }); })()` });
/** Animasi CSS mengikuti jam yang sama. */
const CSS = ms => `(() => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = ${ms}; } })()`;
const gabung = async (berkas, kolom, keluar, lebar) => { // disusun di Chrome supaya tidak perlu pustaka gambar
  const isi = berkas.map(b => `<img src="data:image/png;base64,${readFileSync(b).toString('base64')}" style="width:${lebar}px;display:block">`).join('');
  await p.send('Page.navigate', { url: 'about:blank' });
  await p.evaluate(`document.body.style.cssText = 'margin:0;display:grid;align-content:start;gap:4px;background:#fff;grid-template-columns:repeat(${kolom},${lebar}px)'; document.body.innerHTML = ${JSON.stringify(isi)}; Promise.all([...document.images].map(i => i.decode())).then(() => 0)`);
  const h = await p.evaluate('Math.ceil(document.images[document.images.length - 1].getBoundingClientRect().bottom)');
  await p.send('Emulation.setDeviceMetricsOverride', { width: kolom * (lebar + 4) - 4, height: h, deviceScaleFactor: 1, mobile: false });
  await p.shot(keluar);
};
for (const [w, h] of [[390, 844], [320, 568]]) {
  if (process.env.LEBAR && +process.env.LEBAR !== w) continue;
  for (const n of nama) {
    const k = KEADAAN[n], berkas = [];
    await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: +(process.env.DPR ?? 1.5), mobile: true });
    await p.goto(`${URL}&seed=${k.bab ? 5 : 7}${k.bab ? `&bab=${k.bab}` : ''}`);
    await p.evaluate('localStorage.clear(); document.fonts.ready.then(() => 0)');
    await p.evaluate('__tick(1000 / 60, 5); document.getElementById("go").click(); __tick(1000 / 60, 60); 0');
    // Horde menempel di tengah ruangan, seperti sesudah dua kali tersandung.
    await p.evaluate(`(() => { const r = game.run; Object.assign(r, { immune: 99999, hordeLevel: 2, coins: 790, bestChain: 7, lane: ${k.jalur ?? 1} }); ${k.gelap ? "r.roomType = 'cursed';" : ''} __tick(1000 / 60, 170); r.immune = 0;
      ${k.tekan ? `r.obstacles = r.obstacles.filter(o => o.z - r.z > 10 || o.z < r.z - 1); game.step(r, ['${k.tekan}']); __tick(1000 / 60, ${k.lama});` : ''}
      ${k.bab === 'kosong' ? "const e = r.strikes[0]; while (r.z < e.from - .3) { r.immune = 9; __tick(1000 / 60); } r.immune = 0; for (let i = 0; i < 60 && !r.dead; i++) __tick(1000 / 60);" : `r.obstacles.push({ lane: ${k.jalur ?? 1}, z: r.z + .3, kind: '${n === 'sekolah' || n === 'kampung' ? 'Z' : 'W'}', hit: false }); for (let i = 0; i < 30 && !r.dead; i++) __tick(1000 / 60);`}
      if (!r.dead) throw new Error('belum mati'); })()`);
    let lalu = 0;
    for (const t of DETIK) {
      while (lalu < t - 1e-6) { const d = Math.min(1 / 60, t - lalu); await p.evaluate(`__tick(${d * 1000}), 0`); lalu += d; if (Math.abs(lalu - t) < 1e-6) lalu = t; }
      if (t >= .8) { await p.evaluate('__tick(.001), 0'); await p.evaluate(CSS((t - .8) * 1000)); }
      await sleep(40);
      const f = `${SHOTS}/${n}-${w}-${t.toFixed(process.env.DETIK ? 2 : 1).replace('.', ',')}.png`;
      await p.shot(f); berkas.push(f);
    }
    if (process.env.ULANG) { // Lari lagi: 0 sampai 0,48 dtk sejak ditekan
      const urut = [];
      await p.evaluate(`__tick(600); document.getElementById('again').click(); 0`);
      for (const t of [0, .05, .1, .15, .2, .25, .3, .35, .4, .44]) {
        await p.evaluate(`__tick(${t ? 50 : .001}), 0`); await p.evaluate(CSS(t * 1000)); await sleep(40);
        const f = `${SHOTS}/ulang-${n}-${w}-${t.toFixed(2).replace('.', ',')}.png`; await p.shot(f); urut.push(f);
      }
      await gabung(urut, 5, `${SHOTS}/lembar-ulang-${n}-${w}.png`, 260);
    }
    await gabung(berkas, 6, `${SHOTS}/lembar-${n}-${w}.png`, w === 390 ? 260 : 300);
    console.log(n, w, 'selesai');
  }
}
if (minta.includes('halaman') || process.env.HALAMAN) for (const [w, h] of [[390, 844], [320, 568]]) for (const gelap of [false, true]) {
  const berkas = [];
  await p.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: +(process.env.DPR ?? 1.5), mobile: true });
  await p.goto(`${URL}&seed=7`);
  await p.evaluate('__tick(1000 / 60, 5); document.getElementById("go").click(); 0');
  for (const [i, jarak] of ['jauh', 'dekat', 'menempel'].entries()) {
    await p.evaluate(`(() => { const r = game.run; Object.assign(r, { immune: 99999, hordeLevel: ${i} }); ${gelap ? "r.roomType = 'cursed';" : ''} __tick(1000 / 60, 170); r.immune = 0; game.loop.frame = () => {}; __tick(1); delete game.loop.frame; })()`);
    await sleep(80);
    const f = `${SHOTS}/halaman-${jarak}${gelap ? '-gelap' : ''}-${w}.png`; await p.shot(f); berkas.push(f);
  }
  await gabung(berkas, 3, `${SHOTS}/lembar-halaman${gelap ? '-gelap' : ''}-${w}.png`, 420);
}
p.problems.splice(0, Infinity, ...p.problems.filter(x => !/AudioContext/.test(x))); // mulai tanpa sentuhan sungguhan
if (p.problems.length) { console.log('GALAT', p.problems.slice(0, 5)); process.exitCode = 1; }
await p.close(); await server.close(); process.exit();
