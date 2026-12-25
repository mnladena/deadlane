// Bahan gambar: satu shader kertas untuk semua benda, satu kilau aditif, dan efek buku pop-up.
import * as THREE from 'three';
import type { V3 } from './kertas.ts';

export interface Rona {
  kabut: number; dekat: number; jauh: number;
  /** Seberapa cepat benda di jalan hilang ke kabut dibanding tempatnya; di bawah 1 benda tetap menjadi siluet. */
  benda: number;
}
/** Letak nyala di dalam satu ruas: x, y, z, ukuran kilau. */
export type Titik = [number, number, number, number];
/** Satu tempat. Tiap Bab memilih satu; benda di jalan, zombie, dan pemain sama di semua tempat. */
export interface Tempat {
  terang: Rona; gelap: Rona;
  /** Pengali warna di ruangan gelap, untuk benda dan untuk langit. */
  malam: V3; langitMalam: V3;
  /** Ruas jalan dan isinya sepanjang 10 m: genap lalu ganjil. */
  ruas: [THREE.BufferGeometry, THREE.BufferGeometry];
  langit: THREE.BufferGeometry;
  /** Lilin tetap menyala di ruangan gelap, lentera padam. `z` lentera diukur dari pohonnya di -1.4. */
  lilin: [Titik[], Titik[]]; lentera: [Titik[], Titik[]];
}

/** Kedua halaman berengsel di garis pagar, sejauh ini dari tengah jalan. */
export const PAGAR = 2.6;
/** Nilai bersama semua bahan. Buku: `uHalaman` detik sejak garis pintu; `uDiam` 1 = semuanya selalu tegak. Halaman di luar pagar: `uSisi` sudut terangkatnya, `uTepi` letak engselnya, `uCondong` seberapa jauh benda di atasnya ikut condong ke jalan. */
export const buatSeragam = () => ({
  uDekat: { value: 20 }, uJauh: { value: 55 }, uKabut: { value: new THREE.Color() }, uGelap: { value: 0 }, uMalam: { value: new THREE.Vector3() }, uLangit: { value: new THREE.Vector3() },
  uLaju: { value: 10 }, uHalaman: { value: 99 }, uDiam: { value: 0 }, uSisi: { value: 0 }, uTepi: { value: PAGAR }, uCondong: { value: 1 },
});
export type Seragam = ReturnType<typeof buatSeragam>;
const kabutGelap = new THREE.Color();
/** `gelap` 0..1: lampu yang meredup (R15) berada di antaranya. */
export function pakaiTempat(u: Seragam, t: Tempat, gelap: number) {
  const a = t.terang, b = t.gelap, antara = THREE.MathUtils.lerp;
  u.uKabut.value.setHex(a.kabut, THREE.LinearSRGBColorSpace).lerp(kabutGelap.setHex(b.kabut, THREE.LinearSRGBColorSpace), gelap);
  u.uDekat.value = antara(a.dekat, b.dekat, gelap); u.uJauh.value = antara(a.jauh, b.jauh, gelap); u.uGelap.value = gelap;
  u.uMalam.value.set(...t.malam); u.uLangit.value.set(...t.langitMalam);
}

/** Detik sebelum sampai: benda di jalan mulai berdiri dan sudah tegak; lalu latar di sisi jalan. */
export const BERDIRI = { benda: [3.1, 2.2], latar: [2.7, 1.3] } as const;
/** Sudut berdiri (0 rebah, 1 tegak) benda berjarak `d` di depan pemain. Rumus latar sama dengan `berdiri` di GLSL_BUKU. */
export function berdiri(u: Seragam, d: number, jenis: keyof typeof BERDIRI) {
  if (u.uDiam.value) return 1;
  const jepit = (x: number) => Math.min(1, Math.max(0, x)), [mulai, tegak] = BERDIRI[jenis], w = u.uHalaman.value;
  let t = jepit((mulai - d / u.uLaju.value) / (mulai - tegak));
  if (jenis === 'latar') t = Math.min(t, Math.max(1 - w / .18, jepit((w - .18 - .3 * jepit(d / u.uLaju.value / mulai)) / .32)));
  const s = t - 1; return 1 + 2.4 * s ** 3 + 1.4 * s * s;
}
/** `j` = z engsel di kaki benda, `q` = sudut berdiri. Benda rebah ke belakang dan memipih, lapisan depannya tetap di atas. */
export const GLSL_BUKU = /* glsl */`
  uniform float uLaju, uHalaman, uDiam, uSisi, uTepi, uCondong;
  float berdiri(float d) {
    float w = d / uLaju, t = clamp((${BERDIRI.latar[0].toFixed(1)} - w) / ${(BERDIRI.latar[0] - BERDIRI.latar[1]).toFixed(1)}, 0., 1.);
    t = min(t, max(1. - uHalaman / .18, clamp((uHalaman - .18 - .3 * clamp(w / ${BERDIRI.latar[0].toFixed(1)}, 0., 1.)) / .32, 0., 1.)));
    float s = t - 1.; return mix(1. + 2.4 * s * s * s + 1.4 * s * s, 1., uDiam);
  }
  // sisi: 1 benda di atas halaman (terangkat utuh), .25 tanah (hanya yang di luar pagar), 0 bukan bagian halaman.
  vec4 lipat(vec4 w, float j, float q, float sisi) {
    q *= 1.5708;
    float sn = sin(q), cs = cos(q), h = w.y, dz = w.z - j;
    if (h > .025) { w.y = h * sn + max(cs, 0.) * (.07 + .05 * clamp(dz, -1., 1.)); w.z = j + dz * mix(.25, 1., clamp(sn, 0., 1.)) - h * cs; }
    float luar = abs(w.x) - ${PAGAR.toFixed(1)}, y = w.y;
    if (sisi > .5 || (sisi > .1 && luar > -.01)) { w.x = sign(w.x) * (uTepi + luar * cos(uSisi) - y * sin(uSisi) * uCondong); w.y = luar * sin(uSisi) + y * cos(uSisi); }
    return w;
  }`;
