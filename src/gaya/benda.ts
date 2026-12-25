// Benda yang sama di semua tempat: rintangan, koin, pintu, zombie, dan pemain.
import * as THREE from 'three';
import type { RoomType } from '../dungeon.ts';
import type { Kawanan } from './bahan.ts';
import { acak, balok, belah, bintang, campur, cermin, kotak, Kriya, lebarkan, letak, lingkar, muka, TAU, type P, type V3 } from './kertas.ts';

const MERAH = 0xd63c37, KREM = 0xf7d6b4, KULIT = 0xaaab66, LIPATAN = 0x8f9152, RAMBUT = 0x83813f, TEAL = 0x5f9a9c, MALAM = 0x251f3b, TAS = 0xa9703a, SYAL = 0xe04a45, TUDUNG = 0x5aa3d6, TUDUNG_MUDA = 0x8fc4e6, JUBAH = 0x3f86bb, KOIN = 0xffc93a, HITAM = 0x1d1226;
const PINTU: Record<RoomType, number> = { safe: 0x63d598, treasure: KOIN, cursed: 0xc79bff };

/** Lentera kertas; `y` pusat kacanya. */
export function lentera(o: Kriya, x: number, y: number, z: number, s = 1, kaca = 0xffb648, e = 0) {
  o.di(letak(x, y, z, 0, .5, 0, s), () => {
    o.padat(new THREE.ConeGeometry(.3, .22, 4), 0x4a2a35, { p: [0, .36, 0], r: [0, Math.PI / 4, 0] }).padat(kotak(.34, .05, .34), 0x5a3340, { p: [0, .25, 0] }).padat(kotak(.32, .06, .32), 0x4a2a35, { p: [0, -.25, 0] });
    o.polos(() => o.padat(kotak(.24, .44, .24), kaca, { e })); o.polos(() => { for (const r of [0, 1, 2, 3]) o.di(letak(0, 0, 0, 0, r * Math.PI / 2), () => o.tempel([[-.06, -.16], [.06, -.18], [.07, .06], [0, .17], [-.07, .04]], .126, campur(kaca, 0xffffff, .55), e)); });
    for (const a of [-1, 1]) for (const b of [-1, 1]) o.padat(kotak(.045, .48, .045), 0x4a2a35, { p: [a * .13, 0, b * .13] });
    // Cincin gantungan.
    o.padat(kotak(.05, .2, .05), 0x4a2a35, { p: [0, .54, 0] }).padat(kotak(.2, .045, .05), 0x4a2a35, { p: [0, .64, 0] });
  });
}
const E = .55;
/** Belang krem miring di atas bidang merah, dipotong tepat di batasnya. */
function belang(o: Kriya, x0: number, x1: number, y0: number, y1: number, z: number, n: number, bagian: number, miring: number, geser = 0) {
  const w = (x1 - x0) / n, m = (y1 - y0) * miring;
  for (let i = -3; i < n + 3; i++) {
    const a = x0 + (i + geser) * w, p = belah(belah([[a, y0, z], [a + w * bagian, y0, z], [a + w * bagian + m, y1, z], [a + m, y1, z]], v => v[0] - x0), v => x1 - v[0]);
    for (let k = 1; k + 1 < p.length; k++) o.tri(p[0], p[k], p[k + 1], KREM, E, 1.03);
  }
}
const bayangan = (o: Kriya, w: number, z0: number, z1: number) => o.polos(() => o.quad([-w, .016, z1], [w, .016, z1], [w + .02, .016, z0], [-w - .02, .016, z0], 0x4c2848, .1));
function bahayaL() {
  // Palang lipat: tenda rendah, lembar belang menutup bagian atasnya, dua sayap di samping.
  const o = new Kriya(); bayangan(o, .68, 0, .62); o.kaki = [-.2, .3];
  const x = .6, V = (s: number, y: number, z: number): V3 => [s * x, y, z];
  o.quad(V(-1, 0, .28), V(1, 0, .28), V(1, .56, .17), V(-1, .56, .17), MERAH, E, .95).quad(V(-1, .56, .17), V(1, .56, .17), V(1, .56, -.17), V(-1, .56, -.17), MERAH, E, 1.12).quad(V(1, 0, -.28), V(-1, 0, -.28), V(-1, .56, -.17), V(1, .56, -.17), MERAH, E, .9);
  for (const s of [-1, 1]) {
    const a: V3 = [s * .6, .55, .17], b: V3 = [s * .6, .55, -.17], c: V3 = [s * .675, 0, .29], d: V3 = [s * .675, 0, -.29]; if (s > 0) o.quad(c, d, b, a, 0xa82a30, E, 1.1); else o.quad(d, c, a, b, 0xa82a30, E, 1.1);
  }
  o.kaki = null;
  o.di(letak(0, .15, .275, -.195), () => { o.tebal([[-.655, 0], [.655, 0], [.655, .455], [-.655, .455]], .04, MERAH, { z: .02, e: E, rusuk: .016 }); belang(o, -.635, .635, .018, .437, .026, 4, .5, .55, .2); });
  o.padat(balok(1.31, .05, .42, .015), 0xe8584c, { p: [0, .585, .0], e: E });
  return o.build();
}
function bahayaH() {
  const o = new Kriya();
  o.padat(balok(1.32, .74, .5, .035), MERAH, { p: [0, 1.92, 0], e: E }); belang(o, -.625, .625, 1.585, 2.255, .256, 4, .43, .6, .1);
  // Sobekan bergerigi: selang-seling krem dan merah, dua lapis.
  for (const [z, b, g] of [[.2, 0, .02], [-.05, 1, .07], [-.24, 0, .0]] as const) for (let i = 0; i < 6; i++) { const w = 1.3 / 6, a = -.65 + i * w; o.tebal([[a, 1.6], [a + w * .3, 1.34 + g], [a + w * .55, 1.2 + g + (i % 3) * .04], [a + w, 1.6]], .03, (i + b) % 2 ? KREM : 0xc23233, { z, e: E, rusuk: .01 }); }
  for (const s of [-1, 1]) o.padat(kotak(.12, 2.3, .3), 0x3a2233, { p: [s * .72, 1.15, 0], k: 1.3, e: .15 }).padat(new THREE.ConeGeometry(.15, .2, 4), 0x5a3440, { p: [s * .72, 2.4, 0], r: [0, Math.PI / 4, 0], k: 1.2 });
  return o.build();
}
function bahayaW() {
  const o = new Kriya(); bayangan(o, .69, 0, .9); o.kaki = [-1.2, .8];
  for (let i = 0; i < 4; i++) {
    const h = .65, y = h * (i + .5), g = [0, .012, -.012, .006][i];
    o.di(letak(g, y, 0, 0, [.012, -.02, .02, -.012][i], [0, .008, -.01, .006][i]), () => { o.padat(balok(1.33, h - .012, .54, .035), MERAH, { e: E }); belang(o, -.63, .63, -h / 2 + .045, h / 2 - .045, .276, 4, .44, i % 2 ? -.6 : .6, i % 2 ? .75 : .1); });
  }
  o.kaki = null;
  // Tanda tengkorak krem pada lembar gelap.
  o.tebal(lebarkan(cermin([[0, .8], [.24, .82], [.3, 1.05], [.46, 1.2], [.48, 1.52], [.34, 1.78], [0, 1.86]]), .07), .04, 0x3b1526, { z: .32, e: E, rusuk: .015 });
  o.tebal(cermin([[0, .86], [.2, .87], [.23, 1.08], [.4, 1.2], [.42, 1.5], [.3, 1.72], [0, 1.79]]), .03, KREM, { z: .345, e: E + .1, rusuk: .02 });
  for (const s of [-1, 1]) o.tempel(lingkar(s * .185, 1.4, .115, 8), .35, 0x3b1526, E); o.tempel([[-.05, 1.14], [.05, 1.14], [0, 1.27]], .35, 0x3b1526, E);
  for (const x of [-.1, 0, .1]) o.tempel([[x - .016, .88], [x + .016, .88], [x + .016, 1.04], [x - .016, 1.04]], .35, 0x3b1526, E);
  return o.build();
}

