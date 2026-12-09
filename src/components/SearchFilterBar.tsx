import { useEffect, useRef } from 'react';
import { SlidersHorizontal, Search, X } from 'lucide-react';
import type { CustomerPoint } from '@/lib/types';

interface SearchFilterBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  searchOpen: boolean;
  onSearchOpenChange: (open: boolean) => void;
  searchResults: CustomerPoint[];
  onSelectPoint: (pt: CustomerPoint) => void;
  colorOf: (layerId: string) => string;
  filterOpen: boolean;
  onFilterOpenChange: (open: boolean) => void;
  filterRbm: string;
  onFilterRbmChange: (value: string) => void;
  filterGardu: string;
  onFilterGarduChange: (value: string) => void;
  rbmOptions: string[];
  garduOptions: string[];
}

export function SearchFilterBar({
  search,
  onSearchChange,
  searchOpen,
  onSearchOpenChange,
  searchResults,
  onSelectPoint,
  colorOf,
  filterOpen,
  onFilterOpenChange,
  filterRbm,
  onFilterRbmChange,
  filterGardu,
  onFilterGarduChange,
  rbmOptions,
  garduOptions,
}: SearchFilterBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const activeFilterCount = (filterRbm ? 1 : 0) + (filterGardu ? 1 : 0);
  const hasFilterOptions = rbmOptions.length > 0 || garduOptions.length > 0;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        inputRef.current?.focus();
      } else if (e.key === 'Escape') {
        onSearchOpenChange(false);
        onFilterOpenChange(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onSearchOpenChange, onFilterOpenChange]);

  return (
    <div className="absolute top-3 inset-x-0 z-20 px-3 pointer-events-none">
      <div className="max-w-lg mx-auto">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={search}
              onFocus={() => onSearchOpenChange(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                onSearchOpenChange(true);
              }}
              placeholder="Cari nama, IDPEL, meter, alamat… (tekan /)"
              aria-label="Cari pelanggan"
              className="w-full h-11 pl-10 pr-9 rounded-xl bg-white border border-slate-200 shadow-sm text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-transparent"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  onSearchOpenChange(false);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="Hapus pencarian"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {hasFilterOptions && (
            <button
              type="button"
              onClick={() => {
                onFilterOpenChange(!filterOpen);
                onSearchOpenChange(false);
              }}
              className={`relative h-11 px-3.5 shrink-0 rounded-xl shadow-sm flex items-center gap-1.5 border text-sm font-medium transition ${
                activeFilterCount > 0
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
              aria-label="Filter RBM dan Gardu"
              aria-expanded={filterOpen}
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span className="hidden sm:inline">Filter</span>
              {activeFilterCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 text-[11px] leading-none rounded-md bg-white/20 font-semibold">
                  {activeFilterCount}
                </span>
              )}
            </button>
          )}
        </div>

        {searchOpen && search.trim().length > 0 && (
          <div className="pointer-events-auto mt-2 rounded-xl bg-white border border-slate-200 shadow-lg overflow-hidden max-h-64 overflow-y-auto">
            {searchResults.length > 0 ? (
              searchResults.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => {
                    onSelectPoint(pt);
                    onSearchOpenChange(false);
                  }}
                  className="w-full text-left px-4 py-2.5 flex items-start gap-3 hover:bg-slate-50 border-b border-slate-100 last:border-0 transition"
                >
                  <span
                    className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: colorOf(pt.layerId) }}
                  />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-slate-900 truncate">
                      {pt.nama || pt.idpel || 'Tanpa nama'}
                    </span>
                    <span className="block text-xs text-slate-500 truncate">
                      {[pt.idpel, pt.alamat].filter(Boolean).join(' • ')}
                    </span>
                  </span>
                </button>
              ))
            ) : (
              <p className="px-4 py-3 text-sm text-slate-500">
                Tidak ada pelanggan yang cocok dengan &ldquo;{search.trim()}&rdquo;.
              </p>
            )}
          </div>
        )}

        {filterOpen && (
          <div className="pointer-events-auto mt-2 rounded-xl bg-white border border-slate-200 shadow-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Filter Data
              </span>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onFilterRbmChange('');
                    onFilterGarduChange('');
                  }}
                  className="text-xs text-teal-700 hover:text-teal-800 font-semibold"
                >
                  Reset filter
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {rbmOptions.length > 0 && (
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">
                    Kode RBM
                  </span>
                  <select
                    value={filterRbm}
                    onChange={(e) => onFilterRbmChange(e.target.value)}
                    className="mt-1 w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Semua RBM</option>
                    {rbmOptions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {garduOptions.length > 0 && (
                <label className="block">
                  <span className="text-xs font-medium text-slate-600">
                    Gardu
                  </span>
                  <select
                    value={filterGardu}
                    onChange={(e) => onFilterGarduChange(e.target.value)}
                    className="mt-1 w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Semua Gardu</option>
                    {garduOptions.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
