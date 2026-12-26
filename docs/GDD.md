# Deadlane (judul kerja), GDD v0.3.1

Status: CP2 selesai, 2026-12-25. Pemilik menilai v0.3 sudah seru, setelah dua kali menilai versi sebelumnya membosankan. Baru satu orang yang menilai; syarat 3 penguji untuk lulus ke CP3 belum terpenuhi. Semua angka adalah nilai awal untuk diuji.

## Empat bab dan The Last Page (2026-12-26)

- Rilis pertama berisi empat bab. Bab kelima dan aturannya, R18, dibuang pemilik; nomor R18 tidak dipakai lagi.
- Pemilik memilih [The Last Page](#cerita-the-last-page) sebagai cerita resmi, menggantikan tema lama. Nama dan latar tiap bab ikut berganti. Aturan khasnya (R15 sampai R17) disetujui dan tidak berubah, hanya alasannya di cerita.
- Rasa kontrol, `gap`, kecepatan, pintu, relic, dan horde tidak berubah. Bab 1 sama langkah demi langkah dengan v0.3.1. Hasil bot di bawah mengukur v0.3.1 dan belum diulang dengan aturan bab.

## Perubahan v0.3.1

| Perubahan | Alasan |
|---|---|
| Run pertama dibuka dengan pelajaran menghantam (R14) | Menghantam zombie adalah aksi terbaik, tetapi hanya dijelaskan di teks judul. Bot yang selalu menghindar mendapat koin 2,5 sampai 5,6 kali lebih sedikit |
| Satu hantaman cukup untuk satu baris (R11) | Dua zombie lain di baris pelajaran tidak boleh memutus rantai. Ruangan biasa berisi paling banyak satu zombie per baris, jadi tidak berubah |
| Pintu Aman tidak memutus rantai (R11) | Aman sudah dibayar dengan pengali yang turun dan koin yang lebih sedikit |
| Teks judul satu baris; arti horde yang menempel dijelaskan saat pertama kali terjadi | Paragraf panjang tidak dibaca |

### Hasil bot v0.3.1 (2026-12-25)

Bot dan cara yang sama dengan v0.3 (seed yang sama, tanpa pelajaran), 1.500 run per strategi untuk pemula (salah 6%), menengah (3%), dan mahir (1%). Angka sesudah ± adalah galat baku, lalu lama run median. Dua strategi baru: "Aman saat terdesak" memilih Aman hanya bila horde menempel dan tidak ada perisai; "Sering menunggu di Aman" memilih Aman setiap kali horde tidak jauh. Tabel ini mengukur aturan, bukan bukti bahwa permainannya seru.

| Rata-rata koin per run | Pemula | Menengah | Mahir |
|---|---|---|---|
| Pintu dicampur | 924 ± 28 (1,3 mnt) | 3.428 ± 74 (2,1 mnt) | 22.082 ± 518 (5,0 mnt) |
| Aman saat terdesak | 922 ± 28 (1,3 mnt) | 3.464 ± 76 (2,1 mnt) | 21.945 ± 499 (5,2 mnt) |
| Sering menunggu di Aman | 720 ± 16 (1,9 mnt) | 2.499 ± 48 (2,8 mnt) | 16.597 ± 353 (8,8 mnt) |
| Tidak pernah Aman | 776 ± 28 (1,0 mnt) | 2.836 ± 67 (1,7 mnt) | 15.452 ± 357 (3,8 mnt) |
| Tidak pernah Harta | 669 ± 16 (1,4 mnt) | 2.292 ± 46 (2,7 mnt) | 14.371 ± 309 (7,0 mnt) |
| Tidak pernah Terkutuk | 621 ± 15 (0,9 mnt) | 1.702 ± 34 (1,8 mnt) | 8.138 ± 185 (4,7 mnt) |
| Hanya Terkutuk | 541 ± 18 (1,0 mnt) | 1.845 ± 45 (2,2 mnt) | 11.401 ± 273 (4,4 mnt) |
| Hanya Harta | 600 ± 17 (0,7 mnt) | 1.670 ± 35 (1,4 mnt) | 7.600 ± 167 (3,5 mnt) |
| Hanya Aman | 427 ± 7 (2,2 mnt) | 1.296 ± 27 (4,0 mnt) | **24.096 ± 624 (44 mnt)** |

- **Masalah terbuka:** untuk mahir, "Hanya Aman" menjadi rata-rata tertinggi, 9% di atas pintu dicampur (selisih 2.014 ± 811). Koin mediannya setara (16.141 dan 16.293), tetapi butuh 44 menit, bukan 5: 364 koin per menit, bukan 3.478. Rantai yang tidak putus memberi perisai terus-menerus, sehingga bot jarang mati. Belum ada aturan yang ditambahkan untuk ini.
- Untuk pemula dan menengah, "Hanya Aman" menghasilkan 46% dan 37% dari strategi terbaik, dan sering menunggu di Aman 78% dan 72%. Sering menunggu juga kalah untuk mahir (75% dari pintu dicampur).
- Mencampur pintu dan memakai Aman saat terdesak setara di ketiga tingkat. Tanpa Aman, hasilnya turun 16%, 17%, dan 30%.
- Bot biasa berhenti di 200 ruangan. Batas itu memotong 807 dari 1.500 run mahir "Hanya Aman", 24 "Sering menunggu", dan 6 "Tidak pernah Harta", jadi run itu diulang tanpa batas. Dengan batas, "Hanya Aman" tampak hanya 10.939.

## Perubahan v0.3

Lari dan lompatnya sudah enak, tetapi permainannya membosankan. Dua revisi pintu (v0.2 dan v0.2.1) tidak mengubah penilaian itu. Rasa kontrol (R1–R3), kamera, `gap`, aturan pintu, `bounty`, dan relic tidak berubah.

| Perubahan | Alasan |
|---|---|
| Zombie di jalur, dihantam dengan lompat atau slide (R10) | Di antara dua pintu pemain hanya menghindar; tidak ada aksinya yang mengubah dunia. Di v0.2.1 lantai 1, pemain hanya wajib bertindak tiap 3,4 dtk (Aman), 2,2 dtk (Terkutuk), atau 1,6 dtk (Harta). Satu kata kerja baru, tanpa input baru |
| Rantai hantaman memperbesar hadiah di ujung ruangan (R11) | Zombie menjadi pilihan yang bernilai, bukan hanya rintangan |
| Perisai tiap sepuluh hantaman (R12) | Rantai panjang juga memberi rasa aman, tidak hanya koin |
| Horde menyusul mulai lantai 4 (R13) | `gap` sudah mentok di lantai 4, jadi tekanan harus datang dari tempat lain |
| Satu lantai 3 ruangan (sebelumnya 5), kecepatan +1,5 m/dtk per lantai (sebelumnya 0,8) | Di v0.2.1 kecepatan tetap 10 m/dtk selama 75 detik pertama dan baru 11,6 m/dtk pada detik ke-150. Run pemain menengah biasanya berakhir sebelum itu terasa |
| Horde terlihat sebagai tubuh 3D di belakang pemain | Zombie tidak pernah terlihat selain tangan di tepi layar |

### Hasil bot v0.3 (2026-12-25)

Bot yang sesekali salah memainkan simulasi game langsung: 1.500 run per strategi untuk pemula (salah 6%) dan menengah (3%), 300 run untuk mahir (1%). Angka sesudah ± adalah galat baku. Skrip botnya tidak disimpan di repo. Run dihentikan di 200 ruangan; tanpa batas itu "Hanya Aman" mahir 3.403 ± 177. Tabel ini mengukur aturan, bukan bukti bahwa permainannya seru.

| Rata-rata koin per run | Pemula | Menengah | Mahir |
|---|---|---|---|
| Pintu dicampur | 822 ± 26 | 3.148 ± 68 | 18.076 ± 850 |
| Tidak pernah Aman | 776 ± 28 | 2.836 ± 67 | 15.095 ± 789 |
| Tidak pernah Harta | 596 ± 14 | 2.001 ± 39 | 12.206 ± 577 |
| Tidak pernah Terkutuk | 528 ± 13 | 1.377 ± 25 | 4.867 ± 205 |
| Hanya Terkutuk | 541 ± 18 | 1.845 ± 45 | 11.493 ± 649 |
| Hanya Harta | 600 ± 17 | 1.670 ± 35 | 7.219 ± 352 |
| Hanya Aman | 246 ± 4 | 539 ± 10 | 3.135 ± 139 |

- Memilih satu pintu terus-menerus selalu kalah: paling banyak menghasilkan 73% (pemula), 59% (menengah), dan 64% (mahir) dari pintu yang dicampur.
- Aman paling mudah diabaikan: tanpa Aman, pemula kehilangan 6% (masih dalam galat), menengah 10%, mahir 16%. Di v0.2.1 pemula kehilangan 41% dan menengah 27%.
- Pemain menengah yang mencampur pintu bertindak 1,14 kali per detik (v0.2.1: 0,57). Waktu tanpa input lebih dari 2 detik turun dari 24% menjadi 8%.
- Median satu run menengah 2,0 menit (v0.2.1: 1,9), masih di bawah target 3–6 menit.

## Perubahan v0.2.1

| Perubahan | Alasan |
|---|---|
| Masuk Aman tidak menambah hadiah pintu lain | Di v0.2, sering menunggu di Aman menghasilkan 9% (mahir) dan 11% (pemula) lebih banyak koin daripada memilih pintu bervariasi. Dengan aturan ini, strategi yang sama kalah 53% (mahir), 28% (menengah), dan 18% (pemula). Diukur dengan 1.500 run bot per strategi di simulasi game |
| Kartu pintu menulis akibat yang sebenarnya | Teks tetap "Horde mundur" salah saat Jantung Takut membatalkannya |
| Kabar tersandung dan koin yang jatuh selalu terlihat | Pesan lama hilang di balik kartu pintu |
| Ponsel mendatar, gambar hilang, layar hasil, rekor, opsi tenang | Perbaikan bug; lihat Presentasi dan Teknis |

## Perubahan v0.2

Playtest pertama: lari dan lompat sudah enak, tetapi permainan membosankan. Pemain memilih pintu yang sama atau mengabaikan Terkutuk. Model membenarkan: di v0.1 strategi terbaik memilih pintu yang sama 65–94% dari waktu. Rasa kontrol (R1–R3), kamera, dan rumus `speed` tidak berubah.

| Perubahan | Alasan |
|---|---|
| Hadiah pintu yang tumbuh saat dilewati | Pintu yang diabaikan makin menarik, jadi jawaban terbaik berganti-ganti |
| Harta menaikkan horde | Harta tidak lagi gratis; pengali besar dibayar dengan bahaya |
| Ruangan 16 baris, pembuka 8, `gap` mulai 0,9 | Keputusan datang lebih sering |
| Kantong Bocor 10%, Sepatu Licin selalu menarik koin | Harga dan untung yang layak dikejar lewat Terkutuk |
| Bonus 60 koin dihapus | Digantikan hadiah pintu |

## Janji permainan

Pemain berlari menembus dungeon dan menghantam zombie yang menghalangi untuk mengumpulkan koin sebanyak mungkin, sambil menimbang seberapa dekat gerombolan zombie boleh mengejar.

- Platform: web, portrait, touch-first, Android kelas bawah. Keyboard untuk desktop.
- Satu run: target 3–6 menit untuk pemain menengah.
- Jika semua tema dihapus, keputusan intinya tetap: menahan bahaya demi pengali, membayar dengan ruangan miskin untuk memulihkan jarak, atau mengambil hadiah yang menumpuk di pintu yang selama ini diabaikan.

## Cerita: The Last Page

> Every story deserves an ending. Even the forgotten ones.

**Buku bersampul hitam.** Di perpustakaan tua The Archive tersimpan sebuah buku pop-up bersampul hitam. Dahulu dunia di dalamnya penuh warna dan kehidupan. Ketika penulisnya menghilang, halaman terakhirnya tidak pernah selesai. Tinta hitam menjalar, langit membeku, dan penduduknya kehilangan wajah, nama, dan ingatan. Mereka disebut **The Crossed**; silang di kepala mereka adalah tandanya. Satu keinginan yang tersisa pada mereka adalah keluar dari buku.

**Finn, The Bookmark.** Finn, anak kecil bersyal merah panjang, terbangun di antara halaman tanpa ingatan. Di tangannya ada secarik pesan: "Find the last page before the ink finds you." The Crossed mengejarnya. Tiap pintu membawanya ke tempat lain, dan tiap tempat menyimpan potongan ingatan tentang kehancuran buku itu.

**Saat tertangkap.** The Crossed berusaha mengembalikan Finn ke dalam buku. Buku menutup dan hanya ujung syalnya yang terlihat. "They almost remembered who they were." Pemain menarik syal itu, buku terbuka, halamannya tersusun ulang, dan Finn terbangun lagi tanpa ingatan.

**Rahasia, hanya di dokumen ini. Jangan ditampilkan di game sebelum pemilik memutuskan kapan mengungkapnya.** Tangan The Crossed selalu menggapai syal Finn karena mereka meminta pertolongan. Finn sendiri adalah halaman terakhir yang hilang: sebelum pergi, sang penulis merobek halaman itu, melipatnya menjadi anak kecil, dan memberinya kehidupan. Syalnya adalah pita pengikat buku. Selama Finn hidup, cerita terus berjalan dan penderitaan penduduknya tidak berakhir. Setiap kali pemain menyelamatkan Finn, ia juga menghalangi dunia itu mencapai akhirnya.

**Arah penceritaan.** Dari takut, penasaran, memahami, sampai merasa bersalah, lewat lingkungan, gerak, dan kalimat pendek sambil berlari. Misteri lanjutan: siapa penulisnya, mengapa ia pergi, dan apakah Finn pernah mencapai halaman terakhir. Sosok yang selalu menghidupkan Finn kembali adalah pemain sendiri.

**Yang sudah ada di game** hanya teks, tanpa adegan, dialog, atau sistem ingatan:

| Tempat | Kalimat |
|---|---|
| Layar judul | Find the last page before the ink finds you. |
| The Forgotten Graveyard | Names fade from the stones. |
| Midnight Carnival | The show goes on for no one. |
| The Silent Academy | Still in line since the last bell. |
| Hollow Village | The shadows move on their own. |
| Buku tertutup | They almost remembered who they were. |

Kalimat tiap bab ada di lembarnya dan di atas jalan. Kalimat cerita berbahasa Inggris; tombol dan petunjuk tetap berbahasa Indonesia. Dunianya tanpa unsur Indonesia. Dokumen ini dan petunjuk di game masih menyebut The Crossed sebagai zombie dan horde. Gaya gambar dan ukurannya ada di [ART.md](ART.md).

## Satu sesi

Mulai (langsung lari) → ruangan → pilih pintu sambil lari → ruangan → … → mati → layar hasil → ulang dengan satu ketukan.

- Satu ruangan = 16 baris = 4 chunk × 4 baris. Ruangan pembuka hanya 8 baris = 2 chunk.
- Satu lantai = 3 ruangan. Tidak ada akhir; dungeon terus turun.
- Ruangan pertama selalu jenis Aman, horde di tingkat 0, tanpa hadiah.

## Bab

Tiap bab adalah satu tempat di dalam buku itu, dan zombienya penduduk yang kehilangan ingatan di sana.

| Bab | Id | Latar | The Crossed di sana | Aturan khas dan alasannya |
|---|---|---|---|---|
| The Forgotten Graveyard | `kuburan` | Pemakaman ungu dan jingga senja, gerbang di depan bulan (sudah ada). Nama orang mati perlahan lenyap dari batu nisan | Penghuni kubur | Tidak ada. Tempat belajar |
| Midnight Carnival | `pasar` | Taman hiburan di malam biru, bianglala di ujung jalan, tenda belang, lampu bohlam | Badut dan pemain sirkus | R15 Lampu padam: pertunjukan terus berjalan tanpa penonton |
| The Silent Academy | `sekolah` | Akademi dengan menara jam, jalannya papan tulis bergaris kapur | Murid berseragam, guru | R16 Barisan: murid masih berbaris sejak bel terakhir |
| Hollow Village | `kampung` | Rumah kosong di tengah salju | Bayangan | R17 Bayangan pindah jalur: bayangan di sana bergerak sendiri |

Baru The Forgotten Graveyard yang digambar; semua bab memakai pemandangannya. Usulan warna jalan ada di [ART.md](ART.md). Id dipakai kode dan `?bab=`, lebih tua dari namanya, dan sengaja tidak diganti.

**Urutan.** Bab 1 selalu The Forgotten Graveyard. Bab 2 sampai 4 adalah tiga bab lain dalam urutan acak menurut Edisi. Sesudah Bab 4 keempatnya diacak lagi tiap empat bab, tanpa bab yang sama dua kali berturut-turut.

- Graveyard di depan karena pemain baru belajar tanpa aturan tambahan. Sesudah itu ia kembali sebagai jeda dari aturan khas.
- Urutan diacak supaya run berikutnya berbeda, dan pemain yang sering mati di Bab 2 tetap melihat ketiganya.
- Bila acakan sebuah putaran dimulai dengan bab terakhir putaran sebelumnya, putaran itu diacak ulang.
- Urutan dihitung dari seed dan nomor lantai dengan RNG sendiri.

**Yang berlaku untuk semua aturan bab**

- Tanpa input baru.
- Satu kejadian di halaman pertama bab, dua di halaman lain. Tidak pernah di chunk pertama setelah pintu, dan sudah dimulai sebelum kartu pintu muncul. R17 berlaku terus-menerus, jadi tidak dihitung per kejadian.
- Jumlah zombie tetap 5, 7, atau 9 menurut horde, termasuk zombie kejadian. Bila kejadiannya membawa lebih banyak, jumlah kejadian yang dipakai.
- Barisan memakai chunk sendiri; kepadatan pintunya dihitung dari chunk biasa yang tersisa. Pola jarang untuk Aman, pola padat untuk Harta, keduanya untuk Terkutuk.
- Jaminan jalur lolos dan jalan yang menghantam semua zombie tetap berlaku.
- Tempat dan waktunya dihitung simulasi dari letak pemain. Gambar hanya membaca.
- Satu kalimat penjelasan, 2,8 dtk, sekali per run saat bab itu pertama kali dimasuki. Ia mendahului antrean, supaya sudah hilang saat kejadian paling awal dimulai (3,8 dtk setelah pintu).

**Mencoba satu bab:** `?bab=pasar`, `sekolah`, atau `kampung` memulai run di Bab 2 dengan bab itu, dan semua bab sesudahnya tetap bab itu. `?bab=kuburan` sama tanpa aturan khas, sebagai pembanding. Tanpa pelajaran; rekor dan simpanan lain tidak dibaca atau ditulis, kecuali opsi tenang. `&seed=` tetap berlaku.

## Istilah

| Istilah | Arti |
|---|---|
| Finn | Pemain |
| The Crossed | Zombie; yang mengejar disebut horde |
| Bab, Halaman, Edisi | Nama di layar untuk lantai, ruangan, dan seed. Aturan di dokumen ini dan kode tetap memakai lantai, ruangan, dan seed |
| Tempat | Pemandangan satu Bab. Baru ada satu, The Forgotten Graveyard, dipakai semua Bab |
| Kejadian (`strike`) | Satu kali aturan khas bab bekerja di sebuah ruangan |
| Baris (`row`) | Satu irama rintangan, berisi 3 sel jalur |
| `gap` | Waktu antarbaris dalam detik simulasi |
| `hordeLevel` | 0 jauh, 1 dekat, 2 menempel |
| Tersandung (`stumble`) | Menabrak rintangan |
| Hadiah (`bounty`) | Koin yang menumpuk di satu jenis pintu tiap kali pemain melewatinya demi Harta atau Terkutuk |
| Hantam (`smash`) | Mengenai zombie saat di udara atau slide |
| Rantai (`chain`) | Jumlah zombie yang dihantam berturut-turut |
| Titik bayar | Garis melintang tepat setelah baris terakhir ruangan; hadiah dan relic diberikan di sini |

## Aturan

| ID | Kondisi dan input | Perubahan status | Umpan balik | Kasus batas |
|---|---|---|---|---|
| R1 Pindah jalur | Swipe kiri/kanan | Pindah 1 jalur dalam 0,15 dtk | Badan miring | Di tepi: input diabaikan tanpa hukuman. Boleh di udara dan saat slide |
| R2 Lompat | Swipe atas, di lantai | Di udara 0,50 dtk, lolos rintangan rendah | Bayangan mengecil | Input ≤0,15 dtk sebelum mendarat disimpan, dipakai sekali |
| R3 Slide | Swipe bawah | Rendah 0,50 dtk, lolos rintangan tinggi | Debu | Di udara: langsung turun lalu slide. Lompat membatalkan slide |
| R4 Tersandung | Badan mengenai rintangan | `hordeLevel` +1, kebal 1,0 dtk, tetap berlari | Kilat, suara, horde melonjak | Satu rintangan dihitung sekali |
| R5 Mati | Tersandung saat `hordeLevel` 2 | Run selesai | Horde menyergap dan mencoret pemain, buku terbanting menutup 0,8 dtk setelah mati | Koin pada frame yang sama dihitung dulu, lalu mati |
| R6 Koin | Menyentuh koin | Koin + nilai × pengali 1/2/4 sesuai `hordeLevel` | Nada naik sesuai pengali | Pengali memakai tingkat sebelum tersandung pada frame yang sama. Tinggi badan tidak berpengaruh: koin terambil juga saat melompat |
| R7 Pintu | Jalur saat melewati garis pintu | Menentukan jenis ruangan berikut, efek horde, dan hadiahnya | Ikon besar dan kartu, terlihat 3 dtk sebelumnya | Tiap jenis muncul tepat sekali, urutan jalur diacak. Area pintu bebas rintangan 1,5 dtk sebelum dan 1,5 dtk sesudah garis. Saat berpindah jalur, jalur terdekat yang dihitung |
| R8 Lantai baru | Setelah ruangan ke-3 | `gap` dan kecepatan berubah | Lembar bab dibalik | Relic tetap terbawa |
| R9 Ulang | Ketuk di layar hasil, atau usap syal ke bawah | State baru, seed baru | Run mulai saat itu juga; syal tertarik 0,1 dtk dan sampul terbuka 0,34 dtk di atasnya, input sudah diterima | Ketukan dan Enter diabaikan sampai 1,3 dtk setelah mati; tulisan tombol muncul perlahan dan tampak penuh tepat saat itu. Usapan ke bawah hanya berlaku bila dimulai di syal dan tidak menjadi slide di run baru. Seretan ≥24 px bukan ketukan. Tombol "Edisi sama" mengulang seed yang sama |

| R10 Zombie | Badan mengenai sel `Z` | Di udara atau slide: zombie dihantam. Berdiri: tersandung biasa, R4/R5 berlaku penuh | Zombie terpental, jeda gambar 50 ms, sentakan kecil, suara | Satu zombie dihitung sekali. Bisa dihantam saat kebal |
| R11 Rantai | Tiap hantaman | `chain` +1 dan `min(chain, 10)` masuk ke hadiah ruangan ini (`rewardBounty`) | `+N` di dekat pemain, "Rantai N", nada naik sampai 10 | Dibayar di titik bayar: dikali pengali dan Kantong Bocor, hangus jika mati lebih dulu. Rantai kembali 0 saat satu zombie terlewat atau saat tersandung. Pintu apa pun dan lantai baru tidak memutusnya. Cukup satu hantaman per baris: zombie lain di baris itu tidak dihitung terlewat dan tidak bisa ditabrak lagi |
| R12 Perisai | Rantai 10, 20, … | Mendapat satu perisai, maksimal satu | Selubung putih di badan, ikon di baris relic | Tersandung berikutnya hanya memecahkannya: horde tetap, tidak mati di tingkat 2, koin tidak jatuh, Umpan Daging tidak terpakai, kebal 1,0 dtk. Rantai tetap putus |
| R13 Horde menyusul | Masuk lantai 4 dan setiap lantai sesudahnya | `hordeLevel` +1, maksimum 2, setelah efek pintunya | "Horde menyusul!" | Seperti Harta berisik: bukan tersandung dan tidak pernah mematikan. Aman dari tingkat 1 berakhir di tingkat 1 |
| R14 Pelajaran | Run dimulai dan pemain di perangkat ini belum pernah menghantam zombie | 3 dtk jalan kosong, satu baris zombie di ketiga jalur, jeda `doorAfter`, lalu ruangan pertama seperti biasa | "↑ Lompat!" besar mulai 1 dtk sebelum baris itu, hilang selama pemain melompat atau slide | Lihat Pelajaran |

**Aturan bab**

| ID | Kondisi dan input | Perubahan status | Umpan balik | Kasus batas |
|---|---|---|---|---|
| R15 Lampu padam (Midnight Carnival) | Chunk 2 dan 3: pemain setengah baris di depan baris ketiga chunk itu | Jalan gelap sampai baris keempat lewat (+0,5 m). Rintangan dan badan zombie tidak terlihat; mata zombie, koin, tepi jalan, dan pemain terlihat. Di tiap baris gelap satu zombie berdiri di jalan yang lolos. Di baris pertama sesudah gelap, sel di jalur zombie terakhir itu kosong atau koin, tanpa zombie | Dua redup dalam 1,0 dtk sebelum padam, dengan bunyi; bunyi lain saat menyala | Tidak ada di ruangan Terkutuk. Selama jeda dan hitung mundur lampunya menyala. Opsi tenang: satu redup halus. Gelap berakhir di sambungan chunk, yang selalu bisa dilewati dari jalur mana pun; pemain yang mengikuti mata punya satu baris untuk melihat jalan lagi |
| R16 Barisan (The Silent Academy) | Chunk 2 dan 4 (halaman pertama: 2 atau 3) | Lima zombie di satu jalur berjarak setengah `gap`; satu `gap` sesudahnya jalur itu ditutup dinding | Lima hantaman beruntun, jeda gambarnya 20 ms | Tiap zombie dihitung sendiri: keluar di tengah barisan memutus rantai. Kedua jalur lain bisa dilewati tanpa menyentuh barisan |
| R17 Bayangan (Hollow Village) | Selalu | Semua zombie berupa bayangan. Yang punya sel kosong atau koin di sebelahnya bolak-balik antara dua jalur itu; yang lain melompat di tempat. Mendarat bersama sekali tiap `gap`, satu loncatan 0,2 dtk, yang terakhir selesai 0,4 dtk sebelum pemain tiba | Ketukan "tok" tiap mendarat | Tabrakan dan hantaman hanya di jalur terakhirnya. Halaman pertama: hanya setiap bayangan kedua yang punya tempat yang pindah jalur, mulai dari yang pertama |

- **Contoh lampu**, lantai 2 (`gap` 0,8; 11,5 m/dtk): aba-aba mulai 1,0 dtk sebelum padam. Zombie pertama 0,4 dtk setelah padam, zombie kedua 1,2 dtk. Lampu menyala pada 1,24 dtk, dan baris berikutnya datang 0,76 dtk kemudian (0,57 dtk di lantai 4 ke atas); di jalur zombie terakhir baris itu kosong atau koin.
- **Contoh barisan**, lantai 2, `chain` 0: hantaman pada 0; 0,4; 0,8; 1,2; dan 1,6 dtk. Nilainya 1 + 2 + 3 + 4 + 5 = 15, dan dindingnya datang pada 2,4 dtk.
- **Contoh bayangan**, lantai 2: pemain di baris sebelumnya (0,8 dtk) melihat bayangan di kiri. Pada 0,6 dtk ia meloncat, pada 0,4 dtk ia mendarat di tengah, dan di tengahlah ia dihantam.

Urutan dalam satu langkah simulasi: input → gerak → aturan bab → koin → hantaman → tabrakan → titik bayar → pintu/lantai.

### Pintu

| Pintu | Saat masuk | Baris berisi rintangan | Koin rata-rata per baris | Hasil |
|---|---|---|---|---|
| Aman | `hordeLevel` −1, minimum 0 | 40% (6 dari 16) | 0,25 | Memulihkan jarak |
| Harta | `hordeLevel` +1, maksimum 2 | 80% (13 dari 16) | 3 | Skor besar |
| Terkutuk | Tetap | 60% (10 dari 16) + Gelap | 1 | Relic yang tergambar di pintu, diberikan di titik bayar |

Semua pintu juga memberi hadiahnya di titik bayar. Ruangan pembuka memakai 3 baris berintangan dari 8.

**Hadiah (`bounty`).** Tiap jenis pintu mulai dari 0 di awal run. Saat garis pintu dilewati:

1. hadiah jenis yang dipilih menjadi hadiah ruangan itu, lalu kembali ke 0;
2. bila yang dipilih Harta atau Terkutuk, dua jenis lain masing-masing +15 (`bountyPerSkip`). Bila yang dipilih Aman, jenis lain tidak bertambah, supaya menunggu di Aman tidak menumpuk hadiah.

Hadiah dibayar di titik bayar, dikali pengali saat itu dan Kantong Bocor. Mati sebelum titik itu, atau pada langkah yang sama, menghanguskannya. Hadiah dibayar sebelum relic diberikan, jadi Kantong Bocor yang baru didapat tidak menggandakan hadiah itu. Relic lain dan Kantong Bocor sudah berlaku sebelum pintu berikutnya.

**Harta berisik.** Kenaikan horde di pintu Harta bukan tersandung: tidak memberi kebal, tidak memakai Umpan Daging, dan tidak menjatuhkan koin. Di tingkat 2, masuk Harta tidak mematikan.

**Koin Harta.** Rata-rata 3 per baris tidak mungkin dengan satu koin per sel, karena 80% baris berisi rintangan. Satu sel `o` di Harta berisi deret 3 koin; di ruangan lain satu koin.

**Gelap:** rintangan dan badan zombie baru terlihat 1,5 dtk sebelum sampai. Koin dan mata zombie terlihat dari jauh. Ini satu-satunya kutukan di MVP.
Jika semua relic sudah dimiliki, pintu Terkutuk hanya memberi hadiah pintunya.

### Zombie di ruangan

- Jumlahnya ditentukan `hordeLevel` setelah melewati pintu: 5, 7, atau 9 per 16 baris. Ruangan pembuka berisi 3.
- Letaknya di satu jalur lolos acak, supaya rantai sempurna selalu mungkin: sel kosong dulu, lalu menggantikan `L`/`H` di jalur itu, lalu koin. Paling banyak satu zombie per baris.
- Zombie pertama di tiap run berdiri di jalur tengah pada baris kosong pertama, supaya pemain baru langsung mencobanya.
- Baris berintangan dan koin di tabel pintu dihitung sebelum zombie dipasang.

### Pelajaran

- **Tidak bisa gagal.** Bila baris itu tinggal 0,35 dtk atau kurang dan pemain di tanah tanpa slide, waktu berhenti sampai pemain melompat atau slide, juga bila ia melompat terlalu awal lalu mendarat di depan baris itu. Langkah simulasi tidak dijalankan, seperti jeda hantaman; `step` tidak punya aturan khusus. Pindah jalur saat waktu berhenti diabaikan. Lompatan yang tepat waktu tidak merasakan jeda.
- Hantamannya biasa: rantai 1, dan nilainya masuk ke hadiah ruangan pertama.
- Pelajaran tidak memakai angka acak. Seed yang sama menghasilkan ruangan, pintu, dan zombie yang sama, hanya 30 m lebih jauh.
- Setelah satu hantaman di perangkat ini, pelajaran tidak muncul lagi.
- Alamat dengan `?seed=` tidak memakai pelajaran. Alamat dengan `?baru` dibuka sebagai pemain baru setiap kali, juga bersama `?seed=`: pelajaran dan penjelasan horde menempel diulang, rekor tetap.

### Relic

Setiap relic maksimal satu, hilang saat mati.

| Relic | Untung | Harga |
|---|---|---|
| Sepatu Licin | Menarik koin dari jalur sebelah setiap saat | Slide menjadi 0,90 dtk dan tidak bisa dibatalkan dengan lompat |
| Umpan Daging | Tersandung pertama di tiap lantai tidak memajukan horde | Setelah terpakai, ruangan berikutnya +20 poin persentase baris rintangan, maksimum 90% |
| Jantung Takut | Di `hordeLevel` 2, lompatan melewati dinding | Pintu Aman tidak lagi menurunkan horde dari tingkat 1 ke 0 |
| Kantong Bocor | Semua koin ×2 | Tersandung menjatuhkan 10% koin yang dimiliki, dibulatkan ke bawah |

- Umpan Daging tidak berlaku saat `hordeLevel` 2, agar ancaman mati tetap jujur.
- "Tersandung pertama" dihitung per lantai, bukan sejak relic didapat. Bila sudah tersandung di lantai itu, umpan baru aktif di lantai berikutnya.
- Tersandung yang mematikan tidak menjatuhkan koin Kantong Bocor.
- Baris berintangan dengan Umpan (+20 poin): Aman 10, Harta 14 (batas 90%), Terkutuk 13.

### Kesulitan

`floor` dimulai dari 1.

- `gap = max(0.6, 0.9 - 0.1 * (floor - 1))` dtk
- `speed = min(16, 10 + 1.5 * (floor - 1))` m/dtk
- Jarak baris = `gap * speed`. Lantai 1: 9 m. Lantai 3: 0,7 × 13 = 9,1 m. Kecepatan mentok di lantai 5.

**Contoh koin:** pemain punya 101 koin, `hordeLevel` 1, Kantong Bocor aktif. Satu koin bernilai 1 × 2 × 2 = 4, total 105. Tersandung menjatuhkan floor(105 × 0,10) = 10, sisa 95, `hordeLevel` menjadi 2.

**Contoh hadiah:** Terkutuk dilewati dua kali demi Harta, hadiahnya 30. Pemain masuk dengan `hordeLevel` 2 dan sampai di titik bayar: 30 × 4 = 120. Dengan Kantong Bocor: 240.

**Contoh rantai:** `chain` 8, lalu tiga zombie dihantam: +9, +10, +10, jadi hadiah ruangan bertambah 29. Hantaman kedua membuat rantai 10 dan memberi perisai. Dibayar pada `hordeLevel` 2: 29 × 4 = 116.

## Dungeon

Notasi sel: `.` kosong, `o` koin, `L` rendah (lompat), `H` tinggi (slide), `W` dinding (hindari), `Z` zombie (lompat atau slide), `B` dua zombie (di baris itu dan setengah baris sesudahnya; hanya di barisan). `Z` tidak ada di chunk; dipasang setelah ruangan jadi.

```text
.  L  o
W  o  H
o  W  .
.  .  o
```

- Chunk dibuat tangan, urutannya dipilih oleh seed.
- Generator menyesuaikan kepadatan dengan memilih chunk bertanda `safe`, `cursed`, atau `treasure`. Seed boleh mencerminkan chunk kiri-kanan.
- Setiap rangkaian, termasuk sambungan antar-chunk dan area pintu, wajib punya jalur lolos dari **semua** jalur awal. Pemeriksa menelusuri (baris, jalur, sisa slide) dengan relic yang aktif. Jantung Takut tidak dihitung sebagai syarat lolos. Pemeriksa lebih ketat dari game: paling banyak satu pindah jalur per baris.
- Jika 20 percobaan gagal, pakai chunk cadangan yang kosong.
- Pemeriksa yang sama membuktikan bahwa ruangan tetap bisa dilewati dengan `Z` terpasang dan bahwa ada jalan yang menghantam semua zombie dari jalur pemain saat masuk.
- RNG terpisah untuk peta, pintu, zombie, dan aturan bab. Seed yang sama ditambah input yang sama menghasilkan run yang sama.

## Presentasi

- **Kamera:** tetap di belakang pemain, menghadap depan.
- **Zombie di jalur:** kepala kotak besar, badan bersobek, dan dua lengan tertekuk di siku dengan jari terbuka. Bergoyang pelan, lalu condong menerjang pada 0,5 dtk terakhir sebagai isyarat waktu.
- **Hantaman:** zombie pecah menjadi lembar kertas yang beterbangan dan hilang dalam 0,6 dtk, dengan kilat kertas, jeda gambar 50 ms (20 ms di barisan), dan sentakan kamera kecil. Jeda hanya memakai jam dinding: langkah simulasi berikutnya mulai lebih lambat, hasilnya sama.
- **Aturan bab (bentuk sementara):** bayangan orang dari kertas gelap bertepi pucat, dan jalan yang meredup. Barisan memakai zombie biasa. Pecahan bayangan yang dihantam masih pecahan zombie.
- **Horde:** tujuh zombie berlari di belakang pemain. Tingkat 0 di luar layar; tingkat 1 kepala dan lengan tampak di tepi bawah; tingkat 2 tepat di belakang pemain. Dua yang terbesar mengapitnya, yang tepat di belakangnya merunduk lebih rendah, dan kepala paling tinggi setinggi lututnya. Maju cepat, tertinggal pelan. Tidak pernah menutupi jalur di depan pemain. Ditambah suara. Bersama gerak mendekatnya, tanah dan benda di luar pagar terangkat berengsel di garis pagar: 0 derajat saat jauh, 12 saat dekat, 24 saat menempel. Jalannya tetap datar dan tidak ada dahan, lentera, atau pagar yang menutupinya.
- **Perisai:** cincin kertas putih di sekeliling badan; saat pecah, delapan pecahan putih, suara, dan kabar.
- **Buku pop-up:** latar dan rintangan berdiri dari halamannya di depan pemain; rintangan sudah tegak sedikitnya 2,2 dtk sebelum sampai. Semuanya dihitung dari keadaan simulasi, jadi jeda membekukannya dan ulang tidak meninggalkan sisa.
- **Lembar bab:** Bab baru dibuka selembar halaman yang dibalik dalam 0,5 dtk: "Bab 2", nama bab, dan satu kalimat cerita. Halaman pertama run sudah terbuka, jadi lembar The Forgotten Graveyard baru terlihat saat bab itu kembali, paling cepat di Bab 5. Lembarnya terlalu singkat untuk dibaca, jadi nama dan kalimatnya tampil lagi di atas jalan (lihat Kalimat bab). Bila Bab itu dimulai ruangan gelap, lembarnya ketumpahan tinta: kertas gelap, tulisan krem. Jeda langsung menyembunyikannya dan ia tidak kembali sesudah hitung mundur.
- **Mati:** satu adegan 0,8 dtk, sama untuk semua sebab mati. Semuanya dihitung dari waktu sejak mati; selama halaman tersembunyi waktunya berhenti.

  | Detik | Yang terlihat | Bunyi |
  |---|---|---|
  | 0,00–0,12 | Gambar berhenti; rintangan yang ditabrak dan isi jalan sampai 16 m di depan roboh dan terlipat | Tabrakan |
  | 0,06–0,40 | Ketujuh zombie horde melompat melengkung ke sekeliling pemain, masing-masing 0,22 dtk. Pemain yang sedang melompat atau slide ditarik berdiri; ujung tudung dan syalnya tetap terlihat | Tiga bunyi jatuh |
  | 0,28–0,42 | Tumpukan memantul, pemain meronta | |
  | 0,42–0,65 | Tiga coretan tinta merah, masing-masing 0,07 dtk | Goresan pena |
  | 0,42–0,80 | Kedua halaman menutup makin cepat dan bertemu di tengah | Desir |
  | 0,80 | Berganti ke buku tertutup dari luar, memantul sekali dengan guncangan | "BRAK" |
  | 0,88–1,08 | Syal merah meluncur keluar dari bawah buku | |
  | 1,30 | Tombol aktif | |

- **Kartu pintu:** ikon, nama, efek, relic, dan hadiah besar berwarna koin bila lebih dari 0. Efek dihitung dari keadaan saat itu dengan aturan yang sama dengan pintunya: "Horde mundur", "Horde tetap", atau "Horde maju"; Harta didahului "Banyak koin,". Terkutuk selalu "Gelap", ditambah akibat hordenya bila R13 mengubahnya.
- **Kabar kejadian** (tersandung, umpan terpakai, koin jatuh dalam angka, "Rantai putus" bila rantainya ≥5, "Perisai pecah!", "Horde menyusul!"): pil merah di baris kedua HUD, juga saat kartu tampil, 2,5 dtk. Garis pintu mengakhirinya, tetapi tidak sebelum 1,5 dtk.
- **Penjelasan** (relic 4,5 dtk, perisai pertama dalam satu run 3 dtk, aturan bab 2,8 dtk paling depan): antre di bawah HUD, menunggu kartu lewat. Waktunya hanya berjalan selama terlihat. Pertama kali horde menempel di perangkat ini, "Horde menempel. Tersandung sekarang berarti mati." tampil sekali selama 3,5 dtk, mendahului antrean, dan hilang bila horde sudah mundur.
- **Kalimat bab:** nama dan kalimat cerita tiap bab, dua baris di tempat penjelasan tetapi lebih tinggi, di atas benda terjauh di jalan. Tampil 2,2 dtk di awal tiap run, sejak 0,25 dtk, dan di tiap bab baru, sesudah lembarnya dibalik. Selalu mengalah: penjelasan apa pun tampil lebih dulu, jadi pada kunjungan pertama ke bab beraturan ia baru mulai 2,8 dtk sesudah pintu. Tulisan pelajaran menghapusnya, jadi pemain baru melihatnya 1,75 dtk. Kartu dan pintu berikutnya juga menghapusnya.
- **Layar judul:** halaman pertama buku. Dunianya terlihat penuh, pemain berdiri di jalan, dan DEADLANE berupa huruf kertas di depan bulan dengan satu huruf dicoret. Di bawahnya "Find the last page before the ink finds you." dan satu baris petunjuk sesuai alatnya: "Geser untuk pindah jalur, lompat, dan slide." di layar sentuh, "Panah atau WASD untuk pindah jalur, lompat, dan slide." di desktop. Tombol "Lari" berupa pita merah. Lari langsung mulai; hurufnya rebah sambil jalan.
- **Layar hasil:** buku yang tertutup. Label krem di sampulnya memuat "Tamat", gambar pemain yang dicoret, "They almost remembered who they were.", koin, rekor, Bab dan halaman, Edisi, lama run, rantai terpanjang, deretan ikon pintu, dan tombol "Edisi sama". Opsi tenang ada di bawah label. Syal yang terjepit adalah tombol "Lari lagi", terlihat sedikitnya 64 px. Muat tanpa menggulir pada 320x568 dengan 13 pintu; judul di sampul hilang pada tinggi sampai 600 px, potret pada tinggi sampai 500 px. Bukunya digambar sekali di balik layar judul, karena penggambaran pertama bisa menahan Chrome sampai 1 dtk.
- **Titik bayar:** garis terang melintang di tiga jalur. HUD menulis apa yang menunggu (`Di ujung: +30`), lalu hitungannya di samping angka koin (`+30 ×4 = 120`) dengan suara.
- **Harta berisik:** saat horde benar-benar naik, horde menyerbu mendekat dan HUD menulis pengali barunya.
- **HUD:** koin, pengali, Bab dan Halaman, ikon relic. Tingkat horde juga ditulis sebagai angka pengali, tidak hanya warna. "Rantai N" menggantikan tulisan jarak horde selama `chain` lebih dari 0.
- **Warna:** satu warna khusus bahaya (belang merah-krem), satu warna khusus koin (kuning). Palet tempat ada di ART.md.
- **Aksesibilitas:** opsi tanpa guncangan dan kilat (juga tanpa jeda dan sentakan saat menghantam; dunia tidak pernah rebah atau berdiri, tanpa lembar bab, halaman tidak terangkat, tanpa sergapan dan sampul berayun; buku tertutup memudar masuk sejak saat mati), ikon pintu berbeda bentuk, permainan terbaca tanpa suara.
- **Pause:** otomatis saat tab tersembunyi atau jendela kehilangan fokus, hitung mundur 3 dtk saat kembali, tanpa lonjakan waktu. Sama juga saat ponsel mendatar atau gambar WebGL hilang; ketukan tidak melanjutkan run sebelum run bisa dilihat lagi.
- **Posisi ponsel:** ponsel mendatar (tinggi ≤500 px, layar sentuh) menampilkan "Putar ponsel ke posisi tegak" di semua fase. Tablet dan desktop boleh mendatar; usapan diterima di seluruh jendela.

## Teknis

- TypeScript, Three.js, Vite. Tanpa physics engine dan tanpa server.
- Simulasi langkah tetap 1/60 dtk, terpisah dari rendering, input, dan penyimpanan.
- Simpan di `localStorage` hanya skor terbaik (`deadlane.best`), sudah pernah menghantam (`deadlane.smashed`), sudah membaca penjelasan horde menempel (`deadlane.cling`), opsi tenang (`deadlane.calm`, ditulis saat pemain mengubahnya; tanpa itu ikut `prefers-reduced-motion`), dan koin run yang halamannya tersembunyi atau ditutup (`deadlane.cut`). Koin itu menjadi rekor saat game dibuka lagi jika lebih besar, lalu kuncinya dihapus; jika run berlanjut sampai mati, hanya hasil akhirnya yang berlaku. Skor yang bukan bilangan bulat aman atau negatif dianggap 0. Bila penyimpanan diblokir, rekor dan pelajaran tetap diingat selama halaman terbuka.
- `src/view.ts` menggambar satu keadaan simulasi; `src/gaya/` berisi bentuk, bahan, dan tempat. Simulasi tidak tahu soal gambar. Tempat baru = satu berkas seperti `bab1.ts` yang ditambahkan ke daftar `TEMPAT`. Gambar berurutan momen tertangkap: `node tools/tertangkap-lembar.mjs` sesudah build ke `dist-dev`. `src/bab.ts` berisi nama, urutan, kalimat cerita, penjelasan, dan pola kejadian tiap bab; angkanya di `tuning.ts`. Gambar berurutan tiap aturan: `node --experimental-strip-types tools/bab-lembar.mjs` sesudah build ke `dist-dev`.
- Huruf judul dan angka: Bagel Fat One (OFL), disimpan di `public/huruf` bersama lisensinya.
- Anggaran: ≤60 draw call, ≤50 ribu segitiga, DPR maksimum 1,5, target 30 FPS stabil di Android RAM 2–4 GB. Belum diukur.

## Uji keseimbangan teoretis

**Tabel di bagian ini untuk v0.2.1.** `tools/sim-doors.mjs` belum mengenal zombie, rantai, perisai, R13, dan tempo v0.3.

`node tools/sim-doors.mjs` mencari strategi pilihan pintu terbaik untuk tiga tingkat kemampuan, lalu mengukurnya ulang pada 1.000 seed lain. `miss` adalah peluang tersandung per baris berisi rintangan di lantai 1.

| Pemain (`miss`) | Koin terbaik | Menit median | Pilihan Aman/Harta/Terkutuk | Pintu sama beruntun |
|---|---|---|---|---|
| Mahir (1%) | 3.163 | 3,3 | 21/37/42% | 16% |
| Menengah (3%) | 1.373 | 2,2 | 24/27/49% | 21% |
| Pemula (6%) | 666 | 1,5 | 25/24/50% | 25% |

- Tidak ada pintu yang bisa diabaikan tanpa rugi: tanpa salah satu jenis, hasilnya 41–93% dari strategi terbaik. Aman paling mudah diabaikan (79–93%).
- Tidak ada pintu yang cukup sendirian: memilih satu jenis terus hanya memberi 13–33%.
- Batas model: porsi koin terambil dan pengaruh Gelap dicocokkan dengan bot; pengaruh Jantung Takut dan tarikan Sepatu Licin masih tebakan. Pemain manusia tidak menghitung seperti ini.
- Risiko yang terlihat: durasi median pemain menengah 2,2 menit, di bawah target 3–6 menit. Ukur di playtest sebelum mengubah angka.

## Spesifikasi greybox (CP2)

**Wajib:** kotak dan warna polos, R1–R14, 10 chunk, 3 pintu dengan hadiah, 4 relic, horde 3 tingkat, seed, ulang, sentuh dan keyboard, catatan pilihan pintu per run.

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
| T7 (pintu) | `hordeLevel` 0 dan 2 | Masuk pintu Aman; masuk Terkutuk | Aman: 0 dan 1. Terkutuk: tetap |
| T8 (R8) | Lantai 1, 5, 8 | Hitung `gap` | 0,9, 0,6, 0,6 |
| T9 (R9) | 20 kali ulang | Bandingkan jumlah listener dan objek | Tidak bertambah |
| T10 (R10) | 1.000 seed × kombinasi relic | Pemeriksa jalur dan bot sempurna, termasuk ruangan pembuka | 0 rangkaian mustahil, 0 tersandung, 100% zombie dihantam |
| T11 | Seed dan input sama | Jalankan pada 30/60/120 Hz | Skor dan waktu mati sama |
| T12 | Sedang lari | Sembunyikan tab 10 dtk | Waktu simulasi tidak maju |
| T13 (relic) | Tiap relic | Picu untung dan harganya | Sesuai tabel relic |
| T14 (hadiah) | Run baru | Pilih Harta tiga kali, lalu Aman, lalu Terkutuk; capai titik bayar atau mati lebih dulu | Terkutuk 45, tetap 45 setelah Aman, lalu 0. Hadiah 30 pada ×4 = 120, dengan Kantong Bocor 240. Mati: 0. Run baru: 0 |
| T15 (Harta) | `hordeLevel` 0, 1, 2 | Masuk pintu Harta | 1, 2, 2. Umpan Daging utuh, koin tidak jatuh |
| T16 (R10) | Zombie di jalur pemain | Lompat; slide; berdiri | Dihantam; dihantam; `hordeLevel` +1 |
| T17 (R11) | `chain` 0 | Hantam 12 zombie, capai titik bayar atau mati lebih dulu | Nilai 1, 2, …, 10, 10, 10, dibayar × pengali sekali. Mati: 0 |
| T18 (R11) | `chain` >0 | Lewatkan zombie; tersandung; Aman, Harta, Terkutuk, lantai baru | 0; 0; tetap |
| T19 (R12) | `hordeLevel` 2, Kantong Bocor dan Umpan Daging | Rantai 20, tersandung, tersandung lagi | Satu perisai; horde tetap 2, koin dan umpan utuh, kebal 1,0 dtk; lalu mati |
| T20 (R13) | Lantai 2, 3, 4 dan tiap tingkat horde, dengan dan tanpa Jantung Takut | Baca kartu, masuk tiap pintu | Masuk lantai 3: tetap. Masuk lantai 4 dan 5: +1. Teks kartu sama dengan yang terjadi |
| T21 (jeda) | Satu hantaman | Ukur jam dinding dan simulasi | Tertinggal 50 ms; opsi tenang 0 ms dan kamera diam |
| T22 (R14) | 200 seed, dengan dan tanpa pelajaran | Bandingkan baris pelajaran, ruangan pertama, dan tiga ruangan sesudahnya | Tiga zombie pada 3 dtk, baris pertama 1,5 dtk sesudahnya, tulisan pada 2 dtk, berhenti pada 2,65 dtk. Ruangan, pintu, dan zombie sama |
| T23 (R14) | Pelajaran, dari tiap jalur | Lompat atau slide pada setiap langkah yang mungkin; diam; terlalu awal | Rantai 1 dan tetap 1, tidak pernah tersandung. Tepat waktu: tanpa jeda. Diam atau terlalu awal: menunggu |
| T25 (Bab 1) | 160 seed × kombinasi relic, bot yang kadang salah | Bandingkan tiap langkah dengan v0.3.1, di Bab 1 dan dengan `?bab=kuburan` sampai lantai 7 | Sama persis |
| T26 (R15–R17) | 1.000 seed per bab; jenis pintu, horde, relic, halaman, dan lantai 2–7 bergiliran | Pemeriksa jalur dan bot sempurna. Lampu: juga bot yang selama gelap hanya tahu letak mata | 0 ruangan mustahil, 0 tersandung, 100% zombie dihantam |
| T27 (urutan bab) | 1.000 seed, enam putaran (Bab 1 sampai 24) | Baca urutannya | Bab 1 selalu Graveyard. Tiap putaran berisi keempat bab, tidak ada yang berturut-turut, sama untuk seed yang sama, dan semua susunan merata |
| T28 (R15–R17) | Tiap `?bab=`, seed dan input sama | 30/60/120 Hz, jeda di tengah kejadian; di browser juga pindah tab, opsi tenang, dan ulang | Hasil sama. `npm run playtest` skenario "bab" |
| T24 (R14, browser) | 390x844 dan 320x568, sentuhan dan jam asli | Diam 5 dtk, terlalu awal, slide, pindah jalur, ulang, muat ulang, `?baru`, `?seed=5`, jeda, pindah tab, penyimpanan diblokir | `npm run playtest` skenario "pelajaran", 0 galat console |

**Contoh gagal lalu ulang:** ruangan Aman → Harta, horde naik (tingkat 1) → Terkutuk +15, tersandung dalam gelap (tingkat 2) → tergoda Harta ×4, tersandung sebelum titik bayar, hadiah hangus, mati → ketuk → lari lagi.

**Lulus ke CP3 jika**, dengan minimal 3 penguji dan 5 run masing-masing:

- tidak ada jenis pintu yang dipilih lebih dari 60% atau kurang dari 15%;
- minimal 2 dari 3 penguji mengulang tanpa diminta;
- penguji bisa menjelaskan sendiri mengapa mereka mati.

Jika gagal, perbaiki mekanik inti. Jangan menambah konten.

## Ditunda

Toko, upgrade permanen, boss, senjata, skin, iklan, kutukan kedua, PWA, APK. Dibahas lagi setelah CP3 lulus.

## Belum diputuskan

- Judul final. `Deadlane` belum diperiksa terhadap merek dan game lain.
- Perangkat Android fisik untuk pengujian.