const sobek = (w: number, y: number, h: number, n: number, b: number): P[] => Array.from({ length: n * 2 + 1 }, (_, i) => [-w + 2 * w * i / (n * 2), y + (i % 2 ? h * (.75 + .5 * acak(b + i)) : -h * .25 * acak(b + i * 3))]);
function zombie(jenis: 0 | 1) {
  const o = new Kriya(), e = .22, baju = jenis ? MALAM : TEAL, muda = jenis ? 0x4a3f6c : 0x86bdbb, celana = jenis ? 0x5a4a5c : 0x3a3148;
  o.hangat = .2; o.kaki = [-.25, .7];
  for (const s of [-1, 1]) o.padat(kotak(.17, .3, .18), celana, { p: [s * .14, .27, s * .05], e }).padat(balok(.21, .15, .32, .03), LIPATAN, { p: [s * .15, .075, s * .05 + .05], e });
  // Badan mengerucut, lalu jubah sobek di bahu dari empat lembar tebal.
  o.padat(balok(.5, .58, .36, .05, .86), jenis ? campur(baju, 0x6a5a8c, .25) : campur(baju, 0x2d4a52, .3), { p: [0, .68, 0], e });
  for (let i = 0; i < 4; i++) o.di(letak(0, 0, 0, 0, i * Math.PI / 2), () => o.di(letak(0, 1.03, i % 2 ? .3 : .24, i % 2 ? -.5 : -.42), () => { const w = i % 2 ? .26 : .42; o.tebal([...sobek(w, -.52, .15, i % 2 ? 2 : 3, i * 5 + jenis), [w * .98, -.14], [w * .74, .02], [-w * .74, .02], [-w * .98, -.14]], .03, baju, { e, rusuk: .02, terangRusuk: jenis ? 1.9 : 1.25 }); }));
  // Tambalan krem kecil di punggung dan dada.
  for (const r of [0, Math.PI]) o.di(letak(0, 1.03, 0, 0, r), () => o.di(letak(0, 0, .24, -.42), () => o.tempel([[.07, -.34], [.2, -.31], [.18, -.19], [.06, -.21]], .006, KREM, e, .92).tempel([[-.2, -.2], [-.1, -.22], [-.09, -.14], [-.2, -.13]], .006, muda, e)));
  o.kaki = [.75, 1.3];
  // Kepala kotak besar dengan rusuk terpotong.
  o.padat(balok(.66, .58, .56, .13, .9), KULIT, { p: [0, 1.3, 0], e, rusuk: 1.12 });
  for (const s of [-1, 1]) o.padat(kotak(.07, .15, .13), LIPATAN, { p: [s * .335, 1.27, -.02], e });
  o.tempel([[-.17, 1.06], [.18, 1.07], [.17, 1.19], [-.18, 1.2]], .276, 0x3a2030, e);
  for (const [x, y] of [[-.1, 1.15], [.09, 1.14]]) o.padat(kotak(.07, .075, .03), 0xf6e9cf, { p: [x, y, .285], e: .5 }); o.padat(kotak(.06, .06, .03), 0xf6e9cf, { p: [.01, 1.085, .285], e: .5 });
  o.padat(balok(.09, .07, .06, .015), LIPATAN, { p: [0, 1.255, .285], e });
  if (!jenis) {
    // Rambut: gumpalan berlipat menutup ubun-ubun, juntaian bergerigi di tiap sisi, lalu jambul yang tertekuk.
    o.gelang([[1.4, .41, .36, 0, -.01], [1.56, .42, .37, 0, -.01], [1.69, .27, .24, .02, -.01], [1.74, .01, .01, .06, 0]], 6, .26, (i, j) => [RAMBUT, [.92, 1.12, 1, 1.18, .95, 1.08][i] * (j ? 1.06 : .98)], e);
    const juntai = (r: number, z: number, p: P[], k: number) => o.di(letak(0, 1.5, 0, 0, r), () => o.di(letak(0, 0, z, -.24), () => o.tebal(p, .04, RAMBUT, { e, k, rusuk: .022, terangRusuk: 1.3 })));
    juntai(Math.PI, .29, [[-.36, .1], [-.39, -.2], [-.27, -.14], [-.19, -.36], [-.06, -.2], [.03, -.4], [.14, -.2], [.25, -.33], [.29, -.14], [.39, -.24], [.36, .1]], 1.06);
    for (const q of [-1, 1]) juntai(q * Math.PI / 2, .33, [[-.3, .1], [-.3, -.22], [-.15, -.12], [-.05, -.27], [.08, -.1], [.2, -.2], [.3, .1]], q > 0 ? .98 : 1.14);
    juntai(0, .28, [[-.34, .1], [-.31, -.1], [-.15, -.03], [-.03, -.13], [.1, -.02], [.24, -.09], [.34, .1]], 1.1);
    for (const [x, z, r, h] of [[-.06, -.06, .55, .3], [.1, .02, -.75, .34]]) o.di(letak(x, 1.66, z, .3, Math.PI, -r), () => o.tebal([[-.15, -.04], [.12, -.04], [.13, h * .55], [.2, h], [-.06, h * .7]], .05, RAMBUT, { e, k: 1.22, balik: true }));
  } else {
    // Kepala plontos: plester X miring di belakang, potongan rambut lepas di satu sisi.
    o.di(letak(.03, 1.32, -.282, 0, Math.PI, .2), () => { for (const r of [.8, -.72]) o.di(letak(0, 0, r > 0 ? .012 : .022, 0, 0, r), () => o.tebal([[-.21, -.055], [.21, -.055], [.21, .055], [-.21, .055]], .02, KREM, { e: .3, rusuk: .012, terangRusuk: 1.08 })); });
    for (const [x, z, r, h] of [[-.09, .04, .55, .2], [0, -.02, .05, .26], [.09, .05, -.5, .2]]) o.di(letak(x, 1.56, z, .2, Math.PI, -r), () => o.tebal([[-.06, 0], [.06, 0], [.05, h * .5], [.03, h], [-.04, h * .55]], .04, RAMBUT, { e, k: 1.1, balik: true }));
  }
  return o.build();
}
/** Lengan kiri (-1) atau kanan (1) dari bahu: turun ke siku, lalu naik ke tangan berjari empat yang terbuka. */
function lengan(s: 1 | -1) {
  const o = new Kriya(), e = .25; o.hangat = .2;
  const siku: V3 = [s * .2, -.2, .2], pergelangan: V3 = [s * .25, .16, .42], t = (x: number, y: number, z: number): V3 => [pergelangan[0] + x, pergelangan[1] + y, pergelangan[2] + z];
  o.tulang([0, .02, 0], siku, .19, .19, KULIT, e, .95).tulang(siku, pergelangan, .17, .17, KULIT, e, 1.02);
  o.tulang(t(0, 0, 0), t(0, .19, .05), .27, .13, KULIT, e, 1.06);
  for (let i = 0; i < 4; i++) { const u = (i - 1.5) * .075, r = 1 - Math.abs(i - 1.5) * .12; o.tulang(t(u, .19, .05), t(u * 1.45, .19 + .1 * r, .075), .062, .09, KULIT, e, 1.1, 0).tulang(t(u * 1.45, .185 + .1 * r, .07), t(u * 1.7, .17 + .19 * r, .15), .058, .08, i % 2 ? KULIT : campur(KULIT, 0xffffff, .12), e, 1.14, 0); }
  o.tulang(t(-s * .1, .05, .03), t(-s * .21, .15, .08), .07, .09, LIPATAN, e, 1.15, 0);
  return o.build();
}
function mata() {
  const o = new Kriya(); o.cahaya = false;
  for (const [x, y, r] of [[-.15, 1.36, .125], [.155, 1.345, .095]]) o.tempel(lingkar(x, y, r, 10), .3, 0xfff3da, 1).tempel(lingkar(x, y, r + .018, 10), .29, 0x7c7c45, .4).tempel(lingkar(x + .018, y - .012, .034, 6), .306, HITAM, 1);
  return o.build();
}

