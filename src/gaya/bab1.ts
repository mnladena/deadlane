// Tempat Bab 1, "The Forgotten Graveyard", dipakai semua bab sampai tempat lain digambar: jalan ungu di antara nisan, pohon gundul berlentera, dan gerbang di depan bulan.
import * as THREE from 'three';
import type { Tempat, Titik } from './bahan.ts';
import { acak, balok, campur, kotak, Kriya, bintang, lebarkan, letak, lingkar, luas, muka, TAU, type P, type V3 } from './kertas.ts';
import { lentera } from './benda.ts';

const JALAN = 0x6c3c6d, GARIS = 0xe9c3b4, POHON = 0x35202f, HANGAT = 0xc9713f, PAGAR = 0x3a2233, NISAN = 0xa58597, SEMAK = [0x55786f, 0x3d5c63, 0x2c4553], TANAH = 0x2d2d42;

function lilin(o: Kriya, x: number, z: number, h: number, titik: Titik[]) {
  const y = 0;
  o.engsel = z;
  o.padat(balok(.5, .12, .4, .03), NISAN, { p: [x, y + .06, z], k: .85 }).padat(balok(.17, h, .17, .025), 0xf3dfc4, { p: [x, y + .12 + h / 2, z], e: .45 }).padat(balok(.09, h * .45, .09, .02), 0xe8cfae, { p: [x + .14, y + .12 + h * .22, z + .06], e: .4 });
  o.polos(() => o.padat(new THREE.OctahedronGeometry(.07), 0xffb03c, { p: [x, y + h + .24, z], s: [.8, 1.9, .8], e: 1 }).padat(new THREE.OctahedronGeometry(.04), 0xfff0b8, { p: [x, y + h + .21, z + .05], s: [.7, 1.6, .7], e: 1 }));
  titik.push([x, y + h + .25, z + .1, .65]);
}
function nisan(o: Kriya, x: number, z: number, w: number, h: number, ry: number, rz: number, tanda: number) {
  o.engsel = z;
  o.di(letak(x, 0, z, 0, ry, rz), () => {
    o.kaki = [0, h * .55];
    o.padat(balok(w * 1.3, .2, .62, .04), NISAN, { p: [0, .1, 0], k: .85 });
    const a = w / 2; o.tebal(tanda % 2 ? [[-a, .15], [a, .15], [a, h * .72], [a * .78, h * .76], [a * .7, h * .93], [a * .3, h], [-a * .3, h], [-a * .7, h * .93], [-a * .78, h * .76], [-a, h * .72]] : [[-a, .15], [a, .15], [a, h * .66], [a * .86, h * .85], [a * .5, h * .97], [0, h], [-a * .5, h * .97], [-a * .86, h * .85], [-a, h * .66]], .34, NISAN, { z: .17, rusuk: .04 });
    const T = 0x5d465e, y = h * .62;
    if (tanda === 0) o.tempel([[-.02, y - .2], [.12, y - .15], [.2, y], [.12, y + .15], [-.02, y + .2], [.06, y + .08], [.08, y], [.06, y - .08]].map(([u, v]) => [u * 1.1 - .06, v] as P), .175, T);
    else if (tanda === 1) o.tempel(bintang(0, y, 5, .09, .21), .175, T);
    else if (tanda === 2) { o.tempel(lingkar(0, y + .03, .18, 8), .175, T).tempel([[-.09, y - .22], [.09, y - .22], [.11, y - .08], [-.11, y - .08]], .175, T); for (const s of [-1, 1]) o.tempel(lingkar(s * .075, y + .02, .05, 6), .18, NISAN); }
    else o.tempel([[.02, h * .95], [.1, h * .8], [.03, h * .7], [.12, h * .52], [-.02, h * .68], [.03, h * .79], [-.04, h * .93]], .175, T);
    o.kaki = null;
  });
}
/** Tepi berlobus: gabungan lingkaran di atas garis tanah, dari kanan ke kiri. */
function lobus(w: number, h: number, n: number, b: number): P[] {
  const c = Array.from({ length: n }, (_, i) => { const t = (i + .5) / n, q = Math.sin(t * Math.PI); return [(t - .5) * w * 1.7, h * (.12 + .46 * q + .16 * acak(b + i)), w * (.24 + .14 * q + .06 * acak(b + i * 3))]; });
  const M = 15, p: P[] = [];
  for (let i = 0; i <= M; i++) { const a = i / M * Math.PI, x = Math.cos(a), y = Math.sin(a); let r = .1; for (const [u, v, q] of c) { const k = u * x + v * y, d = q * q - (u * u + v * v - k * k); if (d > 0) r = Math.max(r, k + Math.sqrt(d)); } p.push([x * r, Math.max(0, y * r)]); }
  return p;
}
/** Rumpun semak: tiga lembar berlobus bertumpuk, belakang paling muda, tepinya lebih terang. */
function semak(o: Kriya, x: number, z: number, r: number, benih: number, lapis = 3) {
  o.engsel = z;
  const s = Math.sign(x), biru = acak(benih) * .55;
  for (let i = 0; i < lapis; i++) {
    const w = r * (1.15 - i * .2), h = r * (1.5 - i * .42), c = campur(SEMAK[i + 3 - lapis], 0x4a4670, biru);
    o.di(letak(x + (acak(benih + i * 7) - .5) * r * (i ? 1.1 : .2), -.05, z + i * .24, -.14, -s * (.18 + .1 * i)), () => {
      const p = lobus(w, h, 4, benih + i * 11), q = lebarkan(p, -.055 * Math.min(1, r)), hijau = campur(c, 0xc9d8a8, .3); o.kaki = [0, h * .8]; muka(o, q, 0, c, 0, 1, false, (u, v, t) => [u, v, t]);
      // Tepi yang terpotong, tanpa sisi bawah.
      for (let j = 0; j + 1 < p.length; j++) o.quad([p[j][0], p[j][1], -.03], [p[j + 1][0], p[j + 1][1], -.03], [q[j + 1][0], q[j + 1][1], 0], [q[j][0], q[j][1], 0], hijau, 0, 1.05);
      o.kaki = null;
    });
  }
}

