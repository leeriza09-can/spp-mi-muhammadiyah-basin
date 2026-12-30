# Sistem SPP & Keuangan — MI Muhammadiyah Basin (Terakreditasi A)

Aplikasi web modern berbasis gradasi biru-ungu untuk pengelolaan SPP, loket pembayaran tunai & cetak kuitansi otomatis, tagihan kegiatan & cicilan, pembayaran online (QRIS & Virtual Account), verifikasi transfer TU, Portal Orang Tua berbasis Nama Siswa & NIS, serta laporan tunggakan per kelas di **MI Muhammadiyah Basin**.

🌐 **Live URL:** https://spp-mi-muhammadiyah-basin-712710001064.asia-east1.run.app

## Fitur Utama

- **Dashboard Tagihan & Pembayaran (TU / Bendahara):**
  - Kartu ringkasan **SPP Terkumpul** dengan persentase progres dan target bulanan.
  - 4 kartu indikator cepat: *SPP belum dibayar*, *Orang tua lewat jatuh tempo*, *Pembayaran masuk hari ini*, dan *Bukti transfer perlu dicek*.
  - Panel **Tagihan Bulan Depan** dengan penjadwalan terbit otomatis, opsi *Lewati bulan ini*, dan penerbitan massal 1 klik.
  - 6 tab lengkap: **Tagihan**, **Pembayaran**, **Tunggakan**, **Jenis & tarif**, **Aturan bayar**, dan **Laporan**.
- **Menu Pembayaran Tunai & Cetak Kuitansi Langsung (`Pembayaran Tunai`):**
  - Pencarian siswa berdasarkan nama, NIS, atau kelas.
  - Kalkulator uang diterima & kembalian otomatis untuk loket TU.
  - Begitu pembayaran tunai disimpan, kuitansi resmi berlogo MI Muhammadiyah Basin langsung terbuka dan memicu dialog cetak otomatis (*Cetak / Simpan PDF*), ditambah riwayat cetak ulang cepat.
- **Portal Orang Tua (Masuk dengan Nama Siswa & NIS):**
  - Orang tua masuk menggunakan **Nama Siswa** dan **NIS** untuk melihat tagihan anak, membayar melalui QRIS/VA/Transfer, dan mengunduh/mencetak kuitansi.
  - Contoh akun uji coba bawaan:
    - `Ahmad Fauzan Pratama` — NIS: `20260101` (Kelas 1A)
    - `Khadijah Azzahra` — NIS: `20250203` (Kelas 2B)
    - `Hamzah Abdurrahman` — NIS: `20240303` (Kelas 3B)
- **Akses Administrasi TU & Kepala Sekolah:**
  - Menggunakan **Masuk dengan Google (Firebase Authentication)** yang aman tanpa kata sandi hardcoded di sisi klien, sehingga seluruh data tagihan, kas tunai, dan kuitansi tersimpan aman ke cloud secara real-time.
- **Identitas & Logo Sekolah:**
  - Menampilkan logo resmi **MI Muhammadiyah Basin (Terakreditasi A)** (`public/logo-mim-basin.png`) pada seluruh halaman & kuitansi, dengan opsi unggah ganti logo di menu *Logo & Aturan Bayar*.

## Menjalankan Secara Lokal

```bash
bun install
bun run build
npm start
```

Atau mode pengembangan Vite:

```bash
bun run dev
```