/** Bentuk sementara R17: kain krem meruncing, ikatan di kepala dan di kaki, wajah gelap; matanya dipasang terpisah. Setinggi zombie. */
function pocong() {
  const o = new Kriya(), e = .3, KAIN = 0xe9d9b8, TALI = 0x9c7f5a;
  o.hangat = .3; o.kaki = [-.2, .8];
  o.gelang([[0, .2, .17, 0, 0], [.14, .15, .13, 0, 0], [.34, .29, .23, 0, 0], [.8, .36, .27, 0, 0], [1.08, .31, .25, 0, 0], [1.34, .34, .28, 0, 0], [1.52, .24, .21, 0, 0], [1.6, .07, .07, 0, 0], [1.75, .19, .14, 0, 0], [1.76, .01, .01, 0, 0]], 8, .2, (i, j) => [KAIN, (i % 2 ? .9 : 1.06) * (j === 7 ? 1.15 : 1)], e);
  o.gelang([[1.57, .1, .1, 0, 0], [1.64, .1, .1, 0, 0]], 8, .2, () => [TALI, 1], e).gelang([[.1, .18, .16, 0, 0], [.18, .18, .16, 0, 0]], 8, .2, () => [TALI, 1], e).gelang([[.92, .37, .29, 0, 0], [1.0, .36, .285, 0, 0]], 8, .2, () => [TALI, 1], e);
  o.tempel(lingkar(0, 1.34, .29, 12, .24), .285, 0x2a1a2c, e);
  return o.build();
}
/** Bentuk sementara R18: pena celup setinggi 5 m, ujung matanya di titik nol. */
function pena() {
  const o = new Kriya(), e = 1, K = 8, warna = (h: number) => (i: number): [number, number] => [h, i % 2 ? .86 : 1.08];
  o.tebal([[0, 0], [.3, .75], [.24, 1.2], [-.24, 1.2], [-.3, .75]], .1, 0xf1e2c4, { z: .05, e, balik: true }).tempel([[0, .02], [.13, .34], [0, .5], [-.13, .34]], .06, 0xc4232b, e).tempel([[-.02, .45], [.02, .45], [.02, .85], [-.02, .85]], .06, 0x4a2740, e);
  o.gelang([[1.1, .3, .3, 0, 0], [1.35, .36, .36, 0, 0], [1.5, .36, .36, 0, 0]], K, 0, warna(0x4a2740), e).gelang([[1.5, .32, .32, 0, 0], [3.3, .3, .3, 0, 0], [4.7, .17, .17, 0, 0], [5, .02, .02, 0, 0]], K, 0, warna(0xf3e8d2), e).gelang([[3.0, .315, .315, 0, 0], [3.2, .312, .312, 0, 0]], K, 0, warna(0xc4232b), e);
  return o.build();
}
/** Coretan sepanjang 1 m ke -z, selebar satu jalur: alas merah dan guratan bolak-balik yang lebih terang. */
function tinta() {
  const o = new Kriya(); o.cahaya = false;
  o.quad([-.6, .017, 0], [.62, .017, 0], [.58, .017, -1], [-.63, .017, -1], 0xa81c28, 1);
  for (const [a, b, z] of [[-.7, .7, 0], [.7, -.7, .5]]) o.quad([a, .02, -z], [a, .02, -z - .16], [b, .02, -z - .5], [b, .02, -z - .34], 0xe0343c, 1).quad([a, .02, -z - .16], [a, .02, -z], [b, .02, -z - .34], [b, .02, -z - .5], 0xe0343c, 1);
  return o.build();
}
/** Garis bidik pena: 1 m ke -z, tipis dan polos, supaya tidak dikira tinta. */
const bidik = () => new Kriya().polos(o => o.quad([-.065, .024, 0], [.065, .024, 0], [.065, .024, -1], [-.065, .024, -1], 0xff5a50, 1)).build();

