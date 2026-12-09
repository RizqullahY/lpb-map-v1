export interface CustomerPoint {
  id: string;
  layerId: string;
  no?: string;
  unitup?: string;
  idpel?: string;
  nomorMeter?: string;
  nama?: string;
  alamat?: string;
  trf?: string;
  daya?: string;
  kddk?: string;
  gardu?: string;
  latitude: number;
  longitude: number;
  petugas?: string;
  kodeRbm?: string;
  ptgs?: string;
  bln?: string;
  hbc?: string;
  langkah?: string;
  sisipan?: string;
}

export interface ExcelLayer {
  id: string;
  fileName: string;
  uploadedAt: number;
  petugas: string;
  bln: string;
  color: string;
  visible: boolean;
  pointCount: number;
  skippedCount: number;
}

export interface ParseResult {
  points: CustomerPoint[];
  layerId: string;
  fileName: string;
  petugas: string;
  bln: string;
  skipped: number;
}

export const LAYER_COLORS = [
  '#dc2626',
  '#ea580c',
  '#16a34a',
  '#0891b2',
  '#7c3aed',
  '#db2777',
  '#65a30d',
  '#2563eb',
  '#ca8a04',
  '#0d9488',
] as const;

export function nextLayerColor(existing: { color: string }[]): string {
  const used = new Set(existing.map((l) => l.color));
  return LAYER_COLORS.find((c) => !used.has(c)) ?? LAYER_COLORS[used.size % LAYER_COLORS.length];
}
