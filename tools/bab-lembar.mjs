// Satu gambar per aturan bab (R15-R18): enam saat berurutan dari satu kejadian, dimainkan bot dari tes. Hasil: playtest/bab/<bab>-<lebar>.png
// Jalankan sesudah `vite build --outDir dist-dev`: node --experimental-strip-types --no-warnings tools/bab-lembar.mjs [bab ...]
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { preview } from 'vite';
import { openPhone, sleep } from './browser.mjs';
import { createRun } from '../src/sim.ts';
import { botRoom } from '../test/bot.ts';

/** Detik terhadap awal kejadian (`from`); pocong: terhadap saat pemain tiba di barisnya. */
const SAAT = {
  pasar: [[-1.3, 'terang'], [-0.75, 'redup'], [-0.05, 'sesaat sebelum padam'], [0.2, 'padam'], [0.9, 'padam, baris kedua'], [1.45, 'menyala lagi']],
  sekolah: [[-1.6, 'barisan terlihat'], [-0.7, 'mendekat'], [0.06, 'hantaman 1'], [0.88, 'hantaman 3'], [1.68, 'hantaman 5'], [2.15, 'minggir dari dinding']],
  kampung: [[-1.7, 'di jalur sebelah atau jalurnya'], [-1.3, 'loncat'], [-1.0, 'dari baris sebelumnya'], [-0.5, 'loncatan terakhir'], [-0.3, 'mendarat, 0,4 dtk'], [0.08, 'dihantam']],
  kosong: [[-2.0, 'bayangan mengikuti'], [-1.35, 'sesaat sebelum terkunci'], [-1.0, 'terkunci, pena turun'], [-0.65, 'tinta ditarik'], [-0.2, 'selesai'], [0.9, 'lari di sampingnya']],
};
const pilih = process.argv.slice(2), daftar = Object.keys(SAAT).filter(b => !pilih.length || pilih.includes(b));
mkdirSync('playtest/bab', { recursive: true });
const server = await preview({ build: { outDir: 'dist-dev' }, preview: { port: Number(process.env.PORT ?? 5199) }, logLevel: 'error' });

/** Ruangan pertama yang menunjukkan aturannya dengan jelas, beserta masukan bot dan langkah tiap gambar. */
function main(bab) {
  for (let seed = 1; ; seed++) {
    const s = createRun(seed, false, bab), log = [], jejak = [];
    let e = s.strikes[0]?.from;
    if (bab === 'kampung') e = s.obstacles.find(o => o.alt !== undefined && o.z > s.firstRowZ + 3 * s.spacing && o.z < s.firstRowZ + 9 * s.spacing)?.z;
    if (e === undefined || (bab === 'kosong' && !s.obstacles.some(o => o.kind === 'L' && o.z > e))) continue;
    if (bab === 'sekolah' && s.rows[4] === '.B.') continue; // barisan di tepi: keluar ke satu arah saja
    const kunci = e, laju = s.speed;
    botRoom(s, 1, { watch: (r, aksi) => { log.push(...aksi.map(a => [r.tick - 1, a])); if (r.room === 3) jejak.push([r.tick, r.z, r.x]); } });
    // Pena: pemain berpindah jalur selama dibidik, supaya garisnya terlihat mengikuti.
    const x = d => jejak.find(([, z]) => z >= kunci + d * laju)[2];
    if (bab === 'kosong' && x(-2) === x(-1.35)) continue;
    return { seed, log, langkah: SAAT[bab].map(([d, teks]) => [jejak.find(([, z]) => z >= kunci + d * laju)[0], teks, d]) };
  }
}
const p = await openPhone();
for (const bab of daftar) for (const [lebar, tinggi] of [[390, 844], [320, 568]]) {
  const { seed, log, langkah } = main(bab);
  await p.send('Emulation.setDeviceMetricsOverride', { width: lebar, height: tinggi, deviceScaleFactor: 2, mobile: true });
  await p.goto(`${server.resolvedUrls.local[0]}?debug&bab=${bab}&seed=${seed}`);
  await p.evaluate('game.loop.frame = () => {}, 0');
  await p.tap(lebar / 2, tinggi * 0.6);
  await p.until('game.phase === "run" && document.getElementById("title").hidden');
  const files = [];
  for (const [i, [tick, teks]] of langkah.entries()) {
    await p.evaluate(`(async () => { const log = ${JSON.stringify(log)}, r = game.run; while (r.tick < ${tick}) game.step(r, log.filter(l => l[0] === r.tick).map(l => l[1])); await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))); })()`);
    await sleep(i ? 120 : 400);
    const f = `playtest/bab/.${bab}-${lebar}-${i}.png`;
    await p.shot(f); files.push([f, teks, langkah[i][2]]);
  }
  const html = `<body style="margin:0;background:#fff;display:flex;gap:8px;width:max-content;font:600 15px system-ui">${files.map(([f, teks, d]) => `<div style="width:${lebar * 0.8}px"><p style="margin:6px;height:38px">${d > 0 ? '+' : ''}${String(d).replace('.', ',')} dtk<br>${teks}</p><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString('base64')}"></div>`).join('')}</body>`;
  await p.send('Emulation.setDeviceMetricsOverride', { width: Math.round((lebar * 0.8 + 8) * files.length), height: Math.round(tinggi * 0.8 + 52), deviceScaleFactor: 1, mobile: false });
  await p.send('Page.navigate', { url: 'about:blank' });
  await sleep(200);
  await p.evaluate(`document.write(${JSON.stringify(html)}), document.close(), Promise.all([...document.images].map(i => i.decode())).then(() => 0)`);
  await p.shot(`playtest/bab/${bab}-${lebar}.png`);
  for (const [f] of files) rmSync(f);
  console.log(`playtest/bab/${bab}-${lebar}.png, seed ${seed}`, p.problems);
}
await p.close();
await server.close();
process.exit(0);