function tokoh() {
  const o = new Kriya(), e = .3, J = JUBAH;
  o.kaki = [.2, .85];
  // Jubah pendek: delapan bidang lipat melebar, ujung bawahnya sobek.
  const ring: [number, number, number, number, number][] = [[.56, .36, .3, 0, .02], [.82, .29, .24, 0, .01], [1.08, .17, .15, 0, 0]];
  o.gelang(ring, 8, 0, (i, j) => [J, (i % 2 ? .97 : 1.1) * (j ? 1.05 : 1)], e);
  for (let i = 0; i < 8; i++) for (const q of [0, 1]) { const a = (i + q / 2) / 8 * TAU, b = (i + (q + 1) / 2) / 8 * TAU, c = Math.cos(TAU / 16), f = (t: number, k: number, y: number): V3 => [Math.sin(t) * .36 * k, y, .02 + Math.cos(t) * .3 * k]; const m = (a + b) / 2 + .06, r = (t: number) => Math.abs(t / TAU * 8 % 1 - .5) < .01 ? c : 1; const u = f(a, r(a), .56), v = f(b, r(b), .56), w = f(m, 1.03, .47 - .05 * acak(i * 2 + q)); o.tri(u, w, v, J, e, i % 2 ? .97 : 1.1).tri(v, w, u, 0x2c5f8c, e); }
  // Tudung runcing seperti tetesan air; satu rusuk tepat di tengah punggung.
  o.kaki = [.8, 1.35];
  o.gelang([[1.02, .2, .17, 0, 0], [1.13, .37, .33, 0, .01], [1.3, .4, .36, 0, .02], [1.56, .2, .2, 0, .045], [1.76, .005, .005, 0, .06]], 6, 0, (i, j) => [i === 5 ? (j >= 2 ? TUDUNG_MUDA : campur(TUDUNG, TUDUNG_MUDA, .35)) : j >= 2 ? campur(TUDUNG, TUDUNG_MUDA, .4) : TUDUNG, i === 0 ? .97 : 1.03], e);
  o.kaki = null;
  // Jahitan pendek mengikuti rusuk kanan dan tepi bawah tudung.
  const garisTudung: V3[] = [[.04, 1.68, .13], [.045, 1.55, .25], [.05, 1.32, .385], [.05, 1.15, .36]];
  for (let i = 0; i < 3; i++) for (const t of [.15, .6]) { const a = garisTudung[i], b = garisTudung[i + 1], f = (u: number): V3 => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u + .008], p = f(t), q = f(t + .26); o.quad([p[0] - .009, p[1], p[2]], [q[0] - .009, q[1], q[2]], [q[0] + .009, q[1], q[2]], [p[0] + .009, p[1], p[2]], 0xe8f4fb, .5); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (.09 + i * .09), z = .325 - i * .052; o.di(letak(x, 1.145, z, .1, s * .5), () => o.tempel([[-.022, -.008], [.022, -.008], [.022, .008], [-.022, .008]], .012, 0xdcedf7, .5)); }
  // Syal melingkar di leher.
  o.gelang([[.99, .245, .225, 0, .01], [1.05, .27, .25, 0, .015], [1.115, .235, .215, 0, .01]], 8, .2, (i, j) => [SYAL, (i % 2 ? .95 : 1.08) * (j ? 1.08 : .92)], .4);
  // Tas selempang: badan, tutup, bintang krem, dan tali miring.
  o.padat(balok(.37, .27, .13, .03), TAS, { p: [-.02, .73, .345], r: [-.1, 0, .05], e, k: .95 });
  o.di(letak(-.02, .73, .345, -.1, 0, .05), () => { o.tebal([[-.2, .145], [-.205, 0], [-.13, -.05], [.13, -.05], [.205, 0], [.2, .145]], .03, TAS, { z: .09, e, k: 1.1, rusuk: .016 }); o.tebal(bintang(0, .03, 5, .045, .1), .012, 0xfbe6c8, { z: .104, e: .45, rusuk: .008 }); for (const s of [-1, 1]) o.padat(kotak(.03, .07, .02), 0x7a4a26, { p: [s * .125, -.05, .095], e }); });
  for (const [a, b] of [[[.24, 1.02, .19], [.14, .8, .33]], [[-.16, .84, .31], [-.21, 1.0, .2]], [[.16, .72, .33], [.35, .66, .17]]] as [V3, V3][]) o.quad([a[0] - .02, a[1] - .02, a[2] + .015], [b[0] - .02, b[1] - .02, b[2] + .015], [b[0] + .02, b[1] + .02, b[2] + .015], [a[0] + .02, a[1] + .02, a[2] + .015], 0x7a4a26, e).quad([a[0] + .02, a[1] + .02, a[2] + .015], [b[0] + .02, b[1] + .02, b[2] + .015], [b[0] - .02, b[1] - .02, b[2] + .015], [a[0] - .02, a[1] - .02, a[2] + .015], 0x7a4a26, e);
  const kaki = new Kriya().padat(kotak(.14, .26, .15), 0x2c3152, { p: [0, -.12, 0], e }).padat(balok(.19, .13, .2, .025), 0x9a6238, { p: [0, -.24, 0], e }).padat(balok(.2, .17, .32, .035), 0x83502d, { p: [0, -.36, -.04], e }).padat(kotak(.21, .05, .34), 0x4d2d1c, { p: [0, -.435, -.04], e });
  const tangan = new Kriya().padat(balok(.17, .32, .19, .04, .72), J, { p: [0, -.12, 0], e, k: 1.08 }).padat(balok(.2, .07, .22, .02), TUDUNG, { p: [0, -.27, 0], e }).padat(balok(.12, .12, .13, .03), 0xd9a27c, { p: [0, -.35, 0], e });
  const syal = new Kriya(); syal.rebah(-.14, .14, 0, .185, .012, SYAL, .45); syal.rebah(-.14, -.11, 0, .185, .014, 0xf47a6c, .45); syal.polos(o => o.quad([-.14, -.012, 0], [.14, -.012, 0], [.14, -.012, .185], [-.14, -.012, .185], 0xc93a3b, .45)).quad([-.14, -.012, .185], [.14, -.012, .185], [.14, .012, .185], [-.14, .012, .185], 0xf47a6c, .45);
  return { badan: o.build(), kaki: kaki.build(), tangan: tangan.build(), syal: syal.build() };
}

