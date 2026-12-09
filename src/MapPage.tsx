import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import { MapPin, Layers, Search, X, Crosshair, LocateFixed, FolderOpen, Trash2, Eye, EyeOff, Copy, Navigation, UploadCloud, ChevronDown, Tag, Route as RouteIcon } from 'lucide-react';
import type { CustomerPoint, ExcelLayer } from '@/lib/types';
import { nextLayerColor } from '@/lib/types';
import { parseFile, makeLayerId } from '@/lib/excel';
import { loadLayers, saveLayers, loadPoints, savePoints, deletePoints, loadSampleData } from '@/lib/storage';

const OSM_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTR = '&copy; OpenStreetMap contributors';
const SAT_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const SAT_ATTR = 'Tiles &copy; Esri';
const OSRM_BASE = 'https://router.project-osrm.org/route/v1/driving';

type TileMode = 'osm' | 'satellite';
type PinMode = 'pins' | 'cluster';
interface ActiveRoute {
  distanceM: number;
  durationS: number;
  fallback: boolean;
  targetName: string;
}

function pinIcon(color: string, active: boolean): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div style="transform:scale(${active ? 1.35 : 1});transition:transform .15s"><div style="width:16px;height:16px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 18],
  });
}

function formatCoord(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
}

function formatDistance(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1)} km`;
}

function formatDuration(s: number): string {
  if (s < 60) return '<1 mnt';
  const mins = Math.round(s / 60);
  if (mins < 60) return `${mins} mnt`;
  return `${Math.floor(mins / 60)} j ${mins % 60} mnt`;
}

function haversineM(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const lat1 = (a[0] * Math.PI) / 180;
  const lat2 = (b[0] * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export default function MapPage() {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const pinLayerRef = useRef<L.LayerGroup | null>(null);
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const markerIndexRef = useRef(new Map<string, L.Marker>());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const watchIdRef = useRef<number | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);
  const followRef = useRef(false);

  const [layers, setLayers] = useState<ExcelLayer[]>([]);
  const [points, setPoints] = useState<CustomerPoint[]>([]);
  const [visibleLayerIds, setVisibleLayerIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'err' } | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [tileMode, setTileMode] = useState<TileMode>('osm');
  const [pinMode, setPinMode] = useState<PinMode>('pins');
  const [showClusterChoice, setShowClusterChoice] = useState(false);
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterRbm, setFilterRbm] = useState('');
  const [filterGardu, setFilterGardu] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<CustomerPoint | null>(null);
  const [flyTarget, setFlyTarget] = useState<{ point: CustomerPoint; seq: number } | null>(null);
  const [gpsPos, setGpsPos] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [gpsErr, setGpsErr] = useState<string | null>(null);
  const [followMe, setFollowMe] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);
  const [zoom, setZoom] = useState(0);
  const [showLabels, setShowLabels] = useState(true);
  const [route, setRoute] = useState<ActiveRoute | null>(null);
  const [routing, setRouting] = useState(false);

  useEffect(() => {
    followRef.current = followMe;
  }, [followMe]);

  const labelsOn = showLabels && zoom >= 16;

  const showToast = (msg: string, kind: 'ok' | 'err' = 'ok') => {
    setToast({ msg, kind });
    window.setTimeout(() => setToast(null), 4000);
  };

  // Load persisted data once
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
          setVisibleLayerIds(new Set(savedLayers.filter((l) => l.visible).map((l) => l.id)));
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Initialize the map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [-6.2, 106.85],
      zoom: 12,
      zoomControl: false,
      preferCanvas: true,
    });
    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    tileLayerRef.current = L.tileLayer(OSM_URL, {
      maxNativeZoom: 19,
      maxZoom: 20,
      attribution: OSM_ATTR,
    }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Track zoom level (drives name-label visibility)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const update = () => setZoom(map.getZoom());
    update();
    map.on('zoomend', update);
    return () => {
      map.off('zoomend', update);
    };
  }, []);

  const colorOf = (layerId: string) => layers.find((l) => l.id === layerId)?.color ?? '#2563eb';

  const filteredPoints = useMemo(() => {
    return points.filter((p) => {
      if (!visibleLayerIds.has(p.layerId)) return false;
      if (filterRbm && (p.kodeRbm ?? '') !== filterRbm) return false;
      if (filterGardu && (p.gardu ?? '') !== filterGardu) return false;
      return true;
    });
  }, [points, visibleLayerIds, filterRbm, filterGardu]);

  const rbmOptions = useMemo(() => [...new Set(points.map((p) => p.kodeRbm).filter(Boolean))].sort(), [points]);
  const garduOptions = useMemo(() => [...new Set(points.map((p) => p.gardu).filter(Boolean))].sort(), [points]);

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return filteredPoints
      .filter((p) =>
        [p.idpel, p.nama, p.nomorMeter, p.alamat].some((v) => (v ?? '').toLowerCase().includes(q)),
      )
      .slice(0, 12);
  }, [search, filteredPoints]);

  const labelOf = (pt: CustomerPoint) =>
    [pt.nama || pt.idpel || 'Tanpa nama', pt.langkah].filter(Boolean).join(' · ');

  // Render markers. In "pins" mode only markers inside the current viewport are
  // created (rebuilt on pan/zoom) so multiple large files stay smooth.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (pinLayerRef.current) {
      map.removeLayer(pinLayerRef.current);
      pinLayerRef.current = null;
    }
    if (clusterRef.current) {
      map.removeLayer(clusterRef.current);
      clusterRef.current = null;
    }
    markerIndexRef.current.clear();

    const active = filteredPoints;
    if (active.length === 0) return;

    const makeMarker = (pt: CustomerPoint) => {
      const m = L.marker([pt.latitude, pt.longitude], {
        icon: pinIcon(colorOf(pt.layerId), false),
        title: pt.nama || pt.idpel || '',
      });
      if (pinMode === 'pins' && labelsOn) {
        m.bindTooltip(labelOf(pt), {
          permanent: true,
          direction: 'top',
          offset: [0, -12],
          className: 'pin-name-label',
        });
      }
      m.on('click', () => {
        setSelected(pt);
        setFlyTarget({ point: pt, seq: Date.now() });
      });
      return m;
    };

    if (pinMode === 'cluster') {
      const markers = active.map(makeMarker);
      const group = L.markerClusterGroup({
        showCoverageOnHover: false,
        maxClusterRadius: 45,
        chunkedLoading: true,
        iconCreateFunction: (c) => {
          const n = c.getChildCount();
          const size = n < 10 ? 34 : n < 50 ? 42 : 50;
          return L.divIcon({
            html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:rgba(37,99,235,.85);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;border:3px solid rgba(37,99,235,.35);box-shadow:0 2px 8px rgba(0,0,0,.3)">${n}</div>`,
            className: '',
            iconSize: L.point(size, size),
          });
        },
      });
      group.addLayers(markers);
      group.addTo(map);
      clusterRef.current = group;
      return;
    }

    const group = L.layerGroup().addTo(map);
    pinLayerRef.current = group;

    const renderViewport = () => {
      const bounds = map.getBounds().pad(0.2);
      group.clearLayers();
      markerIndexRef.current.clear();
      for (const pt of active) {
        if (!bounds.contains([pt.latitude, pt.longitude])) continue;
        const m = makeMarker(pt);
        group.addLayer(m);
        markerIndexRef.current.set(pt.id, m);
      }
    };

    renderViewport();
    map.on('moveend', renderViewport);
    return () => {
      map.off('moveend', renderViewport);
    };
  }, [filteredPoints, pinMode, layers, labelsOn]);

  // Fit bounds when a new upload adds points
  useEffect(() => {
    const map = mapRef.current;
    if (!map || filteredPoints.length === 0) return;
    const bounds = L.latLngBounds(filteredPoints.map((p) => [p.latitude, p.longitude] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points.length]);

  // Fly to selected point (from search or marker click)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !flyTarget) return;
    const pt = flyTarget.point;
    map.flyTo([pt.latitude, pt.longitude], Math.min(20, Math.max(map.getZoom(), 18)), { duration: 0.8 });
    map.once('moveend', () => {
      const marker = markerIndexRef.current.get(pt.id);
      if (!marker) return;
      marker.setIcon(pinIcon(colorOf(pt.layerId), true));
      window.setTimeout(() => marker.setIcon(pinIcon(colorOf(pt.layerId), false)), 2500);
    });
  }, [flyTarget, layers]);

  // Tile layer switching
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    tileLayerRef.current =
      tileMode === 'osm'
        ? L.tileLayer(OSM_URL, { maxNativeZoom: 19, maxZoom: 20, attribution: OSM_ATTR }).addTo(map)
        : L.tileLayer(SAT_URL, { maxNativeZoom: 17, maxZoom: 20, attribution: SAT_ATTR }).addTo(map);
    tileLayerRef.current.bringToBack();
  }, [tileMode]);

  // GPS watch
  const startGps = () => {
    if (!('geolocation' in navigator)) {
      setGpsErr('Perangkat tidak mendukung GPS');
      return;
    }
    setGpsActive(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setGpsErr(null);
        setGpsPos({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy });
        const map = mapRef.current;
        if (!map) return;
        const ll: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        if (userMarkerRef.current) {
          userMarkerRef.current.setLatLng(ll);
          accuracyCircleRef.current?.setLatLng(ll);
          accuracyCircleRef.current?.setRadius(pos.coords.accuracy);
        } else {
          userMarkerRef.current = L.marker(ll, {
            icon: L.divIcon({
              className: '',
              html: '<div class="pulse-dot"></div>',
              iconSize: [18, 18],
              iconAnchor: [9, 9],
            }),
            zIndexOffset: 1000,
          }).addTo(map);
          accuracyCircleRef.current = L.circle(ll, {
            radius: pos.coords.accuracy,
            color: '#2563eb',
            weight: 1,
            fillColor: '#3b82f6',
            fillOpacity: 0.15,
          }).addTo(map);
        }
        if (followRef.current) map.flyTo(ll, Math.min(20, Math.max(map.getZoom(), 16)), { duration: 0.6 });
      },
      (err) => {
        setGpsErr(
          err.code === err.PERMISSION_DENIED
            ? 'Izin lokasi ditolak. Aktifkan izin lokasi di browser.'
            : 'Lokasi tidak tersedia. Coba di area terbuka.',
        );
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
  };

  const stopGps = () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    userMarkerRef.current?.remove();
    accuracyCircleRef.current?.remove();
    userMarkerRef.current = null;
    accuracyCircleRef.current = null;
    setGpsActive(false);
    setGpsPos(null);
    setGpsErr(null);
    setFollowMe(false);
  };

  useEffect(() => () => {
    if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
  }, []);

  const handleFlyToMe = () => {
    if (!gpsPos) {
      if (!gpsActive) startGps();
      showToast('Mengambil posisi GPS…', 'ok');
      return;
    }
    mapRef.current?.flyTo([gpsPos.lat, gpsPos.lng], Math.min(19, mapRef.current?.getZoom() ?? 17), { duration: 0.8 });
  };

  const toggleFollow = () => {
    if (!gpsActive) {
      startGps();
      setFollowMe(true);
      showToast('Mode ikuti saya aktif', 'ok');
      return;
    }
    setFollowMe((f) => !f);
  };

  // Route (OSRM) from live GPS position to a target pin
  const clearRoute = () => {
    routeLineRef.current?.remove();
    routeLineRef.current = null;
    setRoute(null);
  };

  const handleRouteTo = async (pt: CustomerPoint) => {
    if (!gpsPos) {
      if (!gpsActive) startGps();
      showToast('Menunggu posisi GPS. Pastikan izin lokasi aktif.', 'err');
      return;
    }
    clearRoute();
    setRouting(true);
    const map = mapRef.current;
    if (!map) {
      setRouting(false);
      return;
    }
    const from: [number, number] = [gpsPos.lat, gpsPos.lng];
    const to: [number, number] = [pt.latitude, pt.longitude];
    const targetName = pt.nama || pt.idpel || 'titik tujuan';

    try {
      if (!navigator.onLine) throw new Error('offline');
      const ctrl = new AbortController();
      const timer = window.setTimeout(() => ctrl.abort(), 12000);
      const url = `${OSRM_BASE}/${gpsPos.lng},${gpsPos.lat};${pt.longitude},${pt.latitude}?overview=full&geometries=geojson`;
      const res = await fetch(url, { signal: ctrl.signal });
      window.clearTimeout(timer);
      if (!res.ok) throw new Error('http');
      const data = await res.json();
      const r = data?.routes?.[0];
      if (!r?.geometry?.coordinates) throw new Error('no-route');
      const coords = (r.geometry.coordinates as [number, number][]).map(
        (c) => [c[1], c[0]] as [number, number],
      );
      const line = L.polyline(coords, { color: '#1d4ed8', weight: 6, opacity: 0.9 }).addTo(map);
      routeLineRef.current = line;
      setRoute({ distanceM: r.distance, durationS: r.duration, fallback: false, targetName });
      map.fitBounds(line.getBounds(), { padding: [60, 60] });
    } catch {
      const dist = haversineM(from, to);
      const line = L.polyline([from, to], {
        color: '#1d4ed8',
        weight: 4,
        dashArray: '8 10',
        opacity: 0.85,
      }).addTo(map);
      routeLineRef.current = line;
      // Assume ~25 km/h average speed for the straight-line estimate
      setRoute({ distanceM: dist, durationS: (dist / 1000 / 25) * 3600, fallback: true, targetName });
      map.fitBounds(L.latLngBounds([from, to]), { padding: [60, 60] });
    } finally {
      setRouting(false);
    }
  };

  // File upload
  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    let totalLoaded = 0;
    let totalSkipped = 0;
    const newLayers: ExcelLayer[] = [];

    for (const file of Array.from(fileList)) {
      const layerId = makeLayerId();
      try {
        const result = await parseFile(file, layerId);
        if (result.points.length === 0 && result.skipped === 0) {
          showToast(`${file.name}: tidak ada baris data yang terbaca`, 'err');
          continue;
        }
        const layer: ExcelLayer = {
          id: layerId,
          fileName: file.name,
          uploadedAt: Date.now(),
          petugas: result.petugas,
          bln: result.bln,
          color: nextLayerColor([...layers, ...newLayers]),
          visible: true,
          pointCount: result.points.length,
          skippedCount: result.skipped,
        };
        await savePoints(layerId, result.points);
        newLayers.push(layer);
        totalLoaded += result.points.length;
        totalSkipped += result.skipped;
      } catch (err) {
        showToast(`${file.name}: ${err instanceof Error ? err.message : 'gagal dibaca'}`, 'err');
      }
    }

    if (newLayers.length > 0) {
      const updatedLayers = [...layers, ...newLayers];
      setLayers(updatedLayers);
      await saveLayers(updatedLayers);
      const layerIds = new Set(newLayers.map((l) => l.id));
      const pts = await Promise.all(newLayers.map((l) => loadPoints(l.id)));
      setPoints((prev) => [...prev, ...pts.flat()]);
      setVisibleLayerIds((prev) => new Set([...prev, ...layerIds]));
      setDrawerOpen(false);
      showToast(`${totalLoaded} titik dimuat${totalSkipped > 0 ? `, ${totalSkipped} baris tanpa koordinat dilewati` : ''}`, 'ok');
    }
    setUploading(false);
  };

  const handleLoadSample = async () => {
    setUploading(true);
    try {
      const layerId = makeLayerId();
      const { points: samplePoints, skipped } = await loadSampleData(
        'Contoh Data Pelanggan.xlsx',
        layerId,
        'Petugas Contoh',
        'JAN26',
      );
      const layer: ExcelLayer = {
        id: layerId,
        fileName: 'Contoh Data Pelanggan.xlsx',
        uploadedAt: Date.now(),
        petugas: 'Petugas Contoh',
        bln: 'JAN26',
        color: nextLayerColor(layers),
        visible: true,
        pointCount: samplePoints.length,
        skippedCount: skipped,
      };
      await savePoints(layerId, samplePoints);
      const updatedLayers = [...layers, layer];
      setLayers(updatedLayers);
      await saveLayers(updatedLayers);
      setPoints((prev) => [...prev, ...samplePoints]);
      setVisibleLayerIds((prev) => new Set([...prev, layerId]));
      setDrawerOpen(false);
      showToast(`${samplePoints.length} titik contoh dimuat`, 'ok');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memuat data contoh', 'err');
    } finally {
      setUploading(false);
    }
  };

  const toggleLayerVisible = async (layerId: string) => {
    setVisibleLayerIds((prev) => {
      const next = new Set(prev);
      if (next.has(layerId)) next.delete(layerId);
      else next.add(layerId);
      return next;
    });
    setLayers((prev) => {
      const updated = prev.map((l) => (l.id === layerId ? { ...l, visible: !l.visible } : l));
      void saveLayers(updated);
      return updated;
    });
  };

  const handleDeleteLayer = async (layerId: string) => {
    const layer = layers.find((l) => l.id === layerId);
    if (!layer) return;
    if (!window.confirm(`Hapus file "${layer.fileName}" beserta ${layer.pointCount} titiknya?`)) return;
    await deletePoints(layerId);
    const updated = layers.filter((l) => l.id !== layerId);
    setLayers(updated);
    await saveLayers(updated);
    setPoints((prev) => prev.filter((p) => p.layerId !== layerId));
    setVisibleLayerIds((prev) => {
      const next = new Set(prev);
      next.delete(layerId);
      return next;
    });
    showToast(`File "${layer.fileName}" dihapus`, 'ok');
  };

  const copyCoords = async (pt: CustomerPoint) => {
    try {
      await navigator.clipboard.writeText(formatCoord(pt.latitude, pt.longitude));
      showToast('Koordinat disalin', 'ok');
    } catch {
      showToast('Gagal menyalin koordinat', 'err');
    }
  };

  const gmapsUrl = (pt: CustomerPoint) =>
    `https://www.google.com/maps/search/?api=1&query=${pt.latitude},${pt.longitude}`;

  const activeCount = filteredPoints.length;

  const DetailRow = ({ label, value }: { label: string; value?: string }) =>
    value ? (
      <div>
        <dt className="text-xs font-medium text-slate-500">{label}</dt>
        <dd className="text-sm text-slate-800 font-medium">{value}</dd>
      </div>
    ) : null;

  return (
    <div className="fixed inset-0 flex flex-col bg-slate-100">
      {/* Map container fills the screen; search + FABs float above */}
      <div ref={containerRef} className="absolute inset-0 z-0" />

      {/* Top search bar */}
      <div className="absolute top-0 inset-x-0 z-20 p-3 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setSearchOpen(true);
              }}
              onFocus={() => setSearchOpen(true)}
              placeholder="Cari IDPEL, nama, nomor meter, alamat…"
              className="w-full h-11 pl-9 pr-9 rounded-full bg-white/95 shadow-lg text-sm outline-none border border-slate-200 focus:border-blue-500"
            />
            {search && (
              <button
                onClick={() => {
                  setSearch('');
                  setSearchOpen(false);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Hapus pencarian"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {(rbmOptions.length > 0 || garduOptions.length > 0) && (
            <button
              onClick={() => setFilterOpen((v) => !v)}
              className={`h-11 w-11 shrink-0 rounded-full shadow-lg flex items-center justify-center border ${
                filterRbm || filterGardu
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white/95 border-slate-200 text-slate-600'
              }`}
              aria-label="Filter"
            >
              <Layers className="w-5 h-5" />
            </button>
          )}
        </div>

        {searchOpen && searchResults.length > 0 && (
          <div className="pointer-events-auto mt-2 mx-1 rounded-2xl bg-white shadow-xl overflow-hidden max-h-64 overflow-y-auto">
            {searchResults.map((pt) => (
              <button
                key={pt.id}
                onClick={() => {
                  setSelected(pt);
                  setFlyTarget({ point: pt, seq: Date.now() });
                  setSearchOpen(false);
                }}
                className="w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-50 border-b border-slate-100 last:border-0"
              >
                <span className="mt-1 w-3 h-3 rounded-full shrink-0" style={{ background: colorOf(pt.layerId) }} />
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-900 truncate">{pt.nama || pt.idpel || 'Tanpa nama'}</span>
                  <span className="block text-xs text-slate-500 truncate">
                    {[pt.idpel, pt.alamat].filter(Boolean).join(' • ')}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}

        {filterOpen && (
          <div className="pointer-events-auto mt-2 mx-1 rounded-2xl bg-white shadow-xl p-4 space-y-3">
            {rbmOptions.length > 0 && (
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Kode RBM</span>
                <select
                  value={filterRbm}
                  onChange={(e) => setFilterRbm(e.target.value)}
                  className="mt-1 w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm"
                >
                  <option value="">Semua</option>
                  {rbmOptions.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </label>
            )}
            {garduOptions.length > 0 && (
              <label className="block">
                <span className="text-xs font-medium text-slate-500">Gardu</span>
                <select
                  value={filterGardu}
                  onChange={(e) => setFilterGardu(e.target.value)}
                  className="mt-1 w-full h-10 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm"
                >
                  <option value="">Semua</option>
                  {garduOptions.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </label>
            )}
            {(filterRbm || filterGardu) && (
              <button
                onClick={() => {
                  setFilterRbm('');
                  setFilterGardu('');
                }}
                className="text-sm text-blue-600 font-medium"
              >
                Reset filter
              </button>
            )}
          </div>
        )}
      </div>

      {/* Route banner */}
      {route && (
        <div className="absolute top-[68px] inset-x-0 z-30 px-3">
          <div className="rounded-2xl bg-blue-600 text-white shadow-xl px-4 py-3 flex items-center gap-3">
            <RouteIcon className="w-5 h-5 shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold">
                {formatDistance(route.distanceM)} • {formatDuration(route.durationS)}
              </p>
              <p className="text-xs opacity-90 truncate">
                {route.fallback
                  ? `Garis lurus ke ${route.targetName} (perkiraan, sedang offline)`
                  : `Rute kendaraan ke ${route.targetName}`}
              </p>
            </div>
            <button
              onClick={clearRoute}
              className="shrink-0 rounded-full bg-white/20 hover:bg-white/30 px-3 py-1.5 text-xs font-semibold transition"
            >
              Tutup Rute
            </button>
          </div>
        </div>
      )}

      {/* Status chip */}
      {activeCount > 0 && !route && (
        <div className="absolute top-16 inset-x-0 z-10 flex justify-center pointer-events-none">
          <span className="px-3 py-1 rounded-full bg-slate-900/70 text-white text-xs font-medium backdrop-blur">
            {activeCount} titik tampil
          </span>
        </div>
      )}

      {/* Floating action buttons (bottom-right) */}
      <div className="absolute bottom-4 right-3 z-20 flex flex-col items-end gap-2">
        <button
          onClick={() => setDrawerOpen(true)}
          className="h-11 w-11 rounded-full bg-white shadow-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 active:scale-95 transition"
          aria-label="Daftar file"
        >
          <FolderOpen className="w-5 h-5" />
        </button>
        <button
          onClick={() => setTileMode((t) => (t === 'osm' ? 'satellite' : 'osm'))}
          className="h-11 w-11 rounded-full bg-white shadow-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 active:scale-95 transition"
          aria-label="Mode peta"
        >
          {tileMode === 'osm' ? <Layers className="w-5 h-5" /> : <MapPin className="w-5 h-5" />}
        </button>
        <button
          onClick={() => setShowLabels((v) => !v)}
          className={`h-11 w-11 rounded-full shadow-lg border flex items-center justify-center active:scale-95 transition ${
            showLabels ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-600 border-slate-200'
          }`}
          aria-label="Label nama"
          title="Label Nama (tampil saat zoom ≥ 16)"
        >
          <Tag className="w-5 h-5" />
        </button>
        <button
          onClick={handleFlyToMe}
          className={`h-11 w-11 rounded-full shadow-lg border flex items-center justify-center active:scale-95 transition ${
            gpsActive ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-blue-600 border-slate-200'
          }`}
          aria-label="Lokasi saya"
        >
          <LocateFixed className="w-5 h-5" />
        </button>
        <button
          onClick={() => setShowClusterChoice((v) => !v)}
          className="h-11 w-11 rounded-full bg-white shadow-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 active:scale-95 transition"
          aria-label="Mode pin"
        >
          <MapPin className="w-5 h-5" />
        </button>
        <label className="h-14 w-14 rounded-full bg-emerald-600 text-white shadow-xl flex items-center justify-center hover:bg-emerald-700 active:scale-95 transition cursor-pointer">
          <UploadCloud className="w-6 h-6" />
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.currentTarget.value = '';
            }}
          />
        </label>
      </div>

      {/* Cluster mode dropdown */}
      {showClusterChoice && (
        <div className="absolute bottom-4 right-[68px] z-20 rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden">
          {(['pins', 'cluster'] as PinMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => {
                setPinMode(mode);
                setShowClusterChoice(false);
              }}
              className={`block w-full text-left px-4 py-2.5 text-sm whitespace-nowrap ${
                pinMode === mode ? 'bg-blue-50 text-blue-700 font-medium' : 'text-slate-700'
              }`}
            >
              {mode === 'pins' ? 'Pin Biasa' : 'Cluster'}
            </button>
          ))}
        </div>
      )}

      {/* Follow-me toggle chip when GPS active */}
      {gpsActive && (
        <div className="absolute bottom-4 left-3 z-20">
          <button
            onClick={toggleFollow}
            className={`flex items-center gap-2 px-4 h-10 rounded-full shadow-lg text-sm font-medium transition ${
              followMe ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 border border-slate-200'
            }`}
          >
            <Crosshair className="w-4 h-4" />
            {followMe ? 'Ikuti Saya: Aktif' : 'Ikuti Saya'}
          </button>
        </div>
      )}

      {gpsErr && (
        <div className="absolute bottom-16 left-3 z-20 max-w-[70%] rounded-xl bg-red-600 text-white text-xs px-3 py-2 shadow-lg">
          {gpsErr}
        </div>
      )}

      {/* Onboarding */}
      {!loading && layers.length === 0 && (
        <div className="absolute inset-0 z-30 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl p-6 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <MapPin className="w-7 h-7 text-emerald-600" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">Peta Titik Pelanggan</h1>
            <p className="mt-2 text-sm text-slate-500 leading-relaxed">
              Unggah file Excel berisi titik pelanggan untuk melihat semua lokasi di peta.
              Data tersimpan di perangkat dan tetap bisa dibuka tanpa internet.
            </p>
            <div className="mt-6 space-y-3">
              <label className="flex items-center justify-center gap-2 w-full h-12 rounded-xl bg-emerald-600 text-white font-semibold cursor-pointer hover:bg-emerald-700 active:scale-[.98] transition">
                <UploadCloud className="w-5 h-5" />
                Upload File Excel (.xlsx / .csv)
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleFiles(e.target.files);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
              <button
                onClick={handleLoadSample}
                disabled={uploading}
                className="w-full h-12 rounded-xl bg-slate-100 text-slate-700 font-medium hover:bg-slate-200 active:scale-[.98] transition disabled:opacity-50"
              >
                Muat Data Contoh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* File drawer */}
      {drawerOpen && (
        <div className="absolute inset-0 z-40 flex">
          <div className="flex-1 bg-slate-900/40 backdrop-blur-sm" onClick={() => setDrawerOpen(false)} />
          <div className="w-full max-w-sm h-full bg-white shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-4 h-14 border-b border-slate-100">
              <h2 className="font-semibold text-slate-900">Daftar File</h2>
              <button onClick={() => setDrawerOpen(false)} className="p-2 rounded-full hover:bg-slate-100" aria-label="Tutup">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {layers.length === 0 && (
                <p className="text-sm text-slate-400 text-center py-8">Belum ada file diunggah.</p>
              )}
              {layers.map((layer) => (
                <div key={layer.id} className="rounded-2xl border border-slate-200 p-3">
                  <div className="flex items-start gap-2">
                    <button
                      onClick={() => toggleLayerVisible(layer.id)}
                      className={`mt-0.5 p-1 rounded-full ${visibleLayerIds.has(layer.id) ? 'text-blue-600' : 'text-slate-300'}`}
                      aria-label={visibleLayerIds.has(layer.id) ? 'Sembunyikan' : 'Tampilkan'}
                    >
                      {visibleLayerIds.has(layer.id) ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{layer.fileName}</p>
                      <p className="text-xs text-slate-500">
                        {layer.petugas || 'Petugas tidak diketahui'}
                        {layer.bln ? ` • ${layer.bln}` : ''} • {layer.pointCount} titik
                        {layer.skippedCount > 0 ? ` • ${layer.skippedCount} dilewati` : ''}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteLayer(layer.id)}
                      className="p-1.5 rounded-full text-slate-300 hover:text-red-600 hover:bg-red-50"
                      aria-label="Hapus file"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-3 border-t border-slate-100">
              <label className="flex items-center justify-center gap-2 w-full h-12 rounded-xl bg-emerald-600 text-white font-semibold cursor-pointer hover:bg-emerald-700 active:scale-[.98] transition">
                <UploadCloud className="w-5 h-5" />
                Upload File Excel
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleFiles(e.target.files);
                    e.currentTarget.value = '';
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* Bottom sheet detail */}
      {selected && (
        <div className="absolute inset-x-0 bottom-0 z-40">
          <div className="absolute inset-x-0 -top-14 h-14 flex items-center justify-center" onClick={() => setSelected(null)}>
            <div className="w-16 h-1.5 rounded-full bg-white/80" />
          </div>
          <div className="bg-white rounded-t-3xl shadow-2xl max-h-[70dvh] overflow-y-auto">
            <div className="sticky top-0 bg-white/95 backdrop-blur px-4 pt-4 pb-3 border-b border-slate-100 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 truncate">{selected.nama || 'Tanpa Nama'}</p>
                <p className="text-xs text-slate-500">
                  {selected.idpel ? `IDPEL ${selected.idpel}` : 'IDPEL tidak ada'}
                  {selected.petugas ? ` • ${selected.petugas}` : selected.ptgs ? ` • ${selected.ptgs}` : ''}
                </p>
              </div>
              <button onClick={() => setSelected(null)} className="p-2 rounded-full hover:bg-slate-100" aria-label="Tutup">
                <ChevronDown className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-4 py-4">
              <DetailRow label="Nama" value={selected.nama} />
              <DetailRow label="IDPEL" value={selected.idpel} />
              <DetailRow label="Nomor Meter" value={selected.nomorMeter} />
              <DetailRow label="Tarif / Daya" value={[selected.trf, selected.daya].filter(Boolean).join(' / ') || undefined} />
              <DetailRow label="Gardu" value={selected.gardu} />
              <DetailRow label="Kode RBM" value={selected.kodeRbm} />
              <DetailRow label="Langkah" value={selected.langkah} />
              <DetailRow label="Sisipan" value={selected.sisipan} />
              <DetailRow label="UNITUP" value={selected.unitup} />
              <DetailRow label="KDDK" value={selected.kddk} />
              <div className="col-span-2">
                <DetailRow label="Alamat" value={selected.alamat} />
              </div>
              <div className="col-span-2">
                <DetailRow label="Koordinat" value={formatCoord(selected.latitude, selected.longitude)} />
              </div>
            </dl>
            <div className="px-4 pb-6 pt-1 grid grid-cols-1 gap-2">
              <a
                href={gmapsUrl(selected)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 h-12 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 active:scale-[.98] transition"
              >
                <Navigation className="w-5 h-5" />
                Buka di Google Maps
              </a>
              <button
                onClick={() => handleRouteTo(selected)}
                disabled={routing}
                className="flex items-center justify-center gap-2 h-12 rounded-xl bg-emerald-600 text-white font-semibold hover:bg-emerald-700 active:scale-[.98] transition disabled:opacity-60"
              >
                <RouteIcon className="w-5 h-5" />
                {routing ? 'Mencari rute…' : 'Rute di Peta'}
              </button>
              <button
                onClick={() => copyCoords(selected)}
                className="flex items-center justify-center gap-2 h-12 rounded-xl bg-slate-100 text-slate-700 font-medium hover:bg-slate-200 active:scale-[.98] transition"
              >
                <Copy className="w-5 h-5" />
                Salin Koordinat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Uploading overlay */}
      {uploading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm">
          <div className="rounded-2xl bg-white px-6 py-5 shadow-2xl flex items-center gap-3">
            <span className="w-5 h-5 border-[3px] border-blue-600 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-medium text-slate-700">Memproses file…</span>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="absolute top-16 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-xl text-sm font-medium text-white ${
              toast.kind === 'ok' ? 'bg-emerald-600' : 'bg-red-600'
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
