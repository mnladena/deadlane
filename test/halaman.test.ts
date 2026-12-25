// Halaman yang terangkat selama dikejar tidak boleh menaruh dahan, lentera, pagar, atau nisan di depan isi jalan.
import assert from 'node:assert/strict';
import test from 'node:test';
import { bab1 } from '../src/gaya/bab1.ts';
import { PAGAR } from '../src/gaya/bahan.ts';
import { ANGKAT, CONDONG } from '../src/view.ts';

/** Kamera di (0; 5,5) pada setiap ukuran layar, jadi cukup diperiksa di penampang: garis pandang lewat (x, y) tidak boleh mengenai jalur di belakangnya. */
const MATA = 5.5, JALUR = 2.3, TINGGI = 2.6;
function menutupi(x: number, y: number) {
  if (y >= MATA) return false;
  for (let jauh = 1; ; jauh += .05) {
    const h = MATA - jauh * (MATA - y);
    if (h < 0) return false;
    if (h <= TINGGI && Math.abs(x) * jauh < JALUR) return true;
  }
}

test('halaman terangkat 0, 12, dan 24 derajat: tidak ada yang menutupi jalur, juga bila ikut condong penuh pada 12', () => {
  const hitung = (sudut: number, condong: number) => bab1().ruas.reduce((n, g) => {
    const p = g.getAttribute('position'), e = g.getAttribute('aEngsel');
    for (let i = 0; i < p.count; i++) {
      if (e.getY(i) < .5) continue; // tanah
      const luar = Math.abs(p.getX(i)) - PAGAR, y = p.getY(i); // sama dengan `lipat` di bahan.ts
      const Y = luar * Math.sin(sudut) + y * Math.cos(sudut);
      if (Y > .3 && menutupi(PAGAR + luar * Math.cos(sudut) - y * Math.sin(sudut) * condong, Y)) n++;
    }
    return n;
  }, 0);
  assert.deepEqual(ANGKAT.map(a => Math.round(a * 180 / Math.PI)), [0, 12, 24]);
  assert.deepEqual(ANGKAT.map(a => hitung(a, CONDONG)), [0, 0, 0]);
  assert.ok(hitung(ANGKAT[2], 1) > 0, 'tanpa CONDONG lentera dan dahan menutupi jalur, jadi pemeriksaan ini memang melihatnya');
});