/** `serat`: tekstur butiran kertas, dibaca sekali per titik. e > 2.5 hanya terlihat di ruangan gelap (awan penutup bulan). */
export function bahanKertas(u: Seragam, benda: number, serat: THREE.Texture) {
  return new THREE.ShaderMaterial({
    uniforms: { ...u, uBenda: { value: benda }, uSerat: { value: serat } },
    vertexShader: /* glsl */`
      attribute vec4 aWarna; attribute vec2 aSerat;
      attribute vec2 aEngsel; // z engsel di dalam ruas, dan 1 bila bendanya ikut rebah (.25 = tanah); geometri tanpa atribut ini terbaca (0, 0)
      uniform float uDekat, uJauh, uGelap; uniform vec3 uMalam, uLangit;
      varying vec3 vC; varying float vF; varying vec2 vS;
      ${GLSL_BUKU}
      void main() {
        #ifdef USE_INSTANCING
        float j = instanceMatrix[3].z + aEngsel.x;
        vec4 mata = viewMatrix * lipat(instanceMatrix * vec4(position, 1.), j, aEngsel.y > .5 ? berdiri(-j) : 1., aEngsel.y);
        #else
        vec4 mata = modelViewMatrix * vec4(position, 1.);
        #endif
        float e = aWarna.a;
        vF = (-mata.z - uDekat) / (uJauh - uDekat); vS = aSerat;
        vC = aWarna.rgb * mix(vec3(1.), e > 1.5 ? uLangit : mix(uMalam, vec3(1.), e), uGelap);
        gl_Position = projectionMatrix * mata;
        if (e > 2.5 && uGelap < .5) gl_Position = vec4(2., 2., 2., 1.);
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uKabut; uniform float uBenda; varying vec3 vC; varying float vF;
      uniform sampler2D uSerat; varying vec2 vS;
      void main() { gl_FragColor = vec4(mix(vC, uKabut, clamp(vF, 0., 1.) * uBenda) * (.72 + .56 * texture2D(uSerat, vS).r), 1.); }`,
  });
}

/** Kuad kecil aditif yang selalu menghadap kamera; memudar di dekat kamera supaya tidak menjadi noda di tepi layar. Warna dari aWarna, bentuk bundar dari uv. */
export function bahanKilau(u: Seragam) {
  return new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute vec4 aWarna; uniform float uDekat, uJauh; varying vec2 vUv; varying vec3 vC;
      ${GLSL_BUKU}
      void main() {
        vec4 pusat = viewMatrix * lipat(instanceMatrix * vec4(0., 0., 0., 1.), instanceMatrix[3].z, 1., 1.);
        vec2 s = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));
        vUv = position.xy * 2.; vC = aWarna.rgb * smoothstep(6., 13., -pusat.z) * (1. - .85 * clamp((-pusat.z - uDekat) / (uJauh - uDekat), 0., 1.));
        gl_Position = projectionMatrix * (pusat + vec4(position.xy * s, 0., 0.));
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vC;
      void main() {
        float a = max(0., 1. - dot(vUv, vUv));
        gl_FragColor = vec4(vC * a * a, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** Satu InstancedMesh = satu draw call. */
export class Kawanan {
  mesh: THREE.InstancedMesh; private n = 0; private m = new THREE.Matrix4(); private max: number;
  private q = new THREE.Quaternion(); private e = new THREE.Euler(); private a = new THREE.Vector3(); private b = new THREE.Vector3();
  constructor(scene: THREE.Scene, geo: THREE.BufferGeometry, mat: THREE.Material, max: number) {
    this.max = max;
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  put(x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0, parent?: THREE.Matrix4) {
    if (this.n >= this.max) return;
    this.m.compose(this.a.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz, 'YXZ')), this.b.set(sx, sy, sz));
    if (parent) this.m.premultiply(parent);
    this.mesh.setMatrixAt(this.n++, this.m);
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; this.mesh.instanceMatrix.needsUpdate = true; }
}
