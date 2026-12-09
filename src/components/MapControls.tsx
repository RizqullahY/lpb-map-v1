import {
  Crosshair,
  FolderOpen,
  Layers,
  LocateFixed,
  MapPin,
  Route as RouteIcon,
  Tag,
  UploadCloud,
} from 'lucide-react';
import type { ActiveRoute, TileMode } from '@/lib/geo';
import { formatDistance, formatDuration } from '@/lib/geo';

interface MapControlsProps {
  tileMode: TileMode;
  onToggleTileMode: () => void;
  showLabels: boolean;
  onToggleLabels: () => void;
  gpsActive: boolean;
  followMe: boolean;
  gpsErr: string | null;
  onFlyToMe: () => void;
  onToggleFollow: () => void;
  onOpenDrawer: () => void;
  onUploadFiles: (files: FileList | null) => void;
  route: ActiveRoute | null;
  onClearRoute: () => void;
  activeCount: number;
  layerCount: number;
}

export function MapControls({
  tileMode,
  onToggleTileMode,
  showLabels,
  onToggleLabels,
  gpsActive,
  followMe,
  gpsErr,
  onFlyToMe,
  onToggleFollow,
  onOpenDrawer,
  onUploadFiles,
  route,
  onClearRoute,
  activeCount,
  layerCount,
}: MapControlsProps) {
  return (
    <>
      {/* Route banner */}
      {route && (
        <div className="absolute top-[64px] inset-x-0 z-30 px-3">
          <div className="max-w-lg mx-auto rounded-xl bg-slate-900 text-white shadow-md px-4 py-2.5 flex items-center gap-3">
            <RouteIcon className="w-5 h-5 text-teal-400 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">
                {formatDistance(route.distanceM)} •{' '}
                {formatDuration(route.durationS)}
              </p>
              <p className="text-xs text-slate-300 truncate">
                {route.fallback
                  ? `Garis lurus ke ${route.targetName} (perkiraan, offline)`
                  : `Rute kendaraan ke ${route.targetName}`}
              </p>
            </div>
            <button
              type="button"
              onClick={onClearRoute}
              className="shrink-0 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-semibold transition"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Status chip */}
      {activeCount > 0 && !route && (
        <div className="absolute top-16 inset-x-0 z-10 flex justify-center pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-slate-900/80 text-white text-xs font-medium shadow-sm">
            {activeCount} titik tampil
          </span>
        </div>
      )}

      {/* Floating action buttons (bottom-right) */}
      <div className="absolute bottom-4 right-3 z-20 flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={onOpenDrawer}
          className="relative h-11 w-11 rounded-xl bg-white shadow-md border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition"
          aria-label="Daftar file"
          title="Daftar File"
        >
          <FolderOpen className="w-5 h-5" />
          {layerCount > 0 && (
            <span className="absolute -top-1.5 -left-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-slate-800 text-white text-[10px] font-semibold flex items-center justify-center">
              {layerCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={onToggleTileMode}
          className="h-11 w-11 rounded-xl bg-white shadow-md border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-slate-50 active:scale-95 transition"
          aria-label={
            tileMode === 'osm' ? 'Ganti ke peta satelit' : 'Ganti ke peta jalan'
          }
          title={tileMode === 'osm' ? 'Mode Satelit' : 'Mode Peta Jalan'}
        >
          {tileMode === 'osm' ? (
            <Layers className="w-5 h-5" />
          ) : (
            <MapPin className="w-5 h-5" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleLabels}
          className={`h-11 w-11 rounded-xl shadow-md border flex items-center justify-center active:scale-95 transition ${
            showLabels
              ? 'bg-teal-700 text-white border-teal-700'
              : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
          aria-label="Tampilkan label nama"
          title="Label Nama (tampil saat zoom ≥ 16)"
        >
          <Tag className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={onFlyToMe}
          className={`h-11 w-11 rounded-xl shadow-md border flex items-center justify-center active:scale-95 transition ${
            gpsActive
              ? 'bg-teal-700 text-white border-teal-700'
              : 'bg-white text-teal-700 border-slate-200 hover:bg-slate-50'
          }`}
          aria-label="Lokasi saya"
          title="Lokasi Saya (GPS)"
        >
          <LocateFixed className="w-5 h-5" />
        </button>

        <label
          className="h-12 w-12 rounded-xl bg-teal-700 text-white shadow-md flex items-center justify-center hover:bg-teal-800 active:scale-95 transition cursor-pointer"
          title="Upload File Excel / CSV"
          aria-label="Upload file Excel atau CSV"
        >
          <UploadCloud className="w-5 h-5" />
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            multiple
            className="hidden"
            onChange={(e) => {
              onUploadFiles(e.target.files);
              e.currentTarget.value = '';
            }}
          />
        </label>
      </div>

      {/* Follow-me toggle chip when GPS active */}
      {gpsActive && (
        <div className="absolute bottom-4 left-3 z-20">
          <button
            type="button"
            onClick={onToggleFollow}
            className={`flex items-center gap-2 px-3.5 h-10 rounded-xl shadow-md text-xs font-semibold transition ${
              followMe
                ? 'bg-teal-700 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            {followMe ? 'Ikuti Saya: Aktif' : 'Ikuti Saya'}
          </button>
        </div>
      )}

      {gpsErr && (
        <div className="absolute bottom-16 left-3 z-20 max-w-[75%] rounded-xl bg-red-600 text-white text-xs px-3 py-2 shadow-md">
          {gpsErr}
        </div>
      )}
    </>
  );
}