function ruas(ganjil: number, api: Titik[], lampu: Titik[]) {
  const o = new Kriya(), n = ganjil * 211 + 5, a = ganjil ? 1 : -1;
  // Letak nyala ditentukan lebih dulu, supaya cahayanya jatuh ke benda di sekitarnya.
  const LILIN: [number, number, number][] = [[a * 2.66, 2.55, .36], [-a * 2.7, -1.15, .44]], LENTERA: V3 = [a * 2.95, 3.75, -1.0];
  // Jalan: lembar ungu bertepi terang, garis jalur putus-putus. Terbelah di tengah supaya terlipat tajam saat buku menutup.
  for (let i = 0; i < 4; i++) for (const [p, q] of [[-2.4, 0], [0, 2.4]]) o.rebah(p, q, -5 + i * 2.5, -2.5 + i * 2.5, 0, JALAN, 0);
  for (const s of [-1, 1]) {
    o.rebah(s > 0 ? 2.38 : -2.44, s > 0 ? 2.44 : -2.38, -5, 5, .012, 0xb8809a);
    for (let i = 0; i < 6; i++) { const z = -5 + (i + .2) * 10 / 6; o.rebah(s * .8 - .05, s * .8 + .05, z, z + .95, .014, GARIS, .15); }
    for (const [p, q, c] of [[2.44, 2.6, TANAH], [2.6, 5.2, TANAH], [5.2, 16, 0x2b2b44]]) o.rebah(s > 0 ? p : -q, s > 0 ? q : -p, -5, 5, -.06, c);
  }
  o.api = [...LILIN.map(([x, z, h]): [number, number, number, number] => [x, h + .3, z + .25, 1.9]), [LENTERA[0], LENTERA[1], LENTERA[2] + .1, 2.9]];
  // Genangan cahaya di tanah di sekitar lilin dan di bawah lentera.
  o.polos(() => { for (const [x, z, r] of [...LILIN.map(q => [q[0], q[1] + .1, 1.15]), [LENTERA[0], LENTERA[2], 1.5]]) for (const [k, y, c] of [[1, -.05, 0x4b3547], [.72, -.045, 0x6e4844], [.42, -.04, 0x996345]]) muka(o, lingkar(0, 0, r * k, 9, r * k * .8).map(([u, v]): P => [Math.abs(x + u) < 2.46 ? Math.sign(x) * 2.46 - x : u, v]), 0, c, .25, 1, false, (u, v) => [x + u, y, z - v]); });
  for (const s of [-1, 1]) {
    // Pagar besi berujung tombak.
    const N = 9, bolong = ganjil === (s > 0 ? 1 : 0) ? 6 : -1;
    for (let i = 0; i < N; i++) {
      if (i === bolong) continue;
      const z = 4.4 - i * 10 / N, x = s * (2.82 + (acak(n + i) - .5) * .06), h = 1.12 + acak(n + i * 3 + s) * .14, m = (acak(n + i * 7 + s) - .5) * .1;
      o.engsel = z;
      o.di(letak(x, 0, z, 0, 0, m), () => { o.kaki = [0, .8]; o.padat(kotak(.13, h, .12), PAGAR, { p: [0, h / 2, 0], k: 1.25 }); o.padat(new THREE.ConeGeometry(.15, .32, 4), 0x6d4046, { p: [0, h + .12, 0], r: [0, Math.PI / 4, 0], k: 1.2 }); o.kaki = null; });
    }
    // Rel panjang dipotong-potong, supaya melengkung mengikuti tiang yang sedang berdiri.
    o.engsel = 'sendiri';
    const rel = (bolong < 0 ? [[0, 10]] : [[1.75, 6.5], [-4.1, 1.8]]).flatMap(([z, l]) => { const k = Math.ceil(l / 1.1); return Array.from({ length: k }, (_, i) => [z + ((i + .5) / k - .5) * l, l / k]); });
    for (const y of [.4, .86]) for (const [z, l] of rel) o.padat(kotak(.06, .09, l), 0x54323f, { p: [s * 2.82, y, z], k: 1.15 });
    // Semak: satu baris besar di belakang nisan, rumpun kecil di kaki pagar.
    for (let i = 0; i < 3; i++) semak(o, s * (5.0 + acak(n + i + s) * 1.3), -4 + i * 3.4 + acak(n + i * 2 + s) * .8, 1.15 + acak(n + i * 5) * .35, n + i * 40 + s);
    semak(o, s * 8.4, -2 + ganjil * 3, 2.1, n + 77 + s, 2);
    semak(o, s * 3.15, -3.4 + ganjil * 5.6 + s * .5, .42, n + 9 + s, 2);
    for (let i = 0; i < 2; i++) { const x = s * 2.5, z = -4 + i * 5.2 + acak(n + i + s * 7) * 2; o.engsel = z; for (const [w, r] of [[-.02, .5], [.08, 0], [.18, -.5]]) o.tri([x + s * w - .07, 0, z], [x + s * w + .07, 0, z], [x + s * w - r * .25, .24, z - .05], 0x5d7a72, 0, 1); }
    nisan(o, s * 3.85, 1.4 - ganjil * s * 1.1, 1.12, 1.7, -s * .3, s * .04 * (ganjil ? 1 : -1), (ganjil * 2 + (s > 0 ? 1 : 0)) % 4);
    nisan(o, s * (3.95 + ganjil * .3), -3.1 + ganjil * .8, .85, 1.3, -s * .2, -s * .1, (ganjil * 2 + (s > 0 ? 3 : 2)) % 4);
  }
  for (const [x, z, h] of LILIN) lilin(o, x, z, h, api);
  // Pohon gundul bengkok; satu dahannya melengkung ke arah jalan dan membawa lentera.
  o.engsel = -1.4;
  const pohon = (t: [number, number, number, number][], sisi: number, m: number, r?: number) => o.dahan(t, m, sisi, POHON, HANGAT, r);
  pohon([[a * 6.0, -.3, -1.4, 1.75], [a * 5.3, .9, -1.4, 1.05], [a * 5.0, 2.4, -1.4, .84], [a * 5.35, 3.9, -1.4, .74], [a * 6.0, 5.2, -1.5, .6]], a, 7, 9);
  for (const c of [
    [[a * 5.15, 3.1, -1.35, .52], [a * 4.4, 4.35, -1.25, .36], [a * 3.55, 4.95, -1.1, .25], [a * 2.95, 4.72, -1.0, .13]],
    [[a * 5.6, 4.6, -1.4, .56], [a * 4.7, 6.0, -1.3, .38], [a * 3.7, 6.5, -1.3, .25], [a * 3.0, 7.5, -1.2, .04]],
    [[a * 4.75, 5.95, -1.3, .24], [a * 4.7, 7.2, -1.2, .15], [a * 4.1, 8.3, -1.2, .03]],
    [[a * 5.9, 5.0, -1.5, .52], [a * 6.7, 6.7, -1.6, .34], [a * 6.2, 8.3, -1.6, .17], [a * 6.8, 9.7, -1.6, .03]],
    [[a * 3.9, 6.45, -1.3, .16], [a * 3.0, 6.15, -1.3, .1], [a * 2.3, 6.5, -1.3, .03]],
  ] as [number, number, number, number][][]) pohon(c, a, 5, c.length === 3 ? 4 : 5);
  lentera(o, LENTERA[0], LENTERA[1], LENTERA[2], 1.3); lampu.push([LENTERA[0], LENTERA[1], LENTERA[2] + .25, 1.25]);
  // Pohon kecil di seberang, jauh dari jalan.
  o.engsel = -4;
  pohon([[-a * 7.2, -.2, -4, .62], [-a * 6.8, 1.6, -4, .4], [-a * 7.0, 3.4, -4, .3], [-a * 6.4, 5.4, -4, .04]], -a, 5); pohon([[-a * 6.9, 2.6, -4, .26], [-a * 6.0, 3.9, -4, .15], [-a * 5.7, 5.1, -4, .03]], -a, 4);
  // Daun kering di tepi jalan.
  o.engsel = null;
  for (let i = 0; i < 3; i++) { const s = (i + ganjil) % 2 ? 1 : -1; o.di(letak(s * (1.98 + .2 * acak(n + i * 3)), .03, -3.6 + i * 3.3 + ganjil * .9, -Math.PI / 2, 0, acak(n + i) * 6, 1.7), () => o.tempel([[-.17, 0], [-.06, .07], [-.02, .15], [.05, .06], [.18, .03], [.06, -.05], [.01, -.13], [-.06, -.06]], 0, i % 2 ? 0xb06a4c : 0x9a5c50)); }
  return o.build();
}

