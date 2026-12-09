import { useCallback, useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import type { CustomerPoint } from '@/lib/types';
import {
  ActiveRoute,
  OSM_ATTR,
  OSM_URL,
  OSRM_BASE,
  SAT_ATTR,
  SAT_URL,
  TileMode,
  formatCoord,
  haversineM,
  pinIcon,
} from '@/lib/geo';
import { useMapData } from '@/hooks/useMapData';
import { useGps } from '@/hooks/useGps';
import { SearchFilterBar } from '@/components/SearchFilterBar';
import { MapControls } from '@/components/MapControls';
import { FileDrawer } from '@/components/FileDrawer';
import { CustomerSheet } from '@/components/CustomerSheet';
import { OnboardingModal } from '@/components/OnboardingModal';

export default function MapPage() {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const pinLayerRef = useRef<L.LayerGroup | null>(null);
  const markerIndexRef = useRef(new Map<string, L.Marker>());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const routeLineRef = useRef<L.Polyline | null>(null);

  const {
    layers,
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
  } = useMapData();

  const { gpsPos, gpsErr, followMe, gpsActive, handleFlyToMe, toggleFollow } =
    useGps(mapRef);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tileMode, setTileMode] = useState<TileMode>('osm');
  const [searchOpen, setSearchOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [selected, setSelected] = useState<CustomerPoint | null>(null);
  const [flyTarget, setFlyTarget] = useState<{
    point: CustomerPoint;
    seq: number;
  } | null>(null);
  const [zoom, setZoom] = useState(0);
  const [showLabels, setShowLabels] = useState(true);
  const [route, setRoute] = useState<ActiveRoute | null>(null);
  const [routing, setRouting] = useState(false);
  const [draggingFile, setDraggingFile] = useState(false);

  const labelsOn = showLabels && zoom >= 16;

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [-2.5, 118],
      zoom: 5,
      zoomControl: false,
    });
    L.control.zoom({ position: 'bottomleft' }).addTo(map);
    const tile = L.tileLayer(OSM_URL, {
      attribution: OSM_ATTR,
      maxZoom: 19,
    }).addTo(map);
    const pinGroup = L.layerGroup().addTo(map);

    map.on('zoomend', () => setZoom(map.getZoom()));
    map.on('click', () => {
      setSearchOpen(false);
      setFilterOpen(false);
    });
    setZoom(map.getZoom());

    mapRef.current = map;
    tileLayerRef.current = tile;
    pinLayerRef.current = pinGroup;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Switch tile layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) map.removeLayer(tileLayerRef.current);
    const url = tileMode === 'osm' ? OSM_URL : SAT_URL;
    const attr = tileMode === 'osm' ? OSM_ATTR : SAT_ATTR;
    tileLayerRef.current = L.tileLayer(url, {
      attribution: attr,
      maxZoom: 19,
    }).addTo(map);
  }, [tileMode]);

  // Render customer markers
  useEffect(() => {
    const group = pinLayerRef.current;
    if (!group) return;
    group.clearLayers();
    markerIndexRef.current.clear();

    for (const pt of filteredPoints) {
      const isSelected = selected?.id === pt.id;
      const marker = L.marker([pt.latitude, pt.longitude], {
        icon: pinIcon(colorOf(pt.layerId), isSelected),
      });
      marker.on('click', () => setSelected(pt));
      if (labelsOn && pt.nama) {
        marker.bindTooltip(pt.nama, {
          permanent: true,
          direction: 'top',
          offset: [0, -18],
          className: 'pin-name-label',
        });
      }
      group.addLayer(marker);
      markerIndexRef.current.set(pt.id, marker);
    }
  }, [filteredPoints, selected, labelsOn, colorOf]);

  // Fly to selected search result
  useEffect(() => {
    if (!flyTarget || !mapRef.current) return;
    const { point } = flyTarget;
    mapRef.current.flyTo([point.latitude, point.longitude], 17, {
      duration: 0.6,
    });
  }, [flyTarget]);

  // Render user GPS marker & accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !gpsPos) return;
    const latlng: [number, number] = [gpsPos.lat, gpsPos.lng];

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker(latlng, {
        icon: L.divIcon({
          className: '',
          html: '<div class="pulse-dot"></div>',
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        }),
        zIndexOffset: 1000,
      }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng(latlng);
    }

    if (!accuracyCircleRef.current) {
      accuracyCircleRef.current = L.circle(latlng, {
        radius: gpsPos.acc,
        color: '#0f766e',
        fillColor: '#0f766e',
        fillOpacity: 0.1,
        weight: 1,
      }).addTo(map);
    } else {
      accuracyCircleRef.current.setLatLng(latlng);
      accuracyCircleRef.current.setRadius(gpsPos.acc);
    }
  }, [gpsPos]);

  const clearRoute = useCallback(() => {
    if (routeLineRef.current && mapRef.current) {
      mapRef.current.removeLayer(routeLineRef.current);
      routeLineRef.current = null;
    }
    setRoute(null);
  }, []);

  const handleRouteTo = useCallback(
    async (pt: CustomerPoint) => {
      const map = mapRef.current;
      if (!map) return;

      let origin: [number, number] | null = gpsPos
        ? [gpsPos.lat, gpsPos.lng]
        : null;

      if (!origin && 'geolocation' in navigator) {
        try {
          const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              enableHighAccuracy: true,
              timeout: 8000,
            })
          );
          origin = [pos.coords.latitude, pos.coords.longitude];
        } catch {
          origin = null;
        }
      }

      if (!origin) {
        const c = map.getCenter();
        origin = [c.lat, c.lng];
        showToast('GPS tidak aktif, rute dihitung dari tengah peta', 'err');
      }

      const dest: [number, number] = [pt.latitude, pt.longitude];
      const targetName = pt.nama || pt.idpel || 'Pelanggan';
      setRouting(true);
      clearRoute();

      try {
        const url = `${OSRM_BASE}/${origin[1]},${origin[0]};${dest[1]},${dest[0]}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('OSRM error');
        const data = await res.json();
        const r = data.routes?.[0];
        if (!r?.geometry?.coordinates) throw new Error('No route');

        const coords: [number, number][] = r.geometry.coordinates.map(
          ([lng, lat]: [number, number]) => [lat, lng]
        );
        routeLineRef.current = L.polyline(coords, {
          color: '#0f766e',
          weight: 5,
          opacity: 0.9,
        }).addTo(map);
        map.fitBounds(routeLineRef.current.getBounds(), { padding: [48, 48] });
        setRoute({
          distanceM: r.distance,
          durationS: r.duration,
          fallback: false,
          targetName,
        });
      } catch {
        const dist = haversineM(origin, dest);
        routeLineRef.current = L.polyline([origin, dest], {
          color: '#0f766e',
          weight: 4,
          dashArray: '8 8',
        }).addTo(map);
        map.fitBounds(routeLineRef.current.getBounds(), { padding: [48, 48] });
        setRoute({
          distanceM: dist,
          durationS: dist / 8.33,
          fallback: true,
          targetName,
        });
      } finally {
        setRouting(false);
        setSelected(null);
      }
    },
    [gpsPos, clearRoute, showToast]
  );

  const copyCoords = useCallback(
    async (pt: CustomerPoint) => {
      try {
        await navigator.clipboard.writeText(
          formatCoord(pt.latitude, pt.longitude)
        );
        showToast('Koordinat disalin');
      } catch {
        showToast('Gagal menyalin koordinat', 'err');
      }
    },
    [showToast]
  );

  const flyToPoint = useCallback((pt: CustomerPoint) => {
    mapRef.current?.flyTo([pt.latitude, pt.longitude], 15, { duration: 0.6 });
  }, []);

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingFile(true);
      }}
      onDragLeave={() => setDraggingFile(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDraggingFile(false);
        handleFiles(e.dataTransfer.files, flyToPoint);
      }}
    >
      <div ref={containerRef} className="w-full h-full" />

      <SearchFilterBar
        search={search}
        onSearchChange={setSearch}
        searchOpen={searchOpen}
        onSearchOpenChange={setSearchOpen}
        searchResults={searchResults}
        onSelectPoint={(pt) => {
          setSelected(pt);
          setFlyTarget({ point: pt, seq: Date.now() });
        }}
        colorOf={colorOf}
        filterOpen={filterOpen}
        onFilterOpenChange={setFilterOpen}
        filterRbm={filterRbm}
        onFilterRbmChange={setFilterRbm}
        filterGardu={filterGardu}
        onFilterGarduChange={setFilterGardu}
        rbmOptions={rbmOptions}
        garduOptions={garduOptions}
      />

      <MapControls
        tileMode={tileMode}
        onToggleTileMode={() =>
          setTileMode((t) => (t === 'osm' ? 'satellite' : 'osm'))
        }
        showLabels={showLabels}
        onToggleLabels={() => setShowLabels((v) => !v)}
        gpsActive={gpsActive}
        followMe={followMe}
        gpsErr={gpsErr}
        onFlyToMe={handleFlyToMe}
        onToggleFollow={toggleFollow}
        onOpenDrawer={() => setDrawerOpen(true)}
        onUploadFiles={(files) => handleFiles(files, flyToPoint)}
        route={route}
        onClearRoute={clearRoute}
        activeCount={filteredPoints.length}
        layerCount={layers.length}
      />

      <OnboardingModal
        visible={!loading && layers.length === 0}
        uploading={uploading}
        onUploadFiles={(files) => handleFiles(files, flyToPoint)}
        onLoadSample={() => handleLoadSample(flyToPoint)}
      />

      <FileDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        layers={layers}
        visibleLayerIds={visibleLayerIds}
        onToggleVisible={toggleLayerVisible}
        onDeleteLayer={handleDeleteLayer}
        onUploadFiles={(files) => handleFiles(files, flyToPoint)}
      />

      <CustomerSheet
        point={selected}
        onClose={() => setSelected(null)}
        onRouteTo={handleRouteTo}
        onCopyCoords={copyCoords}
        routing={routing}
      />

      {draggingFile && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-teal-900/30 border-4 border-dashed border-teal-600 pointer-events-none">
          <div className="rounded-xl bg-white px-6 py-4 shadow-lg text-sm font-semibold text-teal-800">
            Lepaskan file Excel / CSV untuk memuat titik pelanggan
          </div>
        </div>
      )}

      {uploading && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/45">
          <div className="rounded-xl bg-white px-5 py-4 shadow-lg flex items-center gap-3">
            <span className="w-5 h-5 border-[3px] border-teal-700 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-medium text-slate-700">
              Memproses file…
            </span>
          </div>
        </div>
      )}

      {toast && (
        <div className="absolute top-16 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
          <div
            className={`px-4 py-2.5 rounded-xl shadow-md text-sm font-medium text-white ${
              toast.kind === 'ok' ? 'bg-teal-700' : 'bg-red-600'
            }`}
          >
            {toast.msg}
          </div>
        </div>
      )}
    </div>
  );
}
