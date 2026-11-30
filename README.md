# Simulasi Pencarian Jalur Robot Gudang (A* vs BFS) — Dual Synchronous Grids

Aplikasi web statis untuk tugas UAS Kecerdasan Buatan (Kategori B: *Intelligent Search*). Aplikasi ini membandingkan kinerja **A* Search (Heuristik Manhattan Distance)** dan **Breadth-First Search (BFS)** secara berdampingan (*Dual Synchronous Grids*) pada peta gudang diskrit 12x12 untuk navigasi *Autonomous Guided Vehicle* (AGV).

## Identitas & Tautan

- **Nama:** Maulana
- **NIM:** `241011402120`
- **Repository GitHub:** https://github.com/mh912039-arch/uas-ai-241011402120-maulana
- **Live Demo (GitHub Pages):** https://mh912039-arch.github.io/uas-ai-241011402120-maulana/

## Fitur Utama

- **Dual Synchronous Grid 12x12**: Papan A* (kiri) dan BFS (kanan) tersinkronisasi secara langsung ketika mengubah Start (S), Goal (G), atau Dinding Rak.
- **Animasi Gelombang & Pergerakan AGV**: Visualisasi proses eksplorasi node sekaligus pergerakan AGV menyusuri rute terpendek dengan 4 pilihan kecepatan (`Lambat`, `Sedang`, `Cepat`, `Instan`).
- **Drag-to-Draw Dinding**: Tahan klik kiri dan seret mouse pada mode **Dinding Rak** untuk menggambar atau menghapus penghalang secara mulus.
- **Telemetri Aktual `g(n)`, `h(n)`, `f(n)`**: Saat kursor diarahkan ke sel grid, bar telemetri menampilkan koordinat serta nilai aktual `g(n)`, `h(n)`, dan `f(n)` dari `skorNode` hasil komputasi `cariAStar`.
- **Evaluasi Deterministik**: Menghitung status kelengkapan, panjang rute, jumlah node dieksplorasi, rasio penghematan ruang pencarian, dan waktu eksekusi CPU asli (`performance.now()`).

## Struktur File Modular

- `index.html` — Antarmuka konsol Dual Synchronous Grids, toolbar kontrol, telemetri hover, dan tabel perbandingan.
- `ai_engine.js` — Logika murni algoritma AI (`hitungManhattan`, `cariAStar` dengan `skorNode`, dan `cariBFS`) tanpa kode DOM.
- `app.js` — Pengelolaan state grid 12x12, drag-to-draw dinding, animasi AGV, validasi input, dan rendering tabel evaluasi.
- `README.md` — Dokumentasi aplikasi dan daftar skenario uji.

## Cara Menjalankan

1. Buka folder `uas-ai-robot-gudang`.
2. Klik dua kali file `index.html` atau buka melalui browser modern (Chrome, Edge, atau Firefox) dengan koneksi internet untuk memuat Tailwind CSS dan ikon Material Symbols.
3. Pilih skenario uji pada dropdown **SKENARIO** atau ubah peta secara manual, lalu klik **Jalankan Simulasi Ganda (A* & BFS Bersamaan)**.

## Daftar 5 Skenario Uji

| No | Nama Skenario | Konfigurasi Grid | Tujuan Pengujian |
| --- | --- | --- | --- |
| 1 | Ruang Terbuka | Grid 12x12 kosong tanpa dinding, Start `(1, 1)`, Goal `(10, 10)` | Membandingkan efisiensi eksplorasi murni antara arah heuristik A* dengan penyebaran melebar BFS. |
| 2 | Hambatan Tengah / Blok U | Penghalang berbentuk huruf C/U di kolom 3–5 baris 2–9, Start `(5, 1)`, Goal `(5, 10)` | Menguji kemampuan kedua algoritma keluar dari jebakan hambatan tengah dan membandingkan node terjamah. |
| 3 | Labirin Kompleks | Peta lorong gudang 12x12 dengan banyak sekat rak, Start `(1, 1)`, Goal `(10, 10)` | Menguji optimalitas panjang rute yang identik serta efisiensi pemangkasan ruang pencarian oleh A*. |
| 4 | Jalan Buntu Total | Dinding penuh di kolom 6 (baris 0–11), Start `(1, 1)`, Goal `(10, 10)` | Memastikan kedua algoritma mendeteksi kondisi tidak adanya jalur (`Tidak Ditemukan`) tanpa loop tak terbatas. |
| 5 | Uji Validasi Input Kosong | Seluruh sel kosong tanpa posisi Start (S) dan Goal (G) | Menguji pesan validasi error berwarna merah ketika simulasi dijalankan tanpa titik Start atau Goal. |
