import { useEffect } from 'react';
import { Eye, EyeOff, Trash2, UploadCloud, X } from 'lucide-react';
import type { ExcelLayer } from '@/lib/types';

interface FileDrawerProps {
  open: boolean;
  onClose: () => void;
  layers: ExcelLayer[];
  visibleLayerIds: Set<string>;
  onToggleVisible: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onUploadFiles: (files: FileList | null) => void;
}

export function FileDrawer({
  open,
  onClose,
  layers,
  visibleLayerIds,
  onToggleVisible,
  onDeleteLayer,
  onUploadFiles,
}: FileDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="absolute inset-0 z-40 flex" role="dialog" aria-modal="true" aria-label="Daftar File">
      <div
        className="flex-1 bg-slate-900/35"
        onClick={onClose}
      />
      <div className="w-full max-w-sm h-full bg-white border-l border-slate-200 shadow-lg flex flex-col">
        <div className="flex items-center justify-between px-4 h-14 border-b border-slate-200">
          <div>
            <h2 className="font-semibold text-slate-900 text-sm">Daftar File</h2>
            <p className="text-xs text-slate-500">{layers.length} layer tersimpan</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
            aria-label="Tutup daftar file"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {layers.length === 0 && (
            <p className="text-sm text-slate-400 text-center py-8">
              Belum ada file diunggah.
            </p>
          )}
          {layers.map((layer) => {
            const visible = visibleLayerIds.has(layer.id);
            return (
              <div
                key={layer.id}
                className={`rounded-xl border p-3 transition ${
                  visible
                    ? 'border-slate-200 bg-white'
                    : 'border-slate-200/70 bg-slate-50 opacity-75'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => onToggleVisible(layer.id)}
                    className={`mt-0.5 p-1.5 rounded-lg transition ${
                      visible
                        ? 'text-teal-700 bg-teal-50 hover:bg-teal-100'
                        : 'text-slate-400 hover:bg-slate-200/60'
                    }`}
                    aria-label={visible ? 'Sembunyikan layer' : 'Tampilkan layer'}
                    title={visible ? 'Sembunyikan' : 'Tampilkan'}
                  >
                    {visible ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ background: layer.color }}
                      />
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {layer.fileName}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {layer.petugas || 'Petugas tidak diketahui'}
                      {layer.bln ? ` • ${layer.bln}` : ''} • {layer.pointCount}{' '}
                      titik
                      {layer.skippedCount > 0
                        ? ` • ${layer.skippedCount} dilewati`
                        : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteLayer(layer.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                    aria-label="Hapus file"
                    title="Hapus file"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-200">
          <label className="flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-teal-700 text-white text-sm font-semibold cursor-pointer hover:bg-teal-800 active:scale-[.99] transition">
            <UploadCloud className="w-4 h-4" />
            Upload File Excel / CSV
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
      </div>
    </div>
  );
}
