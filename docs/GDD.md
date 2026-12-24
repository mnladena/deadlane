# Deadlane (judul kerja), GDD v0.1

Status: CP1, 2026-12-24. Semua angka adalah nilai awal untuk diuji, bukan hasil playtest.

## Janji permainan

Pemain berlari menembus dungeon untuk mengumpulkan koin sebanyak mungkin, sambil menimbang seberapa dekat gerombolan zombie boleh mengejar.

- Platform: web, portrait, touch-first, Android kelas bawah. Keyboard untuk desktop.
- Satu run: target 3–6 menit untuk pemain menengah.
- Jika semua tema dihapus, keputusan intinya tetap: menahan bahaya demi pengali, atau membayar dengan ruangan miskin untuk memulihkan jarak.

## Satu sesi

Mulai (langsung lari) → ruangan → pilih pintu sambil lari → ruangan → … → mati → layar hasil → ulang dengan satu ketukan.

- Satu ruangan = 24 baris = 6 chunk × 4 baris.
- Satu lantai = 5 ruangan. Tidak ada akhir; dungeon terus turun.
- Ruangan pertama selalu jenis Aman, horde di tingkat 0.

## Istilah

| Istilah | Arti |
|---|---|
| Baris (`row`) | Satu irama rintangan, berisi 3 sel jalur |
| `gap` | Waktu antarbaris dalam detik simulasi |
| `hordeLevel` | 0 jauh, 1 dekat, 2 menempel |
| Tersandung (`stumble`) | Menabrak rintangan |

## Aturan

| ID | Kondisi dan input | Perubahan status | Umpan balik | Kasus batas |
|---|---|---|---|---|
| R1 Pindah jalur | Swipe kiri/kanan | Pindah 1 jalur dalam 0,15 dtk | Badan miring | Di tepi: input diabaikan tanpa hukuman. Boleh di udara dan saat slide |
| R2 Lompat | Swipe atas, di lantai | Di udara 0,50 dtk, lolos rintangan rendah | Bayangan mengecil | Input ≤0,15 dtk sebelum mendarat disimpan, dipakai sekali |
| R3 Slide | Swipe bawah | Rendah 0,50 dtk, lolos rintangan tinggi | Debu | Di udara: langsung turun lalu slide. Lompat membatalkan slide |
| R4 Tersandung | Badan mengenai rintangan | `hordeLevel` +1, kebal 1,0 dtk, tetap berlari | Kilat, suara, horde melonjak | Satu rintangan dihitung sekali |
| R5 Mati | Tersandung saat `hordeLevel` 2 | Run selesai | Tangan menutup layar | Koin pada frame yang sama dihitung dulu, lalu mati |
| R6 Koin | Menyentuh koin | Koin + nilai × pengali 1/2/4 sesuai `hordeLevel` | Nada naik sesuai pengali | Pengali memakai tingkat sebelum tersandung pada frame yang sama |
| R7 Pintu | Jalur saat melewati garis pintu | Menentukan jenis ruangan berikut | Ikon besar, terlihat 3 dtk sebelumnya | Tiap jenis muncul tepat sekali, urutan jalur diacak. Tidak ada rintangan di area pintu |
| R8 Lantai baru | Setelah ruangan ke-5 | `gap` dan kecepatan berubah | Warna kabut berganti | Relic tetap terbawa |
| R9 Ulang | Ketuk di layar hasil | State baru, seed baru | Lari dalam ≤1 dtk | Tombol "seed sama" tersedia untuk uji |

Urutan dalam satu langkah simulasi: input → gerak → koin → tabrakan → pintu/lantai.

### Pintu

| Pintu | Saat masuk | Baris berisi rintangan | Koin rata-rata per baris | Hasil |
|---|---|---|---|---|
| Aman | `hordeLevel` −1, minimum 0 | 40% | 0,25 | Memulihkan jarak |
| Harta | Tetap | 80% | 3 | Skor besar |
| Terkutuk | Tetap | 60% + Gelap | 1 | Relic yang tergambar di pintu, diberikan di akhir ruangan |

