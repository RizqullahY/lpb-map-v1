import { useEffect } from 'react';
import { ChevronDown, Copy, Navigation, Route as RouteIcon } from 'lucide-react';
import type { CustomerPoint } from '@/lib/types';
import { formatCoord, gmapsUrl } from '@/lib/geo';

interface CustomerSheetProps {
  point: CustomerPoint | null;
  onClose: () => void;
  onRouteTo: (pt: CustomerPoint) => void;
  onCopyCoords: (pt: CustomerPoint) => void;
  routing: boolean;
}

function DetailRow({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <dt className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
        {label}
      </dt>
      <dd className="text-sm text-slate-900 font-medium mt-0.5 break-words">
        {value || '—'}
      </dd>
    </div>
  );
}

export function CustomerSheet({
  point,
  onClose,
  onRouteTo,
  onCopyCoords,
  routing,
}: CustomerSheetProps) {
  useEffect(() => {
    if (!point) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [point, onClose]);

  if (!point) return null;

  return (
    <div
      className="absolute inset-x-0 bottom-0 z-40"
      role="dialog"
      aria-modal="true"
      aria-label="Detail pelanggan"
    >
      <div
        className="bg-white rounded-t-2xl border-t border-slate-200 shadow-lg max-h-[72dvh] overflow-y-auto bottom-sheet-safe max-w-2xl mx-auto"
      >
        <div className="sticky top-0 bg-white px-4 pt-3 pb-3 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="font-semibold text-slate-900 truncate">
              {point.nama || 'Tanpa Nama'}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              {point.idpel ? `IDPEL ${point.idpel}` : 'IDPEL tidak ada'}
              {point.petugas
                ? ` • ${point.petugas}`
                : point.ptgs
                ? ` • ${point.ptgs}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
            aria-label="Tutup detail"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4">
          <DetailRow label="Nama" value={point.nama} />
          <DetailRow label="IDPEL" value={point.idpel} />
          <DetailRow label="Nomor Meter" value={point.nomorMeter} />
          <DetailRow
            label="Tarif / Daya"
            value={[point.trf, point.daya].filter(Boolean).join(' / ') || undefined}
          />
          <DetailRow label="Gardu" value={point.gardu} />
          <DetailRow label="Kode RBM" value={point.kodeRbm} />
          <DetailRow label="Langkah" value={point.langkah} />
          <DetailRow label="Sisipan" value={point.sisipan} />
          <DetailRow label="UNITUP" value={point.unitup} />
          <DetailRow label="KDDK" value={point.kddk} />
          <div className="col-span-2">
            <DetailRow label="Alamat" value={point.alamat} />
          </div>
          <div className="col-span-2">
            <DetailRow
              label="Koordinat"
              value={formatCoord(point.latitude, point.longitude)}
            />
          </div>
        </dl>

        <div className="px-4 pb-5 pt-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
          <a
            href={gmapsUrl(point)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 h-11 rounded-xl bg-teal-700 text-white text-sm font-semibold hover:bg-teal-800 active:scale-[.99] transition"
          >
            <Navigation className="w-4 h-4" />
            Google Maps
          </a>
          <button
            type="button"
            onClick={() => onRouteTo(point)}
            disabled={routing}
            className="flex items-center justify-center gap-2 h-11 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:scale-[.99] transition disabled:opacity-60"
          >
            <RouteIcon className="w-4 h-4" />
            {routing ? 'Mencari rute…' : 'Rute di Peta'}
          </button>
          <button
            type="button"
            onClick={() => onCopyCoords(point)}
            className="flex items-center justify-center gap-2 h-11 rounded-xl bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 active:scale-[.99] transition"
          >
            <Copy className="w-4 h-4" />
            Salin Koordinat
          </button>
        </div>
      </div>
    </div>
  );
}
