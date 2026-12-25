// Penyusun bentuk kertas: lembar tebal yang dilipat, cahaya bulan dipanggang ke warna vertex.
import * as THREE from 'three';

export type V3 = [number, number, number];
export type P = [number, number];
export type Peta = (x: number, y: number, z: number) => V3;
export const TAU = Math.PI * 2;
const datar: Peta = (x, y, z) => [x, y, z];
export const acak = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
export const campur = (a: number, b: number, t: number) => { const f = (s: number) => Math.round((a >> s & 255) + ((b >> s & 255) - (a >> s & 255)) * Math.min(1, Math.max(0, t))); return f(16) << 16 | f(8) << 8 | f(0); };
/** Kotak dengan sudut terpotong selebar `c`; `top` mengecilkan sisi atas. 44 segitiga. */
export function balok(w: number, h: number, d: number, c = .06, top = 1) {
  const x = w / 2, y = h / 2, z = d / 2, out: number[] = [];
  const pt = (sx: number, sy: number, sz: number, axis: number): V3 => {
    const k = sy > 0 ? top : 1;
    return [sx * (axis === 0 ? x : x - c) * k, sy * (axis === 1 ? y : y - c), sz * (axis === 2 ? z : z - c) * k];
  };
  const tri = (a: V3, b: V3, e: V3) => {
    // Putar supaya selalu menghadap keluar; bentuknya cembung dan berpusat di nol.
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const outward = n[0] * (a[0] + b[0] + e[0]) + n[1] * (a[1] + b[1] + e[1]) + n[2] * (a[2] + b[2] + e[2]) > 0;
    out.push(...a, ...(outward ? b : e), ...(outward ? e : b));
  };
  const quad = (a: V3, b: V3, e: V3, f: V3) => { tri(a, b, e); tri(a, e, f); };
  const S = [-1, 1];
  for (const s of S) {
    quad(pt(s, -1, -1, 0), pt(s, 1, -1, 0), pt(s, 1, 1, 0), pt(s, -1, 1, 0));
    quad(pt(-1, s, -1, 1), pt(1, s, -1, 1), pt(1, s, 1, 1), pt(-1, s, 1, 1));
    quad(pt(-1, -1, s, 2), pt(1, -1, s, 2), pt(1, 1, s, 2), pt(-1, 1, s, 2));
    for (const t of S) {
      quad(pt(s, t, -1, 0), pt(s, t, 1, 0), pt(s, t, 1, 1), pt(s, t, -1, 1));
      quad(pt(s, -1, t, 0), pt(s, 1, t, 0), pt(s, 1, t, 2), pt(s, -1, t, 2));
      quad(pt(-1, s, t, 1), pt(1, s, t, 1), pt(1, s, t, 2), pt(-1, s, t, 2));
      for (const q of S) tri(pt(s, t, q, 0), pt(s, t, q, 1), pt(s, t, q, 2));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  return g;
}
export const kotak = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
export const bola = (r: number, detail = 1) => new THREE.IcosahedronGeometry(r, detail);
export const luas = (p: P[]) => p.reduce((a, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return a + x * v - u * y; }, 0);
/** Perbesar poligon keluar sejauh `d`. */
export function lebarkan(p: P[], d: number): P[] {
  return p.map((q, i) => {
    const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(b[0] - q[0], b[1] - q[1]) || 1;
    const n1: P = [(q[1] - a[1]) / l1, -(q[0] - a[0]) / l1], n2: P = [(b[1] - q[1]) / l2, -(b[0] - q[0]) / l2], k = d / Math.max(.45, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k];
  });
}
export function muka(o: Kriya, p: P[], z: number, hex: number, e: number, k: number, belakang: boolean, peta: Peta) {
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), [])) {
    const t = [p[a], p[b], p[c]]; if ((luas(t) < 0) !== belakang) t.reverse();
    o.tri(peta(...t[0], z), peta(...t[1], z), peta(...t[2], z), hex, e, k);
  }
}
export const lingkar = (x: number, y: number, r: number, n = 10, ry = r, a0 = 0): P[] => Array.from({ length: n }, (_, i) => [x + Math.cos(a0 + i / n * TAU) * r, y + Math.sin(a0 + i / n * TAU) * ry]);
export const bintang = (x: number, y: number, n: number, r0: number, r1: number, a0 = Math.PI / 2): P[] => Array.from({ length: n * 2 }, (_, i) => { const a = a0 + i / n / 2 * TAU, r = i % 2 ? r0 : r1; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
export const cermin = (p: P[]): P[] => [...p, ...[...p].reverse().filter(q => Math.abs(q[0]) > 1e-4).map(([x, y]) => [-x, y] as P)];
/** Potong poligon cembung 3D dengan setengah bidang; `f` positif disimpan. */
export function belah(p: V3[], f: (v: V3) => number): V3[] {
  const out: V3[] = [];
  p.forEach((a, i) => { const b = p[(i + 1) % p.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } });
  return out;
}
/** Pengumpul segitiga yang memanggang cahaya: atas dan sisi bulan (-z) hangat, sisi samping teduh, kaki benda lebih gelap. */
export class Kriya {
  pos: number[] = []; col: number[] = [];
  uv: number[] = []; engselan: number[] = []; /** z engsel benda yang sedang disusun untuk efek buku; 'sendiri' = tiap titik di z-nya sendiri; null = tidak ikut rebah. */ engsel: number | 'sendiri' | null = null; m: THREE.Matrix4 | null = null; cahaya = true; hangat = 1; kaki: [number, number] | null = null;
  /** Nyala di dekatnya [x, y, z, jangkauan]: warna titik di sekitarnya menghangat, tanpa lampu sungguhan. */
  api: [number, number, number, number][] = [];
  tri(a: V3, b: V3, c: V3, hex: number, e = 0, k = 1) {
    const v = [a, b, c].map(p => { const q = new THREE.Vector3(...p); return this.m ? q.applyMatrix4(this.m) : q; });
    const n = new THREE.Vector3().crossVectors(v[1].clone().sub(v[0]), v[2].clone().sub(v[0])); if (n.lengthSq() < 1e-12) return this; n.normalize();
    const terang = this.cahaya ? k * (.8 + .22 * Math.max(0, n.y) + .13 * Math.max(0, n.z) + .15 * Math.max(0, -n.z) - .16 * Math.max(0, -n.y)) : k, hangat = this.cahaya ? this.hangat * (.5 * Math.max(0, n.y) + .6 * Math.max(0, -n.z)) : 0;
    const [ax, ay, az] = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)];
    for (const p of v) {
      const g = terang * (this.kaki ? .74 + .26 * Math.min(1, Math.max(0, (p.y - this.kaki[0]) / (this.kaki[1] - this.kaki[0]))) : 1);
      const api = this.cahaya ? Math.min(1, this.api.reduce((s, [x, y, z, r]) => s + Math.max(0, 1 - Math.hypot(p.x - x, p.y - y, p.z - z) / r) ** 1.6, 0)) : 0;
      this.pos.push(p.x, p.y, p.z);
      if (this.engsel === null) this.engselan.push(0, .25); else this.engselan.push(this.engsel === 'sendiri' ? p.z : this.engsel, 1);
      this.col.push(Math.min(1, (hex >> 16 & 255) / 255 * g * (1 + .13 * hangat + .6 * api) + .24 * api), Math.min(1, (hex >> 8 & 255) / 255 * g * (1 + .03 * hangat + .34 * api) + .1 * api), Math.min(1, (hex & 255) / 255 * g * (1 - .1 * hangat)), e);
      this.uv.push(...(ay >= ax && ay >= az ? [p.x, p.z] : ax >= az ? [p.z, p.y] : [p.x, p.y]).map(q => q * .8));
    }
    return this;
  }
  di(m: THREE.Matrix4, f: () => void) { const l = this.m; this.m = l ? l.clone().multiply(m) : m; f(); this.m = l; return this; }
  polos(f: (o: this) => void) { const l = this.cahaya; this.cahaya = false; f(this); this.cahaya = l; return this; }
  /** Bentuk padat dari kit; rusuk yang terpotong diberi warna lebih terang. */
  padat(g: THREE.BufferGeometry, hex: number, { p = [0, 0, 0], r = [0, 0, 0], s = 1, e = 0, k = 1, rusuk = 1.2 }: { p?: V3; r?: V3; s?: number | V3; e?: number; k?: number; rusuk?: number } = {}) {
    const q = (g.index ? g.toNonIndexed() : g).getAttribute('position'), m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
    return this.di(m, () => {
      for (let i = 0; i < q.count; i += 3) {
        const t = [0, 1, 2].map(j => [q.getX(i + j), q.getY(i + j), q.getZ(i + j)] as V3), n = new THREE.Vector3().crossVectors(new THREE.Vector3(...t[1]).sub(new THREE.Vector3(...t[0])), new THREE.Vector3(...t[2]).sub(new THREE.Vector3(...t[0]))).normalize();
        const u = [Math.abs(n.x), Math.abs(n.y), Math.abs(n.z)].sort((a, b) => b - a);
        this.tri(t[0], t[1], t[2], hex, e, u[1] > .4 ? k * rusuk : k);
      }
    });
  }
  /** Potongan kertas tebal menghadap +z: muka, rusuk terang, dan sisi setebal `d`. */
  tebal(pts: P[], d: number, hex: number, { z = 0, e = 0, k = 1, rusuk = .018, balik = false, terangRusuk = 1.22 } = {}) {
    const p = luas(pts) < 0 ? [...pts].reverse() : pts, q = lebarkan(p, -rusuk);
    muka(this, q, z, hex, e, k, false, datar);
    p.forEach((a, i) => {
      const j = (i + 1) % p.length, b = p[j], qa = q[i], qb = q[j], zr = z - rusuk;
      this.quad([a[0], a[1], zr], [b[0], b[1], zr], [qb[0], qb[1], z], [qa[0], qa[1], z], hex, e, k * terangRusuk);
      if (d > rusuk) this.quad([a[0], a[1], z - d], [b[0], b[1], z - d], [b[0], b[1], zr], [a[0], a[1], zr], hex, e, k * .92);
    });
    if (balik) muka(this, p, z - d, hex, e, k, true, datar);
    return this;
  }
  tempel(p: P[], z: number, hex: number, e = 0, k = 1, belakang = false) { muka(this, p, z, hex, e, k, belakang, datar); return this; }
  /** Cincin-cincin mendatar bersegi `n`: [y, jari x, jari z, geser x, geser z]. */
  gelang(c: [number, number, number, number, number][], n: number, a0: number, warna: (i: number, j: number) => [number, number], e = 0) {
    const v = (j: number, i: number): V3 => { const [y, rx, rz, gx, gz] = c[j], a = a0 + i / n * TAU; return [gx + Math.sin(a) * rx, y, gz + Math.cos(a) * rz]; };
    for (let j = 0; j + 1 < c.length; j++) for (let i = 0; i < n; i++) { const [h, k] = warna(i, j); this.quad(v(j, i), v(j, i + 1), v(j + 1, i + 1), v(j + 1, i), h, e, k); }
    return this;
  }
  /** Batang kertas berlipat yang melengkung halus melewati titik-titik [x, y, z, jari]; bidang yang menghadap jalan (`sisi`) kena cahaya dan berwarna `terang`. */
  dahan(t: [number, number, number, number][], n: number, sisi: number, gelap: number, terang: number, ruas = (t.length - 1) * 2) {
    const jalur = new THREE.CatmullRomCurve3(t.map(q => new THREE.Vector3(q[0], q[1], q[2]))), c = Array.from({ length: ruas + 1 }, (_, i) => { const u = i / ruas, w = u * (t.length - 1), a = Math.min(t.length - 2, Math.floor(w)); return { p: jalur.getPoint(u), g: jalur.getTangent(u), r: t[a][3] + (t[a + 1][3] - t[a][3]) * (w - a) }; });
    const cincin = c.map(({ p, g, r }) => { const u = new THREE.Vector3(0, 0, 1).cross(g).normalize(), w = g.clone().cross(u); return Array.from({ length: n }, (_, j) => { const q = (j + .5) / n * TAU; return p.clone().addScaledVector(u, Math.cos(q) * r).addScaledVector(w, Math.sin(q) * r); }); });
    for (let i = 0; i < ruas; i++) for (let j = 0; j < n; j++) {
      const v = [cincin[i][j], cincin[i][(j + 1) % n], cincin[i + 1][(j + 1) % n], cincin[i + 1][j]], N = v[1].clone().sub(v[0]).cross(v[3].clone().sub(v[0])).normalize();
      const k = v.map(q => q.toArray() as V3), kena = Math.max(0, Math.min(1, (-N.x * sisi * .9 + N.y * .25 + N.z * .2 - .42) * 2.6));
      this.quad(k[0], k[1], k[2], k[3], campur(gelap, terang, kena), 0, 1.12);
    }
    return this;
  }
  /** Balok bersudut terpotong dari titik `a` ke `b`, selebar `w` dan setebal `d`; untuk ruas lengan dan jari. */
  tulang(a: V3, b: V3, w: number, d: number, hex: number, e = 0, k = 1, c = .03) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), g = q.clone().sub(p), l = g.length();
    const m = new THREE.Matrix4().compose(p.add(q).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), g.normalize()), new THREE.Vector3(1, 1, 1));
    return this.di(m, () => this.padat(c ? balok(w, l + c, d, c) : kotak(w, l, d), hex, { e, k }));
  }
  quad(a: V3, b: V3, c: V3, d: V3, hex: number, e = 0, k = 1) { return this.tri(a, b, c, hex, e, k).tri(a, c, d, hex, e, k); }
  /** Lembar rebah menghadap ke atas. */
  rebah(x0: number, x1: number, z0: number, z1: number, y: number, hex: number, e = 0) { return this.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], hex, e); }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('aWarna', new THREE.Float32BufferAttribute(this.col, 4)); g.setAttribute('aSerat', new THREE.Float32BufferAttribute(this.uv, 2)); if (this.engselan.includes(1)) g.setAttribute('aEngsel', new THREE.Float32BufferAttribute(this.engselan, 2)); return g; }
}
export const letak = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s));
/** Butiran serat kertas, abu-abu di sekitar .5, menyambung di tepinya. */
export function buatSerat() {
  const N = 256, d = new Float32Array(N * N); let b = 1;
  const r = () => { b = Math.imul(b ^ b >>> 15, 2246822519) + 0x9e3779b9 | 0; return (b >>> 0) / 4294967296; };
  for (let i = 0; i < N * N; i++) d[i] = (r() - .5) * .55;
  for (let i = 0; i < 2600; i++) { let x = r() * N, y = r() * N, a = r() * TAU; const k = (r() - .45) * .5, l = 5 + r() * 14; for (let j = 0; j < l; j++) { d[(y & 255) * N + (x & 255)] += k; x += Math.cos(a) + N; y += Math.sin(a) + N; a += (r() - .5) * .4; } }
  const p = new Uint8Array(N * N); for (let i = 0; i < p.length; i++) { const k = (d[i] * 2 + d[(i & ~255) | (i + 1 & 255)] + d[(i + N) % p.length]) / 4; p[i] = Math.max(0, Math.min(255, 128 + k * 210)); }
  const t = new THREE.DataTexture(p, N, N, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapNearestFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

