# LPB Map — Peta Titik Pelanggan

Aplikasi web (PWA) untuk memetakan titik pelanggan dari file Excel/CSV secara offline-first. Dirancang untuk petugas lapangan agar mudah mencari pelanggan, memfilter berdasarkan RBM/Gardu, dan menavigasi ke lokasi.

## Fitur Utama

- **Upload Excel & CSV (`.xlsx`, `.xls`, `.csv`)**: Bisa lewat tombol upload atau seret & lepas (*drag & drop*) langsung ke layar peta.
- **Penyimpanan Lokal (Offline-First)**: Data tersimpan di IndexedDB browser sehingga tetap bisa dibuka tanpa koneksi internet.
- **Pencarian & Filter Cepat**: Cari berdasarkan nama, IDPEL, nomor meter, alamat, atau KDDK. Filter titik berdasarkan **Kode RBM** dan **Gardu**.
- **Navigasi & Rute**:
  - Lacak posisi GPS saat ini dan aktifkan mode **Ikuti Saya**.
  - Hitung rute kendaraan langsung di peta (OSRM, dengan *fallback* garis lurus saat offline) atau buka langsung di **Google Maps**.
- **Mode Peta & Label**: Beralih antara peta jalan (OpenStreetMap) dan citra satelit (Esri), serta tampilkan/sembunyikan label nama pelanggan (otomatis muncul pada zoom ≥ 16).

## Cara Pakai

1. **Muat Data**: Saat pertama kali dibuka, unggah file Excel/CSV atau klik **Muat Data Contoh** untuk mencoba.
2. **Cari Pelanggan**: Ketik di kolom pencarian atas (atau tekan `/` di keyboard) lalu pilih hasil untuk langsung terbang ke lokasi.
3. **Filter Data**: Klik tombol **Filter** di kanan kolom pencarian untuk menyaring berdasarkan Kode RBM atau Gardu.
4. **Lihat Detail & Rute**: Klik pin di peta untuk membuka detail pelanggan, menyalin koordinat, melihat rute di peta, atau membuka Google Maps.
5. **Kelola Layer**: Klik ikon folder di kanan bawah untuk menyembunyikan, menampilkan, atau menghapus file yang sudah diunggah.

### Pintasan Keyboard

- `/` — Fokus ke kolom pencarian
- `Esc` — Menutup dropdown pencarian, panel filter, daftar file, atau detail pelanggan

## Format Kolom Excel/CSV yang Didukung

Parser membaca kolom secara fleksibel (tidak peka huruf besar/kecil). Kolom koordinat wajib ada (`latitude`/`lat` dan `longitude`/`lng`/`lon`, atau kolom gabungan koordinat). Kolom opsional yang didukung:
`no`, `unitup`, `idpel`, `nomor_meter`, `nama`, `alamat`, `trf`, `daya`, `kddk`, `gardu`, `petugas`, `kode_rbm`, `ptgs`, `bln`, `hbc`, `langkah`, `sisipan`.

## Struktur Kode

```text
src/
├── components/
│   ├── CustomerSheet.tsx    # Bottom sheet detail pelanggan & aksi navigasi
│   ├── FileDrawer.tsx       # Panel samping manajemen layer file
│   ├── MapControls.tsx      # Tombol aksi peta, banner rute, & kontrol GPS
│   ├── OnboardingModal.tsx  # Tampilan awal saat belum ada data
│   └── SearchFilterBar.tsx  # Pencarian cepat & filter RBM/Gardu
├── hooks/
│   ├── useGps.ts            # Pelacakan GPS & mode Ikuti Saya
│   └── useMapData.ts        # State layer, titik, pencarian, filter, & toast
├── lib/
│   ├── excel.ts             # Parser Excel/CSV
│   ├── geo.ts               # Helper koordinat, jarak, ikon pin, & URL peta
│   ├── sampleData.ts        # Data contoh bawaan
│   ├── storage.ts           # Penyimpanan IndexedDB (idb-keyval)
│   └── types.ts             # Definisi tipe TypeScript & palet layer
└── MapPage.tsx              # Orkestrator utama peta Leaflet
```

## Pengembangan

```bash
npm install
npm run dev        # Jalankan server pengembangan
npm run typecheck  # Cek tipe TypeScript
npm run lint       # Jalankan ESLint
npm run build      # Build produksi + PWA
```