function pintu(t: RoomType) {
  const o = new Kriya(), c = PINTU[t], e = .7, tua = campur(c, 0x1d1226, .55), besi = 0x3a2140;
  const lengkung = (w: number, h: number): P[] => [[-w, 0], [w, 0], ...Array.from({ length: 9 }, (_, i): P => [Math.cos(i / 8 * Math.PI) * w, h - w * .8 + Math.sin(i / 8 * Math.PI) * w * .8])];
  o.tebal(lengkung(.77, 2.74), .2, besi, { z: .02, e, k: 1.15, rusuk: .03, terangRusuk: 1.6 }); o.polos(() => o.tempel(lengkung(.69, 2.62), .03, c, e).tempel(lengkung(.6, 2.5), .04, campur(tua, HITAM, .55), e));
  for (let i = -2; i <= 2; i++) o.padat(kotak(.05, 2.15 - Math.abs(i) * .12, .05), 0x5b3a62, { p: [i * .22, 1.08 - Math.abs(i) * .06, .09], e: .4 }); o.padat(kotak(1.16, .06, .05), 0x5b3a62, { p: [0, .5, .1], e: .4 }).padat(kotak(1.16, .06, .05), 0x5b3a62, { p: [0, 1.75, .1], e: .4 });
  for (const s of [-1, 1]) lentera(o, s * .62, 2.62, .16, .5, c, 1);
  const K = { z: .1, e, rusuk: .04, terangRusuk: 1.2 };
  if (t === 'safe') { const a = .19, z = .55; o.tebal(([[-a, -z], [a, -z], [a, -a], [z, -a], [z, a], [a, a], [a, z], [-a, z], [-a, a], [-z, a], [-z, -a], [-a, -a]] as P[]).map(([x, y]) => [x, y + 3.52]), .2, c, K); }
  else if (t === 'treasure') for (let i = 0; i < 3; i++) o.padat(balok(1.14 - i * .3, .3, .3, .05), i % 2 ? 0xf0ae22 : c, { p: [0, 3.1 + i * .33, 0], e });
  else { o.tebal(cermin([[0, 2.96], [.25, 2.96], [.27, 3.22], [.48, 3.36], [.54, 3.7], [.38, 4.0], [0, 4.08]]), .2, c, K); o.polos(() => { for (const s of [-1, 1]) o.tempel(lingkar(s * .22, 3.62, .14, 8), .11, HITAM, e); o.tempel([[-.06, 3.32], [.06, 3.32], [0, 3.44]], .11, HITAM, e); for (const x of [-.09, .09]) o.tempel([[x - .022, 2.98], [x + .022, 2.98], [x + .022, 3.18], [x - .022, 3.18]], .11, HITAM, e); }); }
  return o.build();
}

