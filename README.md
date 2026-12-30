# Sistem SPP & Keuangan — MI Muhammadiyah Basin (Terakreditasi A)

Aplikasi web modern berbasis gradasi biru-ungu untuk pengelolaan SPP, tagihan kegiatan & cicilan, pembayaran online (QRIS & Virtual Account), pencatatan transfer & tunai Tata Usaha, kuitansi otomatis, serta laporan tunggakan per kelas di **MI Muhammadiyah Basin**.

🌐 **Live URL:** https://spp-mi-muhammadiyah-basin-712710001064.asia-east1.run.app

## Fitur Utama

- **Dashboard Tagihan & Pembayaran (TU / Bendahara):**
  - Kartu ringkasan **SPP Terkumpul** dengan persentase progres dan target bulanan.
  - 4 kartu indikator cepat: *SPP belum dibayar*, *Orang tua lewat jatuh tempo*, *Pembayaran masuk hari ini*, dan *Bukti transfer perlu dicek*.
  - Panel **Tagihan Bulan Depan** dengan penjadwalan terbit otomatis, opsi *Lewati bulan ini*, dan penerbitan massal 1 klik.
  - 6 tab lengkap: **Tagihan**, **Pembayaran**, **Tunggakan**, **Jenis & tarif**, **Aturan bayar**, dan **Laporan**.
- **Pembayaran Multi-Kanal (Uang Sekolah Milik Sekolah):**
  - **QRIS & Virtual Account:** otomatis tercatat lunas tanpa pengecekan manual dan langsung menerbitkan kuitansi.
  - **Transfer Bank & Tunai Loket TU:** bukti transfer masuk ke antrean verifikasi TU (*Setujui & Kirim Kuitansi* / *Tolak*), sementara tunai dicatat di buku kas yang sama.
- **Kuitansi Otomatis:** Kuitansi resmi berlogo MI Muhammadiyah Basin siap cetak/simpan PDF serta salin ringkasan untuk WhatsApp orang tua.
- **Biaya Kegiatan & Cicilan:** Mendukung tagihan karyawisata, buku/LKS, seragam, dan iuran kegiatan dengan pembayaran cicilan bertahap.
- **Tunggakan per Kelas (Kelas 1–6):** Ringkasan nominal tunggakan per kelas beserta tombol pengingat WhatsApp resmi.
- **Portal Orang Tua & Ringkasan Kepala Sekolah / Yayasan:** Tampilan khusus orang tua (cek tagihan anak, bayar dari HP, unduh kuitansi) dan laporan eksekutif bulanan + ekspor CSV.
- **Identitas & Logo Sekolah:** Menampilkan logo resmi MI Muhammadiyah Basin (*Terakreditasi A*) dengan opsi unggah logo kustom melalui menu *Logo & Aturan Bayar*.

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

## Struktur Utama

- `src/App.tsx` — Shell aplikasi, dashboard TU, manajemen siswa, sinkronisasi data real-time, dan autentikasi Google Sign-In.
- `src/components/SchoolLogo.tsx` — Komponen logo resmi MI Muhammadiyah Basin (`public/logo-mim-basin.png`).
- `src/components/PaymentModal.tsx` — Modal pembayaran QRIS, Virtual Account, Transfer Bank, Tunai, dan Cicilan.
- `src/components/ReceiptModal.tsx` — Kuitansi resmi otomatis siap cetak/PDF & salin WhatsApp.
- `src/components/ParentPortalView.tsx` — Portal Orang Tua / Wali Murid.
- `src/components/PrincipalView.tsx` — Laporan eksekutif Kepala Sekolah & Yayasan + ekspor CSV.
- `src/styles/app.css` — Sistem desain UI/UX modern bertema gradasi biru-ungu.
- `firestore.rules` & `firebase-blueprint.json` — Model data dan aturan keamanan akses data sekolah.
- `server.js` — Server Express untuk menyajikan hasil build produksi.
