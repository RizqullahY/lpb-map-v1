import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CustomerPoint, ExcelLayer } from '@/lib/types';
import { nextLayerColor } from '@/lib/types';
import { makeLayerId, parseFile } from '@/lib/excel';
import {
  deletePoints,
  loadLayers,
  loadPoints,
  loadSampleData,
  saveLayers,
  savePoints,
} from '@/lib/storage';

export interface ToastState {
  msg: string;
  kind: 'ok' | 'err';
}

export function useMapData() {
  const [layers, setLayers] = useState<ExcelLayer[]>([]);
  const [points, setPoints] = useState<CustomerPoint[]>([]);
  const [visibleLayerIds, setVisibleLayerIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [search, setSearch] = useState('');
  const [filterRbm, setFilterRbm] = useState('');
  const [filterGardu, setFilterGardu] = useState('');

  const showToast = useCallback((msg: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ msg, kind });
    window.setTimeout(() => setToast(null), 4000);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const savedLayers = await loadLayers();
        if (savedLayers.length > 0) {
          const all: CustomerPoint[] = [];
          for (const l of savedLayers) {
            const pts = await loadPoints(l.id);
            all.push(...pts);
          }
          setLayers(savedLayers);
          setPoints(all);
          setVisibleLayerIds(
            new Set(savedLayers.filter((l) => l.visible).map((l) => l.id))
          );
        }
      } catch (e) {
        showToast(
          e instanceof Error ? e.message : 'Gagal memuat data tersimpan',
          'err'
        );
      } finally {
        setLoading(false);
      }
    })();
  }, [showToast]);

  const handleFiles = useCallback(
    async (
      files: FileList | null,
      onFirstPoint?: (pt: CustomerPoint) => void
    ) => {
      if (!files || files.length === 0) return;
      setUploading(true);
      try {
        let nextLayers = [...layers];
        let nextPoints = [...points];
        const nextVisible = new Set(visibleLayerIds);
        let firstImported: CustomerPoint | undefined;

        for (const file of Array.from(files)) {
          const layerId = makeLayerId();
          const res = await parseFile(file, layerId);
          if (res.points.length === 0) {
            showToast(
              `Tidak ada titik valid di ${file.name} (${res.skipped} baris dilewati)`,
              'err'
            );
            continue;
          }
          const color = nextLayerColor(nextLayers);
          const layer: ExcelLayer = {
            id: layerId,
            fileName: res.fileName,
            uploadedAt: Date.now(),
            petugas: res.petugas,
            bln: res.bln,
            color,
            visible: true,
            pointCount: res.points.length,
            skippedCount: res.skipped,
          };
          await savePoints(layerId, res.points);
          nextLayers = [...nextLayers, layer];
          nextPoints = [...nextPoints, ...res.points];
          nextVisible.add(layerId);
          if (!firstImported) firstImported = res.points[0];

          const skipNote =
            res.skipped > 0 ? ` (${res.skipped} baris tanpa koordinat)` : '';
          showToast(
            `${res.points.length} titik dari ${file.name} dimuat${skipNote}`
          );
        }

        await saveLayers(nextLayers);
        setLayers(nextLayers);
        setPoints(nextPoints);
        setVisibleLayerIds(nextVisible);
        if (firstImported && onFirstPoint) {
          onFirstPoint(firstImported);
        }
      } catch (e) {
        showToast(
          e instanceof Error ? e.message : 'Gagal membaca file Excel',
          'err'
        );
      } finally {
        setUploading(false);
      }
    },
    [layers, points, visibleLayerIds, showToast]
  );

  const handleLoadSample = useCallback(
    async (onLoaded?: (pt: CustomerPoint) => void) => {
      setUploading(true);
      try {
        const layerId = makeLayerId();
        const fileName = 'data-contoh.xlsx';
        const petugas = 'Petugas Contoh';
        const bln = 'Contoh';
        const { points: samplePts, skipped } = await loadSampleData(
          fileName,
          layerId,
          petugas,
          bln
        );
        const layer: ExcelLayer = {
          id: layerId,
          fileName,
          uploadedAt: Date.now(),
          petugas,
          bln,
          color: nextLayerColor(layers),
          visible: true,
          pointCount: samplePts.length,
          skippedCount: skipped,
        };
        await savePoints(layerId, samplePts);
        const nextLayers = [...layers, layer];
        const nextPoints = [...points, ...samplePts];
        const nextVisible = new Set(visibleLayerIds);
        nextVisible.add(layer.id);

        await saveLayers(nextLayers);
        setLayers(nextLayers);
        setPoints(nextPoints);
        setVisibleLayerIds(nextVisible);
        showToast(`${samplePts.length} titik contoh dimuat`);
        if (samplePts[0] && onLoaded) onLoaded(samplePts[0]);
      } catch (e) {
        showToast(
          e instanceof Error ? e.message : 'Gagal memuat data contoh',
          'err'
        );
      } finally {
        setUploading(false);
      }
    },
    [layers, points, visibleLayerIds, showToast]
  );

  const handleDeleteLayer = useCallback(
    async (layerId: string) => {
      await deletePoints(layerId);
      const nextLayers = layers.filter((l) => l.id !== layerId);
      await saveLayers(nextLayers);
      setLayers(nextLayers);
      setPoints((prev) => prev.filter((p) => p.layerId !== layerId));
      setVisibleLayerIds((prev) => {
        const n = new Set(prev);
        n.delete(layerId);
        return n;
      });
      showToast('File dihapus');
    },
    [layers, showToast]
  );

  const toggleLayerVisible = useCallback(
    async (layerId: string) => {
      const nextVisible = new Set(visibleLayerIds);
      if (nextVisible.has(layerId)) nextVisible.delete(layerId);
      else nextVisible.add(layerId);
      setVisibleLayerIds(nextVisible);

      const nextLayers = layers.map((l) =>
        l.id === layerId ? { ...l, visible: nextVisible.has(layerId) } : l
      );
      setLayers(nextLayers);
      await saveLayers(nextLayers);
    },
    [layers, visibleLayerIds]
  );

  const rbmOptions = useMemo(() => {
    const s = new Set<string>();
    points.forEach((p) => {
      if (p.kodeRbm) s.add(p.kodeRbm);
    });
    return Array.from(s).sort();
  }, [points]);

  const garduOptions = useMemo(() => {
    const s = new Set<string>();
    points.forEach((p) => {
      if (p.gardu) s.add(p.gardu);
    });
    return Array.from(s).sort();
  }, [points]);

  const filteredPoints = useMemo(() => {
    return points.filter((p) => {
      if (!visibleLayerIds.has(p.layerId)) return false;
      if (filterRbm && p.kodeRbm !== filterRbm) return false;
      if (filterGardu && p.gardu !== filterGardu) return false;
      return true;
    });
  }, [points, visibleLayerIds, filterRbm, filterGardu]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return filteredPoints
      .filter(
        (p) =>
          p.nama?.toLowerCase().includes(q) ||
          p.idpel?.toLowerCase().includes(q) ||
          p.nomorMeter?.toLowerCase().includes(q) ||
          p.alamat?.toLowerCase().includes(q) ||
          p.kddk?.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [search, filteredPoints]);

  const colorOf = useCallback(
    (layerId: string) =>
      layers.find((l) => l.id === layerId)?.color ?? '#0f766e',
    [layers]
  );

  return {
    layers,
    points,
    visibleLayerIds,
    loading,
    uploading,
    toast,
    showToast,
    search,
    setSearch,
    filterRbm,
    setFilterRbm,
    filterGardu,
    setFilterGardu,
    rbmOptions,
    garduOptions,
    filteredPoints,
    searchResults,
    colorOf,
    handleFiles,
    handleLoadSample,
    handleDeleteLayer,
    toggleLayerVisible,
  };
}