/** Yang dipakai pandangan untuk mendaftarkan bentuk: satu Kawanan per bentuk. */
type Buat = (g: THREE.BufferGeometry, n: number) => Kawanan;
const lembar = (p: P[], hex: number, e = .45, d = .035) => new Kriya().tebal(p, d, hex, { z: d / 2, e, balik: true, rusuk: .016 });
const serpih: P[] = [[-.13, -.06], [-.02, -.12], [.13, -.09], [.1, .02], [.16, .1], [.02, .08], [-.08, .13], [-.14, .05]];

function koin() {
  const o = new Kriya().padat(balok(.35, .35, .35, .03), KOIN, { r: [.35, Math.PI / 4, 0], e: .75, k: .98, rusuk: 1.12 });
  // Garis sinar kecil di sekelilingnya, seperti hadiah.
  const sinar = new Kriya(); sinar.cahaya = false;
  for (let i = 0; i < 9; i++) sinar.di(letak(0, 0, 0, 0, 0, i / 9 * TAU + .1), () => { const r = i % 2 ? .4 : .37, l = i % 2 ? .1 : .16; sinar.tempel([[-.014, r], [.014, r], [.019, r + l], [-.019, r + l]], 0, 0xffdc7a, .9); });
  return { koin: o.build(), sinar: sinar.build() };
}
function bayar() {
  const o = new Kriya().rebah(-2.4, 2.4, -.24, .24, .03, KOIN, .8); o.polos(() => { for (let i = 0; i < 12; i++) o.quad([-2.34 + i * .4, .036, .16], [-2.2 + i * .4, .036, .16], [-2.06 + i * .4, .036, -.16], [-2.2 + i * .4, .036, -.16], 0xfff0b4, .85); });
  for (const s of [-1, 1]) { o.padat(balok(.14, 1.25, .14, .025), 0xe2a42a, { p: [s * 2.52, .62, 0], e: .7 }); lentera(o, s * 2.52, 1.5, 0, .75, KOIN, 1); }
  return o.build();
}
function bayang() {
  const o = new Kriya(); o.cahaya = false; muka(o, lingkar(0, -.35, 1, 12, 1.15), 0, 0x4c2848, .1, 1, false, (x, y, z) => [x, z, -y]);
  return o.build();
}
export const benda = () => ({
  L: bahayaL(), H: bahayaH(), W: bahayaW(), ...koin(), bayar: bayar(), bayang: bayang(),
  pintu: { safe: pintu('safe'), treasure: pintu('treasure'), cursed: pintu('cursed') } as Record<RoomType, THREE.BufferGeometry>,
  zombie: [zombie(0), zombie(1)], lengan: [lengan(-1), lengan(1)], mata: mata(), pocong: pocong(), pena: pena(), tinta: tinta(), bidik: bidik(), ...tokoh(), kaca: lembar(serpih, 0xfff0d6, 1).build(),
});

