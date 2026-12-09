import L from 'leaflet';
import type { CustomerPoint } from './types';

export const OSM_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTR = '&copy; OpenStreetMap contributors';
export const SAT_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
export const SAT_ATTR = 'Tiles &copy; Esri';
export const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';

export type TileMode = 'osm' | 'satellite';
export type PinMode = 'pins' | 'cluster';

export interface ActiveRoute {
  distanceM: number;
  durationS: number;
  fallback: boolean;
  targetName: string;
}

export function pinIcon(color: string, active: boolean): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="transform:scale(${active ? 1.35 : 1});transition:transform .15s"><div style="width:16px;height:16px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 18],
  });
}

export function formatCoord(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

export function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

export function formatDuration(s: number): string {
  if (s < 60) return '<1 mnt';
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} mnt`;
  return `${Math.floor(mins / 60)} j ${mins % 60} mnt`;
}

export function haversineM(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function gmapsUrl(pt: CustomerPoint): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${pt.latitude},${pt.longitude}`;
}
