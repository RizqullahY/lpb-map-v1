import { useCallback, useEffect, useRef, useState } from 'react';
import type L from 'leaflet';

export interface GpsPosition {
  lat: number;
  lng: number;
  acc: number;
}

export function useGps(mapRef: React.RefObject<L.Map | null>) {
  const watchIdRef = useRef<number | null>(null);
  const followRef = useRef(false);

  const [gpsPos, setGpsPos] = useState<GpsPosition | null>(null);
  const [gpsErr, setGpsErr] = useState<string | null>(null);
  const [followMe, setFollowMe] = useState(false);
  const [gpsActive, setGpsActive] = useState(false);

  useEffect(() => {
    followRef.current = followMe;
  }, [followMe]);

  const startWatch = useCallback(() => {
    if (watchIdRef.current !== null || !('geolocation' in navigator)) return;
    setGpsActive(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const next: GpsPosition = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          acc: pos.coords.accuracy,
        };
        setGpsPos(next);
        setGpsErr(null);
        if (followRef.current && mapRef.current) {
          mapRef.current.panTo([next.lat, next.lng], { animate: true });
        }
      },
      (err) => {
        setGpsErr(
          err.code === 1
            ? 'Izin lokasi ditolak. Aktifkan GPS di pengaturan browser.'
            : 'Tidak dapat memperoleh lokasi GPS.'
        );
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
    );
  }, [mapRef]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const handleFlyToMe = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsErr('Browser tidak mendukung GPS.');
      return;
    }
    startWatch();
    if (gpsPos && mapRef.current) {
      mapRef.current.flyTo([gpsPos.lat, gpsPos.lng], 17, { duration: 0.6 });
    } else {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next: GpsPosition = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            acc: pos.coords.accuracy,
          };
          setGpsPos(next);
          setGpsErr(null);
          mapRef.current?.flyTo([next.lat, next.lng], 17, { duration: 0.6 });
        },
        () => setGpsErr('Menunggu sinyal GPS…'),
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  }, [gpsPos, mapRef, startWatch]);

  const toggleFollow = useCallback(() => {
    setFollowMe((prev) => {
      const next = !prev;
      if (next && gpsPos && mapRef.current) {
        mapRef.current.panTo([gpsPos.lat, gpsPos.lng], { animate: true });
      }
      return next;
    });
  }, [gpsPos, mapRef]);

  return {
    gpsPos,
    gpsErr,
    followMe,
    gpsActive,
    handleFlyToMe,
    toggleFollow,
  };
}
