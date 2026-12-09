import * as XLSX from 'xlsx';
import type { CustomerPoint, ParseResult } from './types';

// Expected column names (case-insensitive). Alias groups are matched in priority order.
const FIELD_ALIASES: Record<keyof Omit<CustomerPoint, 'id' | 'layerId' | 'latitude' | 'longitude'>, string[]> = {
  no: ['NO', 'NOMOR'],
  unitup: ['UNITUP'],
  idpel: ['IDPEL', 'ID_PEL', 'ID PEL'],
  nomorMeter: ['NOMOR_METER', 'NOMOR METER', 'NOMORMETER'],
  nama: ['NAMA'],
  alamat: ['ALAMAT'],
  trf: ['TRF', 'TARIF'],
  daya: ['DAYA'],
  kddk: ['KDDK'],
  gardu: ['GARDU'],
  petugas: ['PETUGAS'],
  kodeRbm: ['KODE RBM', 'KODERBM', 'KODE_RBM'],
  ptgs: ['PTGS'],
  bln: ['BLN', 'BULAN'],
  hbc: ['HBC'],
  langkah: ['LANGKAH'],
  sisipan: ['SISIPAN'],
};

const EXCLUDED_KEYS = new Set(['latitude', 'longitude']);

function normalizeHeader(value: unknown): string {
  return String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

function buildHeaderMap(headers: unknown[]): Map<string, number> {
  const map = new Map<string, number>();
  headers.forEach((h, i) => {
    const key = normalizeHeader(h);
    if (key && !map.has(key)) map.set(key, i);
  });
  return map;
}

function pickCell(row: unknown[], headerMap: Map<string, number>, aliases: string[]): string {
  for (const alias of aliases) {
    const idx = headerMap.get(alias);
    if (idx !== undefined) {
      const value = row[idx];
      if (value === null || value === undefined || value === '') continue;
      return String(value).trim();
    }
  }
  return '';
}

/** Parse a coordinate cell that may use dot or comma decimals, e.g. "-6.12345" or "-6,12345". */
function parseCoord(value: string): number | null {
  if (!value) return null;
  // Replace comma decimal separator with dot, strip stray spaces
  const normalized = value.replace(',', '.').replace(/\s+/g, '');
  const num = Number(normalized);
  if (!Number.isFinite(num) || num === 0) return null;
  return num;
}

function validLat(lat: number): boolean {
  return lat >= -90 && lat <= 90;
}

function validLng(lng: number): boolean {
  return lng >= -180 && lng <= 180;
}

let idCounter = 0;
function makeId(): string {
  idCounter += 1;
  return `pt_${Date.now().toString(36)}_${idCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

export function parseWorkbookData(data: ArrayBuffer, fileName: string, layerId: string): ParseResult {
  const workbook = XLSX.read(data, { type: 'array', cellDates: true });

  interface SheetCandidate {
    sheet: unknown[][];
    headerIdx: number;
    score: number;
  }
  let bestSheet: SheetCandidate | null = null;
  for (const sheetName of workbook.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
      header: 1,
      blankrows: false,
      defval: '',
    });
    // Find the row with the most headers we recognize (handles title rows above the header)
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const headerMap = buildHeaderMap(rows[i]);
      if (headerMap.size === 0) continue;
      const recognized = Object.values(FIELD_ALIASES).filter((aliases) =>
        aliases.some((a) => headerMap.has(a)),
      ).length;
      const hasCoords = ['LATITUDE', 'LONGITUDE', 'LAT', 'LON', 'LNG'].some((c) => headerMap.has(c));
      if (hasCoords && (!bestSheet || recognized > bestSheet.score)) {
        bestSheet = { sheet: rows, headerIdx: i, score: recognized };
      }
      break; // only consider the first candidate row per sheet
    }
  }

  if (!bestSheet) {
    throw new Error(`Kolom LATITUDE/LONGITUDE tidak ditemukan di ${fileName}`);
  }

  const rows = bestSheet.sheet as unknown[][];
  const headerMap = buildHeaderMap(rows[bestSheet.headerIdx]);
  const coordAliases = {
    lat: ['LATITUDE', 'LAT'],
    lng: ['LONGITUDE', 'LON', 'LONG', 'LNG'],
  };
  const dataRows = rows.slice(bestSheet.headerIdx + 1);

  const points: CustomerPoint[] = [];
  let skipped = 0;

  for (const row of dataRows) {
    if (!row || row.length === 0) continue;
    const lat = parseCoord(pickCell(row, headerMap, coordAliases.lat));
    const lng = parseCoord(pickCell(row, headerMap, coordAliases.lng));
    if (lat === null || lng === null || !validLat(lat) || !validLng(lng)) {
      skipped += 1;
      continue;
    }

    const fields = {} as Record<string, string>;
    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
      if (EXCLUDED_KEYS.has(field)) continue;
      fields[field] = pickCell(row, headerMap, aliases);
    }

    points.push({
      id: makeId(),
      layerId,
      latitude: lat,
      longitude: lng,
      ...fields,
    });
  }

  const firstWithPetugas = points.find((p) => p.petugas);
  const firstWithPtgs = points.find((p) => p.ptgs);
  const petugas = firstWithPetugas?.petugas || firstWithPtgs?.ptgs || '';
  const firstWithBln = points.find((p) => p.bln);
  const bln = firstWithBln?.bln || '';

  return { points, layerId, fileName, petugas, bln, skipped };
}

export async function parseFile(file: File, layerId: string): Promise<ParseResult> {
  const data = await file.arrayBuffer();
  return parseWorkbookData(data, file.name, layerId);
}

export function makeLayerId(): string {
  return `layer_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
