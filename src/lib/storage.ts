import { get, set, del } from 'idb-keyval';
import type { CustomerPoint, ExcelLayer } from './types';

const LAYERS_KEY = 'peta-rtm:layers';
const POINTS_PREFIX = 'peta-rtm:points:';

export async function loadLayers(): Promise<ExcelLayer[]> {
  return (await get<ExcelLayer[]>(LAYERS_KEY)) ?? [];
}

export async function saveLayers(layers: ExcelLayer[]): Promise<void> {
  await set(LAYERS_KEY, layers);
}

export async function loadPoints(layerId: string): Promise<CustomerPoint[]> {
  return (await get<CustomerPoint[]>(POINTS_PREFIX + layerId)) ?? [];
}

export async function savePoints(layerId: string, points: CustomerPoint[]): Promise<void> {
  await set(POINTS_PREFIX + layerId, points);
}

export async function deletePoints(layerId: string): Promise<void> {
  await del(POINTS_PREFIX + layerId);
}

export async function loadAllPoints(layerIds: string[]): Promise<CustomerPoint[]> {
  const results = await Promise.all(layerIds.map(loadPoints));
  return results.flat();
}

export async function clearAllData(): Promise<void> {
  const layers = await loadLayers();
  await Promise.all(layers.map((l) => deletePoints(l.id)));
  await set(LAYERS_KEY, []);
}

export async function loadSampleData(
  fileName: string,
  layerId: string,
  petugas: string,
  bln: string,
): Promise<{ points: CustomerPoint[]; skipped: number }> {
  const { SAMPLE_DATA } = await import('./sampleData');
  return SAMPLE_DATA(fileName, layerId, petugas, bln);
}
