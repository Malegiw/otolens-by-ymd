# Panduan pengembangan OtoLens

Bahasa antarmuka dan komunikasi adalah bahasa Indonesia. Pengguna ingin mengarahkan kamera ke mobil atau motor, lalu melihat nama, tahun acuan dan estimasi harga tanpa berlangganan layanan pengenalan. Pertahankan katalog manual dan pemrosesan di perangkat.

## Peta proyek

- `docs/` memuat aplikasi web OtoLens versi 5 per 26 Desember 2026. Tidak perlu bundler. Folder ini juga menjadi sumber untuk pembungkus iPhone dan iPad.
- `docs/index.html`, `style.css` dan `icons.js` mengatur tampilan. `docs/app.js` menangani kamera, unggahan, label, pengaturan, kurs dan riwayat. `ui.js` berisi dialog, toast, grafik rentang dan kolom uang.
- `docs/data.js` memuat semua JSON, menghitung acuan, kurs dan format angka. Urutan harga di `refFor`: harga yang diisi pengguna, `years.json`, tahun acuan di `cars.json` atau `motor.json`, lalu harga baru untuk tahun 2026.
- `docs/katalog.js` halaman katalog, `detail.js` panel kendaraan, `banding.js` halaman banding, `bagikan.js` gambar, CSV dan cadangan, `parkir.js` figur keadaan kosong di atas kernel `hairline.js`.
- `docs/vision.js` menjalankan YOLOX Nano dan OpenCLIP ViT-B/16 dalam Web Worker melalui ONNX Runtime Web. Model, bobot klasifikasi, dan font tersedia di `docs/assets/`. Ikuti lisensi di `docs/licenses/` dan `ios/LICENSE-Capacitor.txt`. Berkas biner tidak perlu dibaca sebagai teks.
- `docs/assets/kenal.bin` berisi satu baris per model, 512 angka dan satu bobot, dengan urutan `cars.json`, `motor.json`, lalu `katalog.json`. Urutan `cars.json` dan `motor.json` juga dipakai riwayat, jadi jangan menambah atau mengurutkan ulang isinya. Sesudah menambah model di akhir `katalog.json`, jalankan `tools/pengenal/buat.py` supaya model itu ikut dikenali. Tidak perlu foto latih.
- `docs/belajar.js` menyimpan koreksi pengguna di `oto1.learn`, 512 byte per contoh. `candidates()` di app.js menentukan model yang dinilai. Pasar harga tidak boleh memengaruhi dugaan.
- `tools/pengenal/bobot.json` memuat tingkat kelaziman di jalan Indonesia (perkiraan) dan koreksi untuk nama yang terlalu sering muncul. Uji dengan foto nyata sebelum mengubahnya.
- `docs/katalog.json` memuat model tambahan. Nomornya mulai dari 1000 (`EXTRA` di data.js) dan tersimpan di riwayat, jadi tambahkan hanya di akhir berkas.
- `docs/baru.json` memuat harga baru OTR per nama model, dengan sumber, bulan data (`asOf`), tanggal akses dan wilayah. `from: true` berarti hanya harga mulai yang diketahui.
- `docs/years.json` memuat acuan tambahan dengan kombinasi unik nama, pasar dan tahun. Fungsi refFor memprioritaskan baris tersebut. Tambah tahun untuk model yang sudah ada di sini, lengkap dengan sumber, tanggal, satuan harga pasar dan dasar estimasi. Jangan mengarang harga untuk data kosong. Model tanpa acuan harga boleh ada, tampil sebagai belum ada harga.
- `data/` berisi salinan CSV Indonesia untuk audit. Aplikasi membaca JSON. Setelah mengubah harga, jalankan `npm run csv`. Harga sumber untuk pasar id, us dan my masing-masing dalam IDR, USD dan MYR. Konversi ke IDR atau USD terjadi saat ditampilkan.
- `docs/sw.js` menangani penyimpanan offline atas pilihan pengguna. Saat menambah berkas, masukkan ke daftar `core` atau `vision`. Bila versi cache naik, pindahkan isi `vision` dari cache lama seperti di `migrate`. Jaga pemisahan antara data aplikasi, foto pribadi dan kredensial.
- `capacitor.config.json`, `ios/`, `tools/prepare-ios.mjs` serta `tools/ios.css` adalah pendamping untuk iOS. Skrip menyesuaikan salinan web yang dihasilkan oleh Capacitor. Saat mengubah bootstrap worker atau menu offline, periksa juga pencocokan teks di skrip tersebut.
- `npm test` menguji struktur data, ukuran dan kesesuaian bobot, aset, sintaks, cache dan konfigurasi. `npm run dev` menjalankan server lokal. Dengan FFmpeg di PATH, `node tools/scan.mjs` menguji foto campuran memakai model asli di Node. Untuk iOS jalankan `npm ci`, `npm run ios:sync`, lalu `node tools/scan.mjs --ios`. Uji Node tidak menguji izin kamera, WebKit, atau penandatanganan Apple.

## Desain

- Arah: dunia plat nomor, rambu jalan dan lapak mobil bekas. Permukaan netral, satu aksen hijau lensa, dan satu benda terang yaitu label harga berbentuk plat. Di atas foto label itu 56% putih dengan latar kabur, dan di panel detail tetap putih penuh. Pita biru di plat hanya untuk kendaraan listrik.
- Huruf Barlow, angka besar Barlow Semi Condensed. Bobot 400, 500 dan 600.
- Semua warna lewat token di `:root`, untuk tema gelap dan terang. Kontrol setinggi 44px, radius 10px, jarak kelipatan 4px.
- Aksen hanya untuk tindakan utama, pilihan aktif dan satu bar yang penting. Warna label kendaraan hanya untuk titik dan garis penghubung.
- Di bawah 760px navigasi pindah ke bilah tab bawah dan semua dialog menjadi lembar bawah.
- Tanpa emoji, gradien teks, cahaya, huruf kapital berjarak dan tanda pisah panjang. Hormati prefers-reduced-motion.
- Referensi pola: Hallmark, unslop oleh @heydamir, Astryx, Hairline, 21st.dev, Arc, beUI dan bencho.dev.

## Uji saat membuat perubahan

1. Periksa **Semua**, **Mobil**, **Motor**, lalu pemindaian foto contoh dengan AI. Pastikan label tersambung ke kendaraan dan menunjukkan tahun pada layar kecil.
2. Di pasar Indonesia, cari Toyota Avanza, pilih 2023 lalu 2024, dan cek apakah rentang harga mengikuti data. Coba tahun tanpa harga. Pastikan kosong dan tidak memakai harga tahun lain.
3. Ganti mata uang dan pasar secara terpisah. Periksa perubahan manual, jeda kamera, pergantian kamera, riwayat dan penggunaan offline pada iPhone serta iPad bila tersedia.
4. Kunci penyimpanan `oto1.*` dan bentuk riwayat jangan diubah. Pertahankan akses tanpa API berbayar. Harga cukup dicari dari database. Aplikasi hanya membutuhkan model visual untuk pengenalan otomatis. Jangan menyatakan model, varian atau tahun terverifikasi dari satu gambar.
