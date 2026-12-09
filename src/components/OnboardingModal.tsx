import { MapPin, UploadCloud } from 'lucide-react';

interface OnboardingModalProps {
  visible: boolean;
  uploading: boolean;
  onUploadFiles: (files: FileList | null) => void;
  onLoadSample: () => void;
}

export function OnboardingModal({
  visible,
  uploading,
  onUploadFiles,
  onLoadSample,
}: OnboardingModalProps) {
  if (!visible) return null;

  return (
    <div className="absolute inset-0 z-30 flex items-end sm:items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-lg p-6 text-center">
        <div className="mx-auto w-12 h-12 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center">
          <MapPin className="w-6 h-6 text-teal-700" />
        </div>
        <h1 className="mt-4 text-lg font-bold text-slate-900">
          Peta Titik Pelanggan
        </h1>
        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
          Unggah file Excel atau CSV berisi koordinat pelanggan untuk melihat
          lokasi di peta. Data tersimpan lokal di perangkat dan bisa dibuka
          tanpa internet.
        </p>

        <div className="mt-5 space-y-2.5">
          <label className="flex items-center justify-center gap-2 w-full h-11 rounded-xl bg-teal-700 text-white text-sm font-semibold cursor-pointer hover:bg-teal-800 active:scale-[.99] transition">
            <UploadCloud className="w-4 h-4" />
            Upload File Excel (.xlsx / .csv)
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
          <button
            type="button"
            onClick={onLoadSample}
            disabled={uploading}
            className="w-full h-11 rounded-xl bg-slate-100 text-slate-700 text-sm font-medium hover:bg-slate-200 active:scale-[.99] transition disabled:opacity-50"
          >
            Muat Data Contoh
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-400">
          Tips: Anda juga bisa seret &amp; lepas file langsung ke layar peta.
        </p>
      </div>
    </div>
  );
}
