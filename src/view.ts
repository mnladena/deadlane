// Menggambar satu Run sebagai buku pop-up. Hanya membaca keadaan simulasi: jeda membekukan gambar dan ulang tidak meninggalkan sisa.
import * as THREE from 'three';
import { BAB } from './bab.ts';
import { lightsOut, penTip, pocongAt, type Run } from './sim.ts';
import { STEP, TUNING as T, steps } from './tuning.ts';
import { Kawanan, PAGAR, bahanKertas, bahanKilau, berdiri, buatSeragam, pakaiTempat, type Tempat } from './gaya/bahan.ts';
import { Kriya, buatSerat } from './gaya/kertas.ts';
import { benda as buatBenda, efek } from './gaya/benda.ts';
import { bab1 } from './gaya/bab1.ts';

const LANE = 1.6, FLIGHT = 0.6, RUAS = 10;
/** Tempat tiap Bab, berurutan; Bab sesudah yang terakhir memakai yang terakhir. */
const TEMPAT: Tempat[] = [bab1()];
/** Lembar bab: detik masuk, lalu dibalik. */
const LEMBAR = [.2, .3];

/** Selama dikejar: sudut kedua halaman saat horde jauh, dekat, dan menempel, dan seberapa jauh benda di atasnya ikut condong ke jalan. */
export const ANGKAT = [0, 12, 24].map(a => a * Math.PI / 180), CONDONG = .45;
/** Adegan tertangkap, detik sejak mati. Lompatan tiap zombie mulai `LOMPAT + TUNDA[i]`; halaman menutup dari TUTUP sampai TERBANTING. */
const LOMPAT = .06, TERBANG = .22, TUTUP = .42;
export const TERBANTING = .8;
/** Tempat ketujuh zombie di sekeliling pemain: x, y, z, membungkuk, menghadap. */
const SLOT = [[-.92, 0, .3, .55, 1.75], [.92, 0, .3, .55, -1.75], [.1, -.55, 1.35, .45, Math.PI], [-.72, 0, -.75, .6, .75], [.72, 0, -.75, .6, -.75], [-.85, -.35, 1.15, .5, 2.55], [.95, -.35, 1.2, .5, -2.5]];
const TUNDA = [0, .03, .1, .05, .07, .09, .12];
const jepit = (x: number) => Math.min(1, Math.max(0, x));

export interface Halaman {
  /** Tanpa guncangan dan kilat: tidak ada yang rebah, berdiri, atau dibalik. */
  tenang?: boolean;
  /** Detik sejak mati: horde menyergap, lalu kedua halaman menutup. Kosong selama hidup dan pada opsi tenang. */
  mati?: number;
  /** Jeda atau hitung mundur: jalannya harus terlihat. */
  jeda?: boolean;
  /** Detik yang sudah dilewati di layar judul; hanya menggerakkan syal dan nyala. */
  judul?: number;
}

