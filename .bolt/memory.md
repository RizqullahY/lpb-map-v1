# Project memory

## Product intent & audience

- PWA "Peta Titik Pelanggan" (Bahasa Indonesia) for field officers (PLN electricity customers) to visualize customer locations from Excel on an interactive map, replacing Google My Maps.
- Users work offline in the field, often on older/low-end Android phones; files ~500 rows, possibly multiple files to cover absent colleagues.
- Built with Vite + React, all processing 100% client-side (no backend).

## Brand personality & voice

- Practical, tool-like, field-worker friendly; all UI copy in Indonesian.
- Toast/status messages use a plain informative pattern, e.g. "485 titik dimuat, 15 baris tanpa koordinat dilewati".

## Visual design & UX direction

- Mobile-first: full-viewport map (`100dvh`), floating top search bar, floating action buttons bottom-right (Upload Excel, Daftar File/Layer, Lokasi Saya, Mode Satelit, Label Nama toggle), bottom sheet for pin details.
- Slide-over drawer/modal for file/layer management: filename, detected PETUGAS/PTGS, BLN, point count, per-layer color, show/hide checkbox, delete.
- Onboarding card on first launch (no files): big "Upload File Excel (.xlsx / .csv)" + "Muat Data Contoh" buttons.
- Pulsing blue GPS dot with accuracy circle; "Lokasi Saya" fly-to button and "Ikuti Saya" auto-follow toggle.
- Distinct marker colors per uploaded file/layer; normal-pin mode renders only in-viewport markers; optional cluster mode toggle.
- Map tile switcher: Peta Standar (OSM) / Satelit (Esri World Imagery).
- Search bar filters by IDPEL, NAMA, NOMOR_METER, ALAMAT; selecting a result flies to pin and opens details. Optional filter dropdowns for KODE RBM / GARDU appear only if columns exist.
- Zoom-aware NAMA (+LANGKAH) floating labels above pins, visible at zoom ≥ 16; manual "Label Nama" toggle overrides.
- Route line (bold blue polyline) from live GPS to target pin with floating top banner showing distance/time and "Tutup Rute" button; offline fallback draws dashed straight line.

## Decisions, constraints & rationale

- Libraries: Leaflet (vanilla, no react-leaflet) + OSM tiles, `leaflet.markercluster` (toggleable), SheetJS (`xlsx`) for parsing, `idb-keyval` for IndexedDB persistence, `vite-plugin-pwa`; no extra UI/icon/theme packages beyond stack defaults (per `.bolt/prompt`).
- Tile over-zoom limits to prevent blank/gray map at high zoom: OSM `maxNativeZoom 19`/`maxZoom 20`; Esri World Imagery `maxNativeZoom 17`/`maxZoom 20`. All fly-to/zoom actions capped at max level.
- Pin routing uses free OSRM API (`router.project-osrm.org` route/v1/driving, overview=full, geojson); offline/error falls back to dashed straight line with estimated distance. External "Buka di Google Maps" button kept alongside new "Rute di Peta" in the pin sheet.
- Performance: viewport-based marker rendering (rebuild on `moveend`, with edge margin) in normal-pin mode; cluster mode handles many points natively.
- Excel columns matched case-insensitively: NO/NOMOR, UNITUP, IDPEL, NOMOR_METER, NAMA, ALAMAT, TRF, DAYA, KDDK, GARDU, LATITUDE, LONGITUDE, PETUGAS, KODE RBM, PTGS, BLN, HBC, LANGKAH, SISIPAN.
- Coordinate parsing: handle comma vs dot decimals, trim whitespace; skip rows with missing/invalid/`0` lat/lng without crashing; report skipped count via toast/badge.
- Auto `fitBounds` to all active points after upload.
- Pin popup (bottom sheet) fields: NAMA, IDPEL, NOMOR_METER, ALAMAT, TRF/DAYA, GARDU, KODE RBM, LANGKAH, SISIPAN, PETUGAS; buttons "Buka di Google Maps", "Rute di Peta", "Salin Koordinat".
- GPS via `navigator.geolocation.watchPosition` with high accuracy; requires browser location permission; fixed stale-state bug in "Ikuti Saya" callback.
- Offline: dataset persists in IndexedDB across reloads; viewed map tiles cached so work areas render offline.
- Sample data generator includes deliberately broken coordinate rows to test skip logic.
- markercluster v2 renamed its CSS files; imports/types were adjusted accordingly.
- TypeScript: capture map instance in local `const` before nested `renderViewport` closure (null-narrowing issue with `mapRef.current`).

## Open questions & assumptions

- Assumes rows missing coordinates are acceptable to silently skip with a count summary (no manual review UI yet).
- Filter by KODE RBM / GARDU is optional and depends on column presence in data.
- No built-in map-area download for fully offline new regions (only viewed tiles are cached) — may need explicit tile pre-caching if field coverage is poor.
- GPS accuracy depends on device; no fallback to manual positioning implemented.
- OSRM routing requires connectivity; assumes straight-line fallback is acceptable when offline.
- Viewport-based rendering only applies in normal-pin mode; cluster mode assumed performant enough for many files.