/** Zombie yang dihantam menjadi kertas beterbangan; cincin perisai; debu kaki. */
export function efek(buat: Buat, lenganKiri: THREE.BufferGeometry) {
  const kilat = new Kriya(); kilat.cahaya = false; kilat.tempel(bintang(0, 0, 11, .5, 1.02), 0, 0xfff2dc, 1).tempel(bintang(0, 0, 11, .55, 1.12), -.03, 0xb36a86, 1).tempel(bintang(0, 0, 11, .3, .6, 1.8), .03, 0xffd9ae, 1);
  const puff: P[] = Array.from({ length: 25 }, (_, i) => { const a = i / 25 * TAU, r = Math.max(...[0, 1, 2, 3, 4].map(j => { const q = a - j / 5 * TAU - .3, d = .1, s = .085 + .015 * (j % 2), k = s * s - (d * Math.sin(q)) ** 2; return k < 0 ? 0 : d * Math.cos(q) + Math.sqrt(k); })); return [Math.cos(a) * r * 1.2, Math.sin(a) * r]; });
  // Perisai: cincin kertas tipis mendatar dengan tepi bertakik.
  const cincin = new Kriya(), N = 28; cincin.cahaya = false;
  for (let i = 0; i < N; i++) { const p = (j: number, r: number, y: number): V3 => [Math.sin(j / N * TAU) * r, y, Math.cos(j / N * TAU) * r], r1 = i % 2 ? .87 : .9, k = i % 2 ? 1 : .93; cincin.quad(p(i, .78, .02), p(i, r1, .02), p(i + 1, r1, .02), p(i + 1, .78, .02), 0xfff0d6, 1, k).quad(p(i, r1, -.02), p(i + 1, r1, -.02), p(i + 1, r1, .02), p(i, r1, .02), 0xd9b48f, 1); }
  // Lembar sisi zombie: muka, belakang, samping, atas kepala, lalu empat lembar badan.
  const sisi = (w: number, h: number): P[] => [[-w, -h + .05], [-w + .05, -h], [w - .05, -h], [w, -h + .05], [w, h - .05], [w - .05, h], [-w + .05, h], [-w, h - .05]];
  const wajah = lembar(sisi(.32, .28), KULIT); wajah.polos(() => { for (const [x, r] of [[-.15, .12], [.155, .09]]) wajah.tempel(lingkar(x, .07, r, 10), .03, 0xfff3da, 1).tempel(lingkar(x + .015, .06, .034, 6), .036, HITAM, 1); wajah.tempel([[-.17, -.22], [.18, -.21], [.17, -.1], [-.18, -.09]], .024, 0x3a2030, .5).tempel([[-.12, -.15], [-.05, -.15], [-.05, -.09], [-.12, -.09]], .03, 0xf6e9cf, .7); });
  const kulit = lembar(sisi(.3, .27), KULIT), badan = (c: number) => { const o = lembar([...sobek(.27, -.3, .13, 3, 4), [.22, .28], [-.22, .28]], c); return o.tempel([[.03, -.08], [.15, -.05], [.13, .06], [.02, .04]], .024, KREM, .5); };
  const kWajah = buat(wajah.build(), 4), kKulit = buat(kulit.build(), 16), kBadan = [buat(badan(TEAL).build(), 16), buat(badan(0x4a3f6c).build(), 16)], kSerpih = [buat(lembar(serpih, RAMBUT, .5, .02).build(), 30), buat(lembar(serpih, TEAL, .5, .02).build(), 30), buat(lembar(serpih, 0x4a3f6c, .5, .02).build(), 30)], kLengan = buat(lenganKiri, 8), sinar = buat(kilat.build(), 4), ring = buat(cincin.build(), 1), asap = buat(lembar(puff, 0xf3d9c4, .4, .05).build(), 2);
  // [y awal, arah x, arah y, arah z, putar y awal, putar x awal]
  const S: [number, number, number, number, number, number][] = [[1.3, -.55, .85, .5, 0, 0], [1.3, .6, .75, .3, Math.PI, 0], [1.3, -1, .25, .1, -1.57, 0], [1.3, 1, .3, .1, 1.57, 0], [1.6, .1, 1.25, .1, 0, -1.57], [.7, -.8, -.25, .5, 0, 0], [.7, .75, -.3, .4, Math.PI, 0], [.7, -1.05, -.05, 0, -1.57, 0], [.7, 1.1, 0, 0, 1.57, 0], [1.0, .2, -.7, .9, .5, -.6]];
  return {
    hantam(id: number, x: number, side: number, age: number, z: number, kilat = true) {
      const q = 1 - Math.exp(-age * 6.5), k = Math.min(1, (.6 - age) / .14);
      S.forEach(([y, dx, dy, dz, ry, rx], i) => (i === 0 ? kWajah : i < 5 ? kKulit : kBadan[id % 2]).put(x + dx * (.25 + 2.25 * q) + side * .35 * q, Math.max(.05, y + dy * 1.7 * q + 1.2 * age - 5.2 * age * age), z + dz * (.25 + 1.3 * q), k, k, k, rx - age * (2.2 + i % 3), i === 0 ? dx * age * 1.6 : ry * (1 - Math.min(1, age * 3)) + (i % 2 ? 1 : -1) * age * 3, (i % 2 ? -1 : 1) * age * (2 + i % 4)));
      for (const s of [-1, 1]) kLengan.put(x + s * (.35 + 1.9 * q), 1 + 1.5 * q - 5 * age * age, z + .3 * q, k, k, k, -.9 + age * 4, s * (.5 + age * 5), s * age * 5);
      for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + id, v = 1.1 + 1.6 * acak(i + id), s = k * (.7 + .5 * acak(i * 2)); kSerpih[i % 3 ? 1 + id % 2 : 0].put(x + Math.cos(a) * (.2 + v * q), Math.max(.05, 1.05 + Math.sin(a) * (.2 + v * q) + .9 * age - 2.6 * age * age), z + .1 + acak(i * 3) * q, s, s, s, age * (6 + i % 4), age * (4 + i % 3), i); }
      if (kilat && age < .25) { const s = .8 + age * 4; sinar.put(x + side * .1, 1.15, z - .5, s, s, 1, -.32, 0, id); }
    },
    perisai(x: number, y: number, time: number, slide: boolean) { ring.put(x, slide ? .42 : y - .1, .04, slide ? 1.05 : 1, 1, slide ? 1.05 : 1, .06 * Math.sin(time * 3), time * 1.4, .06 * Math.cos(time * 3)); },
    debu(x: number, time: number, slide: boolean, air: boolean) { if (!air) for (const i of [0, 1]) { const f = (time * (slide ? 3 : 2.2) + i * .5) % 1, s = (slide ? 1.25 : .85) * (.5 + f * .7) * Math.min(1, (1 - f) * 4); asap.put(x + (i ? .24 : -.26) * (1 + f * .5), .13 + f * .22, .45 + f * .75, s, s, s, -.4, 0, i * 2 + f); } },
  };
}
