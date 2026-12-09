import type { CustomerPoint } from './types';

// Deterministic pseudo-random generator so the sample dataset is stable.
function mulberry32(seed: number): () => number {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NAMA_DEPAN = ['Budi', 'Siti', 'Ahmad', 'Sri', 'Joko', 'Dewi', 'Agus', 'Rina', 'Hendra', 'Wati'];
const NAMA_BELAKANG = ['Santoso', 'Wijaya', 'Pratama', 'Lestari', 'Utomo', 'Handayani', 'Saputra', 'Mulyani'];
const JALAN = ['Jl. Merdeka', 'Jl. Diponegoro', 'Jl. Kartini', 'Jl. Ahmad Yani', 'Jl. Melati', 'Jl. Kenanga', 'Jl. Raya Cibinong', 'Jl. Sukarno Hatta'];
const KOTA = ['Jakarta Timur', 'Bekasi', 'Depok', 'Bogor', 'Tangerang Selatan'];
const TARIF = ['R1/900', 'R1/1300', 'R1/2200', 'B1/13000', 'B2/17000'];
const GARDU_LIST = ['GDM-101', 'GDM-204', 'GDM-315', 'GDM-402', 'GDM-508'];
const RBM_CODES = ['RBM-01A', 'RBM-02B', 'RBM-03C', ''];
const LANGKAH_LIST = ['Normal', 'RBM', 'PDL', ''];
const PETUGAS_LIST = ['Andi Petugas', 'Budi Santosa'];

// Centered around the Jakarta / Bekasi area, scattered across a few kelurahan.
const CENTERS = [
  { lat: -6.2088, lng: 106.8456 },
  { lat: -6.2383, lng: 106.9756 },
  { lat: -6.4025, lng: 106.7942 },
  { lat: -6.1751, lng: 106.8272 },
];

export function generateSampleRows(count = 60): { LATITUDE: number; LONGITUDE: number;[key: string]: string | number }[] {
  const rand = mulberry32(20260101);
  const rows: { LATITUDE: number; LONGITUDE: number;[key: string]: string | number }[] = [];
  for (let i = 0; i < count; i++) {
    const center = CENTERS[i % CENTERS.length];
    const lat = center.lat + (rand() - 0.5) * 0.02;
    const lng = center.lng + (rand() - 0.5) * 0.02;
    const nama = `${NAMA_DEPAN[Math.floor(rand() * NAMA_DEPAN.length)]} ${NAMA_BELAKANG[Math.floor(rand() * NAMA_BELAKANG.length)]}`;
    const daya = [900, 1300, 2200, 3500, 4400][Math.floor(rand() * 5)];
    rows.push({
      NO: i + 1,
      UNITUP: '53150',
      IDPEL: `${3200000000 + Math.floor(rand() * 900000000)}`,
      NOMOR_METER: `${Math.floor(rand() * 90000000000)}`,
      NAMA: nama,
      ALAMAT: `${JALAN[Math.floor(rand() * JALAN.length)]} No.${Math.floor(rand() * 120) + 1}, ${KOTA[Math.floor(rand() * KOTA.length)]}`,
      TRF: TARIF[Math.floor(rand() * TARIF.length)],
      DAYA: `${daya} VA`,
      KDDK: `${Math.floor(rand() * 9000000) + 1000000}`,
      GARDU: GARDU_LIST[Math.floor(rand() * GARDU_LIST.length)],
      LATITUDE: Number(lat.toFixed(6)),
      LONGITUDE: Number(lng.toFixed(6)),
      PETUGAS: PETUGAS_LIST[i % 2],
      'KODE RBM': RBM_CODES[Math.floor(rand() * RBM_CODES.length)],
      PTGS: PETUGAS_LIST[i % 2],
      BLN: 'JAN26',
      HBC: `${Math.floor(rand() * 5)}`,
      LANGKAH: LANGKAH_LIST[Math.floor(rand() * LANGKAH_LIST.length)],
      SISIPAN: '',
    });
  }
  return rows;
}

export async function SAMPLE_DATA(
  fileName: string,
  layerId: string,
  _petugas: string,
  _bln: string,
): Promise<{ points: CustomerPoint[]; skipped: number }> {
  const { parseWorkbookData } = await import('./excel');
  const rows = generateSampleRows(60);

  // Build an xlsx in-memory from the sample rows and reuse the same parser used for real uploads.
  const XLSX = await import('xlsx');
  const worksheet = XLSX.utils.json_to_sheet(rows, {
    // Keep column order stable
    header: [
      'NO', 'UNITUP', 'IDPEL', 'NOMOR_METER', 'NAMA', 'ALAMAT', 'TRF', 'DAYA', 'KDDK', 'GARDU',
      'LATITUDE', 'LONGITUDE', 'PETUGAS', 'KODE RBM', 'PTGS', 'BLN', 'HBC', 'LANGKAH', 'SISIPAN',
    ],
  });
  // Include a couple of rows with bad/missing coordinates to exercise skip logic.
  const bad = ['', '', 'TEST TANPA KOORDINAT', '', 'Pelanggan Tanpa Koordinat', 'Jl. Uji Coba', '', '', '', '', '', '', '', '', '', '', '', '', ''];
  XLSX.utils.sheet_add_aoa(worksheet, [bad, ['', '', '', '', 'Koordinat Nol', 'Jl. Uji Coba', '', '', '', '', 0, 0, '', '', '', '', '', '', '']], { origin: -1 });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const result = parseWorkbookData(buffer, fileName, layerId);
  return { points: result.points, skipped: result.skipped };
}