**Gelap:** rintangan baru terlihat 1,5 dtk sebelum sampai. Ini satu-satunya kutukan di MVP.
Jika semua relic sudah dimiliki, pintu Terkutuk memberi 60 koin sebelum pengali.

### Relic

Setiap relic maksimal satu, hilang saat mati.

| Relic | Untung | Harga |
|---|---|---|
| Sepatu Licin | Slide 0,90 dtk dan menarik koin dari jalur sebelah | Slide tidak bisa dibatalkan dengan lompat |
| Umpan Daging | Tersandung pertama di tiap lantai tidak memajukan horde | Setelah terpakai, ruangan berikutnya +20 poin persentase baris rintangan, maksimum 90% |
| Jantung Takut | Di `hordeLevel` 2, lompatan melewati dinding | Pintu Aman tidak lagi menurunkan horde dari tingkat 1 ke 0 |
| Kantong Bocor | Semua koin ×2 | Tersandung menjatuhkan 25% koin yang dimiliki, dibulatkan ke bawah |

Umpan Daging tidak berlaku saat `hordeLevel` 2, agar ancaman mati tetap jujur.

### Kesulitan

`floor` dimulai dari 1.

- `gap = max(0.6, 1.0 - 0.1 * (floor - 1))` dtk
- `speed = min(16, 10 + 0.8 * (floor - 1))` m/dtk
- Jarak baris = `gap * speed`. Lantai 1: 10 m. Lantai 3: 0,8 × 11,6 = 9,28 m.

**Contoh koin:** pemain punya 101 koin, `hordeLevel` 1, Kantong Bocor aktif. Satu koin bernilai 1 × 2 × 2 = 4, total 105. Tersandung menjatuhkan floor(105 × 0,25) = 26, sisa 79, `hordeLevel` menjadi 2.

## Dungeon

Notasi sel: `.` kosong, `o` koin, `L` rendah (lompat), `H` tinggi (slide), `W` dinding (hindari).

```text
.  L  o
W  o  H
o  W  .
.  .  o
```

- Chunk dibuat tangan, urutannya dipilih oleh seed.
- Generator menyesuaikan kepadatan dengan memilih chunk bertanda `safe`, `cursed`, atau `treasure`.
- Setiap rangkaian, termasuk sambungan antar-chunk dan area pintu, wajib punya jalur lolos dari **semua** jalur awal. Pemeriksa menelusuri (baris, jalur, sisa slide) dengan relic yang aktif. Jantung Takut tidak dihitung sebagai syarat lolos.
- Jika 20 percobaan gagal, pakai chunk cadangan yang kosong.
- RNG terpisah untuk peta, pintu, dan kosmetik. Seed yang sama ditambah input yang sama menghasilkan run yang sama.

## Presentasi

- **Kamera:** tetap di belakang pemain, menghadap depan.
- **Horde:** karena berada di belakang kamera, tampil sebagai bayangan (0), tangan di tepi bawah (1), tangan memenuhi tepi bawah dan samping (2), ditambah suara. Tangan tidak boleh menutupi tiga jalur.
- **HUD:** koin, pengali, lantai, ikon relic. Tingkat horde juga ditulis sebagai angka pengali, tidak hanya warna.
- **Warna:** dungeon gelap, satu warna khusus bahaya, satu warna khusus koin.
- **Aksesibilitas:** opsi tanpa guncangan dan kilat, ikon pintu berbeda bentuk, permainan terbaca tanpa suara.
- **Pause:** otomatis saat tab tersembunyi, hitung mundur 3 dtk saat kembali, tanpa lonjakan waktu.

## Teknis

- TypeScript, Three.js, Vite. Tanpa physics engine dan tanpa server.
- Simulasi langkah tetap 1/60 dtk, terpisah dari rendering, input, dan penyimpanan.
- Simpan hanya skor terbaik di `localStorage`.
- Anggaran awal: ≤60 draw call, ≤50 ribu segitiga, DPR maksimum 1,5, target 30 FPS stabil di Android RAM 2–4 GB. Belum diukur.

## Uji keseimbangan teoretis