export function createView(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x241a3a); // celah di balik kedua halaman yang menutup, sewarna latar buku tertutup
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 0.5, 0.1, 140);
  camera.position.set(0, 5.5, 7);
  camera.lookAt(0, 0.5, -8);
  const u = buatSeragam(), serat = buatSerat(), b = buatBenda();
  const latar = bahanKertas(u, 1, serat), benda = bahanKertas(u, .1, serat), polos = bahanKertas(u, 0, serat);

  const semua: Kawanan[] = [];
  const buat = (g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const k = new Kawanan(scene, g, m, n); semua.push(k); return k; };
  let tempat = TEMPAT[0];
  const langit = new THREE.Mesh(tempat.langit, polos);
  langit.position.z = -120;
  scene.add(langit);
  const ruas = tempat.ruas.map(g => buat(g, latar, 6));
  const L = buat(b.L, benda, 24), H = buat(b.H, benda, 24), W = buat(b.W, benda, 24), koin = buat(b.koin, benda, 120), sinar = buat(b.sinar, benda, 60);
  const zombie = b.zombie.map(g => buat(g, benda, 24)), lengan = b.lengan.map(g => buat(g, benda, 35)), mata = buat(b.mata, polos, 40);
  const pocong = buat(b.pocong, benda, 24), pena = buat(b.pena, polos, 2), tinta = buat(b.tinta, polos, 80), bidik = buat(b.bidik, polos, 24);
  for (const k of [...zombie, ...lengan, mata, pocong]) k.mesh.name = 'zombie'; // dicari tools/playtest.mjs
  for (const k of [L, H, W]) k.mesh.name = 'rintangan';
  const pintu = { safe: buat(b.pintu.safe, polos, 2), treasure: buat(b.pintu.treasure, polos, 2), cursed: buat(b.pintu.cursed, polos, 2) };
  const bayar = buat(b.bayar, polos, 1), kaca = buat(b.kaca, polos, 12);
  const badan = buat(b.badan, polos, 1), tangan = buat(b.tangan, polos, 2), kaki = buat(b.kaki, polos, 2), syal = buat(b.syal, polos, 14);
  const bayang = buat(b.bayang, latar, 40);
  const kilau = buat(new Kriya().polos(o => o.quad([-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0], 0x6c320c)).build(), bahanKilau(u), 40);
  const { hantam, perisai, debu } = efek((g, n) => buat(g, polos, n), b.lengan[0]);
  // Dari dekat ke jauh, supaya titik yang tertutup tidak dihitung dua kali.
  for (const k of semua) k.mesh.renderOrder = k.mesh.material === latar ? 3 : k.mesh.material === benda ? 2 : 1;
  langit.renderOrder = 4;

  // Benda di jalan rebah ke belakang pada kakinya dan memipih seperti kertas; tegak = 1 tidak mengubah apa pun.
  const rebah = (q: number) => (q - 1) * Math.PI / 2, tebal = (q: number) => Math.min(1, .15 + .85 * q), angkatRebah = (q: number) => .05 * Math.max(0, 1 - q);

  const lembar = document.getElementById('lembar')!, [judulBab, isiBab] = lembar.children;
  /** Halaman yang lembarnya sudah dipotong jeda; tidak muncul lagi di tengah jalan setelah hitung mundur. */
  let dilewati: { run: Run; room: number } | null = null;
  function putLembar(s: Run, sejak: number, h: Halaman) {
    const awal = !s.dead && s.room > 0 && s.room % T.roomsPerFloor === 0 && sejak < LEMBAR[0] + LEMBAR[1];
    if (awal && h.jeda) dilewati = { run: s, room: s.room };
    lembar.hidden = !awal || !!h.tenang || (dilewati?.run === s && dilewati.room === s.room);
    if (lembar.hidden) return;
    const masuk = Math.min(1, sejak / LEMBAR[0]), balik = Math.max(0, (sejak - LEMBAR[0]) / LEMBAR[1]);
    judulBab.textContent = `Bab ${s.floor}`;
    isiBab.textContent = `${BAB[s.bab].nama} · Lebih cepat`;
    lembar.classList.toggle('tinta', s.roomType === 'cursed');
    lembar.style.transform = `perspective(280cqw) translateX(${108 * (1 - masuk) ** 2}%) rotateY(${-42 * (1 - masuk) - 175 * balik * balik}deg)`;
  }
  const tempatBab = (floor: number) => TEMPAT[Math.min(floor, TEMPAT.length) - 1];
  function pasang(t: Tempat) {
    if (t === tempat) return;
    tempat = t;
    langit.geometry = t.langit;
    ruas.forEach((k, i) => { k.mesh.geometry = t.ruas[i]; });
  }

  const frame = new THREE.Matrix4(), angles = new THREE.Euler(), size3 = new THREE.Vector3();
  function putZombie(id: number, x: number, y: number, z: number, rx: number, ry: number, rz: number, { solid = true, arms = 0, tegak = 1, susut = 1, kain = false } = {}) {
    frame.makeRotationFromEuler(angles.set(rx + rebah(tegak), ry, rz, 'YXZ')).setPosition(x, y + angkatRebah(tegak), z).scale(size3.set(1, susut, tebal(tegak)));
    mata.put(0, 0, 0, 1, 1, 1, 0, 0, 0, frame);
    if (!solid) return;
    if (kain) { pocong.put(0, 0, 0, 1, 1, 1, 0, 0, 0, frame); return; }
    for (const i of [0, 1]) { const side = i ? 1 : -1; lengan[i].put(side * .34, .93 + side * arms, .04, 1, 1, 1, side * arms * 2.5 - .12, side * .12, 0, frame); }
    zombie[id % 2].put(0, 0, 0, 1, 1, 1, 0, 0, 0, frame);
  }

  let shown: { run: Run | null; time: number; z: number; x: number; shield: boolean; broke: number };
  let edge = 2;
  function putHorde(s: Run, time: number, h: Halaman) {
    const target = [edge + 3.2, edge + 0.75, 2.75][s.hordeLevel];
    if (shown?.run !== s) shown = { run: s, time, z: target, x: s.x, shield: s.shield, broke: -Infinity };
    const dt = time - shown.time;
    shown.time = time;
    shown.z += (target - shown.z) * (1 - Math.exp(-dt * (target < shown.z ? 7 : 1.5)));
    shown.x += (s.x - shown.x) * (1 - Math.exp(-dt * 10));
    // Tepat di belakang pemain merunduk; dua yang mengapitnya paling besar. Makin dekat, makin merunduk.
    const jauh = edge + 3.2, dkt = edge + .75, t = h.mati ?? 0;
    const naik = shown.z > dkt ? ANGKAT[1] * jepit((jauh - shown.z) / (jauh - dkt)) : ANGKAT[1] + (ANGKAT[2] - ANGKAT[1]) * jepit((dkt - shown.z) / (dkt - 2.75));
    const menutup = jepit((t - TUTUP) / (TERBANTING - TUTUP));
    u.uSisi.value = h.tenang ? 0 : naik + (1.52 - naik) * menutup ** 2;
    u.uTepi.value = PAGAR * (1 - jepit((t - .62) / (TERBANTING - .62)) ** 2);
    u.uCondong.value = CONDONG + (1 - CONDONG) * menutup ** 2;
    const mid = (shown.x - 1) * LANE * (1 - shown.z / camera.position.z), dekat = Math.min(1, Math.max(0, (edge + .75 - shown.z) / (edge + .75 - 2.75)));
    [[mid - 1.05, 0, 0], [mid + 1.05, .05, 0], [mid, .15, .55], [mid - 2.1, .45, .1], [mid + 2.1, .5, .1], [mid - .55, 1.05, .35], [mid + .55, 1.1, .35]].forEach(([x, back, runduk], i) => {
      const run = time * 11 + i * 2.1;
      const y = Math.abs(Math.sin(run)) * 0.08 - runduk * dekat, z = shown.z + back, p = jepit((t - LOMPAT - TUNDA[i]) / TERBANG), v = 1 - (1 - p) ** 3, [sx, sy, sz, bungkuk, hadap] = SLOT[i];
      const lama = t - LOMPAT - TERBANG, pantul = p === 1 ? .12 * Math.exp(-(lama - TUNDA[i]) / .08) * Math.abs(Math.sin(lama * 40)) : 0;
      // Berputar lewat arah yang terdekat dari menghadap jalan ke menghadap pemain.
      const putar = (hadap + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      putZombie(i, x + ((s.x - 1) * LANE + sx - x) * v, y + (sy - y) * v + 3.6 * p * (1 - p) + pantul, z + (sz - z) * v,
        .2 + (bungkuk - .2) * v + .5 * Math.sin(Math.PI * p), Math.PI + putar * v, Math.sin(run) * .08 * (1 - v), { arms: Math.sin(run) * 0.08 });
    });
    if (shown.shield && !s.shield) shown.broke = time;
    shown.shield = s.shield;
    const age = time - shown.broke, size = 1 - age / FLIGHT;
    if (age < FLIGHT) for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4 + 0.4, v = 3 + i % 3;
      kaca.put((s.x - 1) * LANE + Math.cos(a) * v * age, 1 + (Math.sin(a) * v + 2) * age - 8 * age * age, (i % 2) * age, size, size, size, age * 9 + i, i, a);
    }
  }

  /** R15: 0 terang, 1 padam. Dua redup sebelum padam; opsi tenang meredup sekali, pelan, dan menyala pelan. */
  function redup(s: Run, z: number, tenang: boolean) {
    for (const e of s.strikes) {
      if (e.kind !== 'lampu') continue;
      const aba = (z - e.from) / s.speed / T.lampCue + 1, sesudah = (z - e.to) / s.speed / (tenang ? .5 : .15);
      if (aba > 0 && aba < 1) return tenang ? aba * aba * (3 - 2 * aba) * .85 : .8 * Math.sin(aba * Math.PI * 2) ** 2;
      if (aba >= 1 && sesudah < 1) return Math.min(1, 1 - sesudah);
    }
    return 0;
  }
  /** R18: bayangan pena berlari 1,2 dtk di depan pemain, di jalurnya, lalu berhenti di awal coretan; pena turun, menarik tinta, dan terangkat. */
  let penaX = 0, penaTick = 0;
  function putPena(s: Run, z: number, mati: number) {
    for (const e of s.strikes) {
      if (e.kind !== 'pena') continue;
      const sisa = (e.from - z) / s.speed, x = ((e.lane ?? s.x) - 1) * LANE;
      if (sisa > T.penShadow || z > e.to + 6) continue;
      const ujung = penTip(s, e, z);
      for (let a = e.from; a < ujung - .01; a++) tinta.put(x, 0, z - a, 1, 1, Math.min(1, ujung - a));
      // Terkunci: bergeser ke tengah jalurnya dalam sekejap, bukan melompat.
      const lewat = e.lane === null ? 0 : (T.penLock - sisa) / T.penDrop, turun = Math.min(1, Math.max(0, lewat)), angkat = Math.max(0, (T.penLock - T.penDrop - T.penDraw - sisa) / .35) + mati / .35;
      if (e.lane === null || Math.abs(s.tick - penaTick) > 60) penaX = x; else penaX += (x - penaX) * Math.min(1, (s.tick - penaTick) * .2);
      penaTick = s.tick;
      // Garis bidik dari kaki pemain: putus-putus dan ikut badannya, lalu utuh dan diam di jalur sasaran sampai tinta selesai.
      const kaki = z + .6, tuju = z + Math.min(sisa, T.penLock) * s.speed;
      if (mati) { /* sasarannya sudah tertangkap */ } else if (e.lane !== null) { if (ujung < e.to && tuju > kaki) bidik.put(x, 0, -.6, 1, 1, tuju - kaki); }
      else for (let a = Math.floor(kaki / 1.3) * 1.3; a < tuju; a += 1.3) { const p = Math.max(a, kaki), q = Math.min(a + .8, tuju); if (q > p) bidik.put(x, 0, z - p, 1, 1, q - p); }
      if (angkat >= 1) continue;
      const muncul = Math.min(1, (T.penShadow - sisa) / .25), d = Math.max(Math.min(sisa, T.penLock) * s.speed, ujung - z), y = 2.4 * (1 - turun * turun) + 7 * angkat ** 2 + 4 * (1 - muncul);
      const gurat = ujung > e.from && ujung < e.to ? Math.sin(ujung * 2.6) * .45 : 0, dekat = .55 + .45 * turun;
      bayang.put(penaX + gurat, .024, -d, 1.15 * muncul * dekat * (1 - angkat), 1, 2.2 * muncul * dekat * (1 - angkat));
      pena.put(penaX + gurat, y + .02, -d, 1, 1, 1, -.18, .25, -.42);
    }
  }

  /** `hias` menggerakkan syal; `diam` = berdiri di layar judul. Sesudah `mati` ia ditarik dari lompat atau slide ke berdiri, lalu meronta. */
  function putHero(s: Run, time: number, hias: number, diam: boolean, mati: number) {
    const ditarik = THREE.MathUtils.smoothstep(mati, LOMPAT, LOMPAT + TERBANG), meronta = mati > .3 ? Math.sin(mati * 70) : 0;
    const p = s.air / steps(T.jumpTime), air = s.air > 0 && ditarik < .5, slide = s.slide > 0 && ditarik < .5, turun = 1 - ditarik;
    const y = s.air > 0 ? 1.3 * (1 - (2 * p - 1) ** 4) * turun : 0, x = (s.x - 1) * LANE + .05 * meronta, run = time * 14;
    // Di layar judul ia berdiri sedikit di depan, supaya kakinya tidak tertutup tombol, lalu mundur ke tempatnya selama .4 detik pertama.
    const maju = hias > time ? .9 * Math.max(0, 1 - time / .4) ** 2 : 0;
    bayang.put(x, 0.022, (slide ? -.1 : 0) - maju, .5 * (1 - y * 0.35), 1, .42 * (1 - y * 0.35) * (slide ? 1.6 : 1));
    if (!s.dead && s.immune !== 0 && Math.floor(s.immune * STEP * 10) % 2) return;
    // Slide: menukik rebah ke depan, jadi punggung dan tasnya tetap terlihat.
    const tegak = diam ? 0 : -.16, lean = tegak + ((s.slide > 0 ? -1.32 : s.air > 0 ? -.12 : tegak) - tegak) * turun;
    frame.makeRotationFromEuler(angles.set(lean, 0, (s.x - s.lane) * 0.35, 'YXZ'))
      .setPosition(x, s.slide > 0 ? .2 * turun + .12 * ditarik : y + .12 * ditarik + (air ? 0 : Math.abs(Math.sin(run)) * .06), s.slide > 0 ? .08 + .62 * turun : .08 - maju);
    badan.put(0, 0, 0, 1, 1, 1, 0, air || slide ? 0 : Math.sin(run) * .1, 0, frame);
    for (const side of [-1, 1]) {
      const w = Math.sin(run) * side;
      kaki.put(side * .15, .46, 0, 1, air ? .72 : 1, 1, slide ? -.12 * side : air ? (side > 0 ? 1.5 : -1.15) : w * 1.05, 0, air ? side * .25 : 0, frame);
      tangan.put(side * .27, .93, 0, 1, 1, 1, slide ? 2.7 : air ? .5 : -w * 1.0, 0, side * (air ? 1.9 : slide ? .3 : .28), frame);
      // Syal: dua ekor, tiap ekor rantai kepingan yang menyusul keping di depannya, berkibar ke kiri.
      // Saat slide badannya rebah, jadi ekornya terangkat dari punggung dan menyabet ke samping.
      let sx = -.12, sy = 1.08 - (side > 0 ? .05 : 0), sz = .16;
      for (let i = 0; i < 6; i++) {
        const wave = Math.sin(hias * (slide ? 21 : 13) - i * .95 + side), pitch = slide ? -.35 - i * .1 + wave * .3 : (side > 0 ? .1 : .42) - (diam ? .5 : 0) + wave * (diam ? .2 : .34) - (air ? .8 * (p - .5) : 0) + .5 * ditarik;
        const yaw = slide ? (side > 0 ? -.75 : -1.25) + wave * .5 : (side > 0 ? -.35 : -.8) - (diam ? .5 : 0) + Math.cos(hias * 9 - i * .8 + side) * .28;
        syal.put(sx, sy, sz, 1.05 - i * .05, 1, 1, -pitch, yaw, 0, frame);
        sx += Math.sin(yaw) * Math.cos(pitch) * .165; sy += Math.sin(pitch) * .165; sz += Math.cos(yaw) * Math.cos(pitch) * .165;
      }
    }
    if (s.shield) perisai(x, slide ? .45 : y + .8, time, slide);
  }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.max(0.32 / camera.aspect, Math.tan(Math.PI / 6));
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(half));
    camera.updateProjectionMatrix();
    edge = camera.position.z - camera.position.y / Math.tan(Math.atan(half) + Math.atan(1 / 3));
  }

  function draw(s: Run, ahead: number, shake: number, h: Halaman = {}) {
    const z = s.dead ? s.z : s.z + ahead * s.speed;
    const time = s.tick * STEP + (s.dead ? 0 : ahead), mati = h.mati ?? 0, hias = time + (h.judul ?? 0) + mati;
    const dark = s.roomType === 'cursed', gelap = dark ? 1 : h.jeda ? 0 : redup(s, z, !!h.tenang), padam = !h.jeda && lightsOut(s, z);
    // Detik sejak garis pintu: halaman dimulai doorAfter detik sebelum baris pertamanya. Halaman pertama run sudah terbuka.
    const sejak = s.choices.length > 0 ? Math.max(0, z - s.firstRowZ + T.doorAfter * s.speed) / s.speed : 99;
    u.uLaju.value = s.speed; u.uHalaman.value = sejak; u.uDiam.value = h.tenang ? 1 : 0;
    putLembar(s, sejak, h);
    // Tempat lama rebah dulu; yang baru dipasang saat semuanya rata, di balik lembar bab.
    if (h.tenang || sejak >= .18) pasang(tempatBab(s.floor));
    pakaiTempat(u, tempat, gelap);
    benda.uniforms.uBenda.value = tempat.terang.benda + (tempat.gelap.benda - tempat.terang.benda) * gelap;
    // Saat tertangkap, yang di jalan sampai 16 m di depan roboh dan terlipat ke engselnya supaya sergapannya terlihat.
    const roboh = 1 - jepit(mati / .12) ** 2, robohDi = (d: number) => d < 16 ? roboh : 1;
    const tegakDi = (d: number) => berdiri(u, d, 'benda') * robohDi(d);
    // Kilau menempel pada lilin atau lentera yang ikut rebah.
    const putKilau = (x: number, y: number, wz: number, engsel: number, k: number) => { const q = berdiri(u, -engsel, 'latar'), a = q * Math.PI / 2; if (q === 1) kilau.put(x, y, wz, k); else kilau.put(x, y * Math.sin(a), wz - y * Math.cos(a), k * Math.min(1, q)); };
    // Guncangan sergapan: saat tumpukan mendarat, lalu kecil di tiap coretan.
    const guncang = (mati > .28 ? .8 * Math.exp(-(mati - .28) / .06) : 0) + (mati > TUTUP && mati < .68 ? .25 * Math.exp(-Math.abs((mati - TUTUP) % .08 - .04) / .02) : 0);
    camera.position.x = shake * Math.sin(s.z * 9) * 0.25 + guncang * .22 * Math.sin(mati * 95);
    for (const k of semua) k.begin();
    // Ruas di belakang kamera dan ruas yang seluruhnya sudah ditelan kabut tidak digambar.
    for (let i = Math.floor(z / RUAS); i <= Math.floor(z / RUAS) + 6; i++) {
      const wz = z - i * RUAS, side = Math.abs(i % 2);
      ruas[side].put(0, 0, wz);
      tempat.lilin[side].forEach(([x, y, dz, k], j) => putKilau(x, y, wz + dz, wz + dz - .1, k * (1 - .4 * gelap) * (1 + .05 * Math.sin(hias * 11 + i * 3 + j))));
      if (gelap < 1) for (const [x, y, dz, k] of tempat.lentera[side]) putKilau(x, y, wz + dz, wz - 1.4, k * (1 - gelap));
    }
    for (const o of s.obstacles) {
      const d = o.z - z, x = (o.lane - 1) * LANE;
      if (d <= -4 || d >= 60) continue;
      const susut = robohDi(d);
      if (!susut) continue;
      const seen = !padam && (!dark || d < T.darkSight * s.speed), q = dark ? robohDi(d) : tegakDi(d);
      if (o.smashed !== undefined) {
        const age = time + mati - o.smashed * STEP;
        if (age < FLIGHT) hantam(Math.floor(o.z), x, o.lane - 1 || (Math.floor(o.z) % 2 ? 1 : -1), Math.max(0, age), -T.hitDepth, !s.dead);
      } else if (o.kind === 'Z') {
        const kain = s.bab === 'kampung', { x: jalur, up } = kain ? pocongAt(s, o, z) : { x: o.lane, up: 0 }, px = (jalur - 1) * LANE;
        const lunge = Math.min(1, Math.max(0, (0.5 - d / s.speed) / 0.15)), sway = Math.sin(time * 4 + o.z);
        if (seen) bayang.put(px, 0.02, -d, .46 * Math.min(1, q) * (1 - .3 * up), 1, .38 * Math.min(1, q) * (1 - .3 * up));
        putZombie(Math.floor(o.z), px, .55 * up, -d, (kain ? .35 : .6) * lunge, kain ? 0 : sway * 0.12, kain ? 0 : sway * 0.09, { solid: seen, arms: sway * 0.05, tegak: q, susut, kain });
      } else if (seen) (o.kind === 'L' ? L : o.kind === 'H' ? H : W).put(x, angkatRebah(q), -d, 1, susut, tebal(q), rebah(q));
    }
    for (const c of s.coinItems) {
      const d = c.z - z, q = tegakDi(d), x = (c.lane - 1) * LANE, y = .05 + .5 * q;
      if (d >= 60 || !robohDi(d)) continue;
      koin.put(x, y, -d, 1, Math.max(.08, q), 1, 0, Math.sin(time * 4 + c.z * .5) * .9, 0);
      if (d < 32 && q > .5) sinar.put(x, y, -d, 1, 1, 1, -.3, 0, Math.sin(time * 2 + c.z) * .2);
    }
    putPena(s, z, mati);
    if (s.rewardZ - z < 60) bayar.put(0, 0, z - s.rewardZ, 1, Math.max(.05, tegakDi(s.rewardZ - z)), 1);
    const doorAhead = s.door.z - z, qPintu = tegakDi(doorAhead);
    if (doorAhead < (T.doorSight + 0.5) * s.speed) s.door.order.forEach((t, lane) => pintu[t].put((lane - 1) * LANE, angkatRebah(qPintu), -doorAhead, 1, Math.max(.01, robohDi(doorAhead)), tebal(qPintu), rebah(qPintu)));
    const diam = s.tick === 0 && !ahead;
    if (!s.dead && !diam) debu((s.x - 1) * LANE, time, s.slide > 0, s.air > 0);
    putHorde(s, time, h);
    putHero(s, time, hias, diam, mati);
    for (const k of semua) k.end();
    renderer.render(scene, camera);
  }

  resize();
  return { draw, resize, renderer, scene, camera };
}
