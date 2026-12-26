# OtoLens • versi 5

Proyek pemindai mobil dan motor untuk web, iPhone, dan iPad. Aplikasi mengenali kendaraan dari foto, video, atau kamera, lalu membaca estimasi harga dari katalog lokal. Halaman **Katalog**, **Banding** dan **Riwayat** bisa dipakai tanpa kamera. Aplikasi tidak membutuhkan API Claude atau biaya per pemindaian.

## Baru di versi 5

- **Pengenal baru.** CLIP ViT-B/32 diganti OpenCLIP ViT-B/16. Pada 13 potongan gambar kendaraan, tebakan teratas benar naik dari 3 menjadi 11. Sampelnya kecil dan sebagian dipakai saat menyetel, jadi angka di jalan bisa lebih rendah.
- **Semua 234 model di katalog ikut dikenali**, termasuk Hyundai Stargazer, Santa Fe, Palisade, Tucson, Staria, Kona Electric dan Ioniq 6. Bawaannya hanya menilai model yang dijual di Indonesia.
- Bila dugaan lemah, aplikasi menampilkan merek dan tiga pilihan, bukan satu nama yang dipaksakan.
- Koreksi Anda diingat di perangkat dan membantu pindaian berikutnya. Yang disimpan ciri gambar, bukan foto.
- Pasar harga tidak lagi memengaruhi dugaan. Bila pasar bukan Indonesia, ada catatan dan tombol untuk kembali.
- Label harga tembus pandang, tidak meluber, dan lebih ringkas saat banyak kendaraan di layar kecil.
- 44 model tambahan dan 44 acuan harga bekas baru. 22 model belum punya acuan dan tampil kosong.

Riwayat dan pilihan dari versi 3 dan 4 tetap terbaca. Bila Anda memakai mode offline, simpan ulang model kamera dari Pengaturan karena berkas pengenalnya baru.

## Mulai di Claude Code

Klon repo ini, lalu buka foldernya di Claude Code. Gunakan pesan berikut.

```sh
git clone https://github.com/Malegiw/otolens-by-ymd
```

> Baca CLAUDE.md dan README.md. Jalankan npm test dan npm run dev, lalu tunjukkan pratinjau OtoLens. Periksa alur kamera, pilihan motor dan mobil, harga Rp dan USD, pilihan tahun serta mode offline. Pertahankan pemrosesan lokal tanpa API berbayar. Laporkan dulu hasil uji dan bagian yang perlu diperbaiki.

Setelah `npm test` lolos, commit dan push ke `main`. Bila GitHub Pages aktif, versi baru terbit sendiri dalam beberapa menit.

## Jalankan di komputer

Gunakan Node.js 22 atau lebih baru. Buka terminal di folder proyek, lalu jalankan perintah berikut.

```sh
npm test
npm run dev
```

Buka [OtoLens lokal](http://127.0.0.1:4173/) di komputer yang sama. Hentikan server dengan Ctrl+C. Untuk pratinjau web tidak perlu memasang dependensi iOS. Membuka berkas HTML langsung dari folder akan menghambat pemuatan data dan model.

## Pasang dari web di iPhone atau iPad

1. Aktifkan GitHub Pages sekali saja. Di repo ini buka **Settings → Pages**, pilih **Deploy from a branch**, cabang `main`, folder `/docs`, lalu simpan. Alamatnya https://malegiw.github.io/otolens-by-ymd/. Pages di repo privat memerlukan paket GitHub berbayar, dan situsnya tetap bisa dibuka siapa saja yang punya alamatnya.
2. Buka alamat HTTPS yang dihasilkan di Safari. Tekan **Bagikan → Tambahkan ke Layar Utama**. Aktifkan **Buka sebagai App Web** bila tersedia lalu tekan **Tambah**. Lakukan di masing-masing perangkat.
3. Buka dari ikon yang baru. Sambil terhubung ke Wi-Fi, pilih **Pengaturan → Simpan untuk offline**. Pilih **Simpan katalog offline** untuk pencarian manual atau **Simpan katalog + model kamera** untuk pemindaian. Model kamera berukuran sekitar 106 MB.
4. Tunggu konfirmasi, tutup aplikasi dan uji ulang dalam mode pesawat. Cache bisa dibersihkan oleh sistem. Kurs otomatis dan tautan sumber membutuhkan jaringan. Kurs Rp/USD juga bisa diatur manual.

## Buka proyek iOS di Mac

Paket menyertakan proyek Capacitor 8 dengan Swift Package Manager. Target proyek adalah iOS dan iPadOS 17 ke atas. Siapkan Xcode 26 atau lebih baru dan Node.js 22 atau lebih baru. Dari folder repo jalankan perintah berikut.

```sh
npm ci
npm run ios
```

Perintah kedua menguji berkas, menyalin aplikasi beserta model ke proyek iOS, menyesuaikan pemuatan berkas untuk WebKit, dan membuka Xcode. Tunggu resolusi paket Swift. Di target **App → Signing & Capabilities**, pilih Team Anda serta Bundle Identifier unik. Samakan `appId` di `capacitor.config.json` bila mengubahnya. Pilih perangkat Anda, lalu tekan **Run**. Gunakan **npm run ios:sync** sesudah mengubah kode web. Hasil salinan otomatis di `ios/App/App/public` akan ditimpa.

Proyek belum ditandatangani atau diuji di perangkat Apple fisik. Repo berisi kode dan aset pengembangan. Sertifikat dan berkas IPA tidak disertakan.

## Memahami hasil

- **Mode contoh** menampilkan label yang sudah disiapkan. Untuk benar-benar menguji pengenal, buka **Pengaturan → Tentang OtoLens → Pindai ulang foto contoh dengan AI**.
- Saat kamera aktif, label menunjukkan dugaan merek dan tipe, tahun acuan, serta kisaran harga jika ada. Ketuk label untuk memperbaiki model atau pilih tahun lalu tekan **Gunakan tahun ini**. Tahun produksi asli perlu dikonfirmasi. Pengenal bisa keliru.
- Data tanggal 24 sampai 26 Desember 2026. Harga bekas berasal dari iklan dan pantauan media, sebagian satu rentang untuk dua sampai tiga tahun produksi, dan belum diverifikasi satu per satu. Harga baru berasal dari daftar dealer, situs merek dan media dengan tanggal berbeda, terlihat di bagian **Sumber**. Harga tidak diperbarui otomatis. Kolom kosong berarti belum ada acuan.
- Simulasi cicilan memakai bunga flat. Angka 6% hanya contoh dan belum termasuk asuransi, provisi dan biaya admin.
- Media dianalisis di perangkat. Riwayat dan pilihan pengguna disimpan secara lokal. Repo tidak memuat riwayat pribadi, kamera, kunci API, akun, atau konfigurasi hosting pribadi Anda.
- Gunakan pemindai saat berhenti atau sebagai penumpang.

## Rujukan teknis

[GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Safari untuk iPhone](https://support.apple.com/guide/iphone/iphea86e5236/ios) · [Safari untuk iPad](https://support.apple.com/guide/ipad/ipad8f1f7a29/ipados) · [Capacitor dan iOS](https://capacitorjs.com/docs/v8/ios) · [Penandatanganan Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/)