`node tools/sim-doors.mjs` mensimulasikan 4.000 run per kelompok. `miss` adalah peluang tersandung per baris berisi rintangan.

- Aturan awal CP0 (Aman 1 koin per baris, pengali 1/2/3) memberi pintu Aman terlalu banyak nilai. Aturan sekarang memakai 0,25 koin dan pengali 1/2/4.
- Pada aturan sekarang, memilih sesuai keadaan mengalahkan "selalu Aman" dan "selalu Harta" di ketiga tingkat kemampuan.
- Batas model: pintu Terkutuk dan relic belum dimodelkan, koin terambil diasumsikan 70%.
- Risiko yang terlihat: pemain sangat terampil (`miss` 1%) yang bermain hati-hati bertahan sekitar 18 menit. Jika playtest mengonfirmasi, tuas pertama adalah menaikkan horde +1 setiap lantai baru.

## Spesifikasi greybox (CP2)

**Wajib:** kotak dan warna polos, R1–R9, 10 chunk, 3 pintu, 4 relic, horde 3 tingkat, seed, ulang, sentuh dan keyboard, catatan pilihan pintu per run.

Urutan kerja, berhenti jika satu langkah gagal:

1. Satu lintasan tetap: R1–R5 dan R9 terasa benar.
2. Koin, pengali, dan tanda horde.
3. Chunk, seed, dan pemeriksa jalur.
4. Pintu, lalu relic.

| Tes | Kondisi awal | Aksi | Hasil terukur |
|---|---|---|---|
| T1 (R1) | Jalur kiri | Swipe kiri, lalu kanan dua kali | Berakhir di jalur kanan |
| T2 (R2) | 0,10 dtk sebelum mendarat | Swipe atas | Tepat satu lompatan baru |
| T3 (R3) | Di udara | Swipe bawah | Turun dan slide 0,50 dtk |
| T4 (R4) | `hordeLevel` 0 | Tabrak rintangan, lalu satu lagi 0,6 dtk kemudian | `hordeLevel` 1, bukan 2 |
| T5 (R5, R6) | `hordeLevel` 2 | Koin dan rintangan pada langkah yang sama | Koin ×4 dihitung, lalu mati |
| T6 (R7) | 1.000 seed | Buat pintu | Tiap jenis tepat satu |
| T7 (Aman) | `hordeLevel` 0 dan 2 | Masuk pintu Aman | 0 dan 1 |
| T8 (R8) | Lantai 1, 5, 8 | Hitung `gap` | 1,0, 0,6, 0,6 |
| T9 (R9) | 20 kali ulang | Bandingkan jumlah listener dan objek | Tidak bertambah |
| T10 | 1.000 seed × kombinasi relic | Pemeriksa jalur | 0 rangkaian mustahil |
| T11 | Seed dan input sama | Jalankan pada 30/60/120 Hz | Skor dan waktu mati sama |
| T12 | Sedang lari | Sembunyikan tab 10 dtk | Waktu simulasi tidak maju |
| T13 (relic) | Tiap relic | Picu untung dan harganya | Sesuai tabel relic |

**Contoh gagal lalu ulang:** ruangan Aman → Harta, tersandung (tingkat 1) → Terkutuk, tersandung dalam gelap (tingkat 2) → tergoda Harta ×4, tersandung, mati → ketuk → lari lagi.

**Lulus ke CP3 jika**, dengan minimal 3 penguji dan 5 run masing-masing:

- tidak ada jenis pintu yang dipilih lebih dari 60% atau kurang dari 15%;
- minimal 2 dari 3 penguji mengulang tanpa diminta;
- penguji bisa menjelaskan sendiri mengapa mereka mati.

Jika gagal, perbaiki mekanik inti. Jangan menambah konten.

## Ditunda

Toko, upgrade permanen, boss, senjata, skin, iklan, kutukan kedua, tema kedua, PWA, APK. Dibahas lagi setelah CP3 lulus.

## Belum diputuskan

- Judul final. `Deadlane` belum diperiksa terhadap merek dan game lain.
- Perangkat Android fisik untuk pengujian.
