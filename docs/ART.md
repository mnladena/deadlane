# Deadlane, aturan gambar

**Cerita.** The Last Page, lengkapnya di [GDD.md](GDD.md). Dunia adalah buku pop-up yang halaman terakhirnya tidak pernah selesai. Zombie adalah The Crossed, penduduk yang kehilangan wajah, nama, dan ingatan; silang di kepala mereka tandanya. Pemain adalah Finn, The Bookmark, dengan syal merah panjang. Lantai = Bab, ruangan = Halaman, seed = Edisi. Tertangkap berarti The Crossed menutup bukunya bersama Finn; syalnya keluar dari bawah buku. Dunianya tanpa unsur Indonesia.

## Palet

| Peran | Hex | Dipakai untuk |
|---|---|---|
| Bahaya | `d63c37` + `f7d6b4` | Belang merah-krem, **hanya** rintangan |
| Hadiah | `ffc93a` | **Hanya** koin, titik bayar, dan Harta |
| Pemain | `5aa3d6` `3f86bb`, syal `e04a45` | Biru cerah tidak dipakai latar; pita tombol sewarna syal |
| Zombie | kulit `aaab66`, rambut `83813f`, baju `5f9a9c` atau `251f3b` | Baju tidak ungu, supaya lepas dari jalan |
| Pintu | `63d598` `ffc93a` `c79bff` | Aman, Harta, Terkutuk |
| Kertas dan tinta | `f3dfbd` `fbe9d3`, `4a2740` `3c2149` | Lembar, tulisan, kartu |
| **The Forgotten Graveyard:** jalan, garis | `6c3c6d`, `e9c3b4` | |
| Tanah, semak | `2d2d42`, `55786f` `3d5c63` `2c4553` | Semak: belakang paling muda |
| Pohon, sisi terang | `35202f`, `c9713f` | |
| Nisan, pagar | `a58597`, `3a2233` | |
| Langit, bulan | `6d4391` ke `c878a8`, `fddcae` | |
| Kabut terang, gelap | `4c3566`, `120f26` | |

### Tiga bab berikutnya (usulan, belum dinilai pemilik)

| Bab | Jalan, garis | Suasana |
|---|---|---|
| Midnight Carnival | `2b2a4f`, `b9c7dd` | Biru malam, bianglala, lampu bohlam jingga muda, tenda belang hijau kebiruan dan krem |
| The Silent Academy | `2c4038`, `e6eee0` | Jalannya papan tulis, garisnya kapur, menara jam, langit hijau pucat |
| Hollow Village | belum diusulkan | Rumah kosong di tengah salju. Jalannya tetap gelap, bayangannya harus tetap terbaca |

Belang merah-krem tetap hanya rintangan dan kuning tetap hanya koin. Semua tokoh setinggi zombie sekarang. Bentuk sementara untuk Hollow Village: bayangan orang `211933` dengan tepi pucat `a99fc0`, bawahnya sobek dan lengannya menggapai.

Tempat baru mengganti baris Bab 1 saja. Jalannya harus tetap gelap: rintangan berbeda terang sedikitnya 15 (L*) dari sekitarnya.

## Bentuk dan tepi kertas

- Semua benda adalah kertas tebal yang dipotong dan dilipat: bidang datar, sedikit sudut, tanpa permukaan bulat halus. Tepi yang terpotong 1,1 sampai 1,3 kali lebih terang daripada bidangnya. Kain dan rambut berujung sobek.
- Rumpun dibuat dari 2 atau 3 lembar bertumpuk. Butiran kertas dari satu tekstur abu-abu 256², tanpa gambar lain.
- Benda latar punya engsel di kakinya (`engsel`) supaya bisa rebah dan berdiri.
- Tanah dan benda di luar 2,6 m dari tengah terangkat sampai 24 derajat saat horde menempel, dan hampir tegak saat buku menutup. Benda di atasnya hanya condong 0,45 dari sudut itu selama dikejar, supaya lentera dan dahan tidak masuk ke jalur. Tempat baru harus lulus `test/halaman.test.ts`.
- Buku tertutup: sampul `6c3c6d` dengan punggung `4a2446` di kiri dan jahitan putus-putus, tepi kertas krem di kanan dan bawah, label `f8ead0`, latar ungu gelap. Coretan tinta `c2202f`, tebal dan berserabut.
- Tanpa salib, darah, atau tokoh yang meniru game lain. Nisan memakai bulan, bintang, tengkorak, atau retak.

## Cahaya

- Dipanggang ke warna vertex, tanpa lampu, bayangan, atau efek layar. Bulan dari ujung jalan: atas dan belakang benda hangat, sisi samping teduh, kaki lebih gelap.
- Lilin dan lentera menghangatkan benda dalam jangkauannya (`api` di `Kriya`) dan memberi genangan jingga di tanah. Cahayanya tidak mengenai jalan.
- Kabut menelan latar lebih cepat daripada benda di jalan. Ruangan gelap: lentera padam, lilin tetap menyala, koin dan mata terlihat.

## Huruf

Bagel Fat One (OFL, `public/huruf`) untuk judul, angka besar, kartu, dan tombol utama. Teks kecil memakai huruf sistem, sedikitnya 11 px. Panah ke bawah di syal adalah `↑` yang diputar. Berkasnya hanya berisi A–Z, a–z, 0–9, dan `× · ↑ + − = : . , ! ? /`.

## Ukuran (1 = 1 meter)

Jalur 1,6, jalan 4,8. Pemain 1,75 tinggi, zombie 1,75 dengan lengan di dalam jalurnya. Rintangan: rendah 0,6; tinggi menggantung dari 1,2; dinding 2,6. Koin 0,35 dengan sinar sampai jari-jari 0,55. Pagar di 2,8 dari tengah, nisan 1,3 sampai 1,7, pohon sampai 10. Yang melintang di atas jalan lebih tinggi dari 5,5. Horde menempel: kepala paling tinggi setinggi lutut pemain.

## Batas beban

60 draw call, 50.000 segitiga, 1 tekstur, DPR 1,5. Satu ruas 10 m paling banyak 3.400 segitiga (tujuh ruas tergambar sekaligus). Unduhan paling banyak 300 KB gzip tanpa three.js, huruf 40 KB. Beban paling banyak 1,1 kali gaya obor lama.