function awan(cx: number, cy: number, w: number, h: number, b: number): P[] {
  // Gabungan busur lingkaran: gumpalan bulat, ujungnya menipis.
  const n = 5, g = Array.from({ length: n }, (_, i) => { const t = (i + .5) / n, k = Math.sin(t * Math.PI); return [(t - .5) * w * .8 + (acak(b + i) - .5) * w * .05, h * k * (.35 + .4 * acak(b + i * 3)), w * (.09 + .06 * k)]; }), p: P[] = [[cx + w / 2, cy], [cx - w / 2, cy]];
  for (let i = 1; i < 36; i++) { const x = (i / 36 - .5) * w; let y = h * .1 * Math.sin(i / 36 * Math.PI); for (const [c, d, r] of g) if (Math.abs(x - c) < r) y = Math.max(y, d + Math.sqrt(r * r - (x - c) ** 2) * h / w * 2.2); p.push([cx + x, cy + y]); }
  return p;
}
/** Senja tetap di kejauhan, digambar dari depan ke belakang: gerbang, bukit, awan, bulan, langit. Pusatnya di z = -120. */
function langit() {
  const o = new Kriya(); o.cahaya = false;
  const Y = 5.5, BX = 0, BY = Y + 8.2, R = 11.5, G = 59, besi = 0x3a2140;
  // Gerbang besi di ujung jalan dengan dua pilar berlentera.
  o.di(letak(0, 0, G), () => {
    for (const s of [-1, 1]) { o.quad([s * 5.6 - .95, -1, 0], [s * 5.6 + .95, -1, 0], [s * 5.6 + .95, 6.3, 0], [s * 5.6 - .95, 6.3, 0], 0x7a5877, 2).quad([s * 5.6 - 1.25, 6.3, .1], [s * 5.6 + 1.25, 6.3, .1], [s * 5.6 + 1.25, 6.9, .1], [s * 5.6 - 1.25, 6.9, .1], 0x94708c, 2); o.tempel([[s * 5.6 - .5, 6.9], [s * 5.6 + .5, 6.9], [s * 5.6 + .62, 8.3], [s * 5.6 - .62, 8.3]], .1, 0xffc765, 2).tempel([[s * 5.6 - .95, 8.3], [s * 5.6 + .95, 8.3], [s * 5.6, 9.3]], .1, besi, 2); }
    const atas = (x: number) => 6.2 + 3.0 * Math.cos(x / 4.6 * Math.PI / 2);
    for (let i = -5; i <= 5; i++) { const x = i * .86, t = atas(x) + .55; o.quad([x - .13, -1, 0], [x + .13, -1, 0], [x + .13, t, 0], [x - .13, t, 0], besi, 2).tempel([[x - .3, t], [x + .3, t], [x, t + .8]], 0, besi, 2); }
    for (let i = 0; i < 10; i++) { const a = -4.6 + i * .92, b = a + .92; for (const q of [0, -1.5]) o.quad([a, atas(a) + q - .15, .05], [b, atas(b) + q - .15, .05], [b, atas(b) + q + .15, .05], [a, atas(a) + q + .15, .05], besi, 2); }
    o.quad([-4.7, 2.6, .05], [4.7, 2.6, .05], [4.7, 3, .05], [-4.7, 3, .05], besi, 2);
  });
  // Bukit berlapis dengan pohon kecil.
  const bukit = (z: number, y: number, t: number, c: number, b: number, tepi: number) => { const p: P[] = []; for (let i = 0; i <= 18; i++) { const x = -54 + i * 6; p.push([x, Y + y + t * (Math.sin(i * 1.3 + b) * .6 + Math.sin(i * .6 + b * 2) * .7 + .3 * Math.abs(x) / 54)]); } for (let i = 0; i < 18; i++) { const [a, d] = [p[i], p[i + 1]]; o.quad([a[0], -60, z], [d[0], -60, z], [d[0], d[1], z], [a[0], a[1], z], c, 2).quad([a[0], a[1], z], [d[0], d[1], z], [d[0], d[1] + .28, z], [a[0], a[1] + .28, z], tepi, 2); } };
  bukit(8, .2, 1.7, 0x3d2c58, 1, 0x6d4a7e); bukit(4, 2.4, 2.4, 0x5a3f78, 4, 0x9a6494);
  // Awan yang menutup bulan pada malam (e = 3), lalu awan senja.
  const tumpuk = (p: P[], z: number, c: number, t: number, e = 2) => { o.tempel(p, z, c, e).tempel(lebarkan(luas(p) < 0 ? [...p].reverse() : p, .35), z - .3, t, e); };
  tumpuk(awan(2, BY - 6, 44, 24, 3), 3, 0x6d62a0, 0xa49ad0, 3); tumpuk(awan(-7, BY - 8, 36, 15, 8), 3.6, 0x574d88, 0x8c80ba, 3);
  tumpuk(awan(-13, BY + 2.5, 19, 3.6, 1), 2.4, 0x6e4488, 0xa56aa6); tumpuk(awan(14, BY + 1.6, 22, 4.2, 5), 2.4, 0x744a90, 0xb074aa);
  tumpuk(awan(-31, BY + 17, 40, 8, 2), 1.6, 0x573579, 0x94609f); tumpuk(awan(32, BY + 19, 38, 9, 9), 1.6, 0x573579, 0x94609f); tumpuk(awan(-34, BY + 7, 26, 5, 12), 1.2, 0x6a4287, 0x9d66a5); tumpuk(awan(37, BY + 9, 24, 5, 14), 1.2, 0x6a4287, 0x9d66a5);
  // Bulan kertas dengan rusuk terang dan bercak pucat.
  for (const [x, y, r] of [[-4, 3.5, 2.2], [4.6, -1, 1.6], [2.4, 6, 1.2], [-6, -3, 1.3]]) o.tempel(lingkar(BX + x, BY + y, r, 9, r * .8), .6, 0xf8cf9c, 2);
  o.tempel(lingkar(BX, BY, R - .4, 32), .4, 0xfddcae, 2).tempel(lingkar(BX, BY, R, 32), .2, 0xfff0d2, 2);
  // Langit: jala melingkar di sekitar bulan, supaya cahaya hangatnya memudar halus tanpa lembar tembus pandang.
  const jari = [R - 1, 15, 21, 30, 46, 110], M = 28, warna = (r: number, y: number) => campur(campur(0xc878a8, 0x6d4391, (y - Y - 2) / 40), 0xffb394, Math.max(0, 1 - (r - R) / 26) ** 2 * .75);
  for (let j = 0; j + 1 < jari.length; j++) for (let i = 0; i < M; i++) {
    const v = (r: number, q: number): V3 => [BX + Math.cos(q / M * TAU) * r, BY + Math.sin(q / M * TAU) * r, 0], s = [v(jari[j], i), v(jari[j + 1], i), v(jari[j + 1], i + 1), v(jari[j], i + 1)], a = o.pos.length / 3;
    o.quad(s[0], s[1], s[2], s[3], 0xffffff, 2);
    for (let q = a; q < o.pos.length / 3; q++) { const y = o.pos[q * 3 + 1], c = warna(Math.hypot(o.pos[q * 3] - BX, y - BY), y); o.col.splice(q * 4, 3, (c >> 16) / 255, (c >> 8 & 255) / 255, (c & 255) / 255); }
  }
  return o.build();
}

export function bab1(): Tempat {
  const lilin: Tempat['lilin'] = [[], []], lentera: Tempat['lentera'] = [[], []];
  return {
    ruas: [ruas(0, lilin[0], lentera[0]), ruas(1, lilin[1], lentera[1])], langit: langit(), lilin, lentera,
    terang: { kabut: 0x4c3566, dekat: 14, jauh: 62, benda: .1 }, gelap: { kabut: 0x120f26, dekat: 8, jauh: 40, benda: .75 },
    malam: [.3, .3, .5], langitMalam: [.13, .13, .27],
  };
}
