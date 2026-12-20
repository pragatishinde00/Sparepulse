import { useEffect, useRef } from 'react';
import L from 'leaflet';

export function MapPinPicker({
  lat,
  lng,
  onChange,
  heightClass = 'h-60',
}: {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
  heightClass?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  useEffect(() => {
    if (!ref.current || mapRef.current) return;
    const map = L.map(ref.current, { center: [lat, lng], zoom: 13 });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 18,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'sp-pin-wrapper',
      html: `<div style="width:22px;height:22px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.35)"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
    const mk = L.marker([lat, lng], { icon: pinIcon, draggable: true }).addTo(map);
    mk.on('dragend', () => {
      const p = mk.getLatLng();
      onChange(Number(p.lat.toFixed(5)), Number(p.lng.toFixed(5)));
    });
    map.on('click', (e) => {
      mk.setLatLng(e.latlng);
      onChange(Number(e.latlng.lat.toFixed(5)), Number(e.latlng.lng.toFixed(5)));
    });

    mapRef.current = map;
    markerRef.current = mk;
    window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (markerRef.current && mapRef.current) {
      markerRef.current.setLatLng([lat, lng]);
    }
  }, [lat, lng]);

  return (
    <div className={`w-full rounded-xl overflow-hidden border ${heightClass}`} style={{ borderColor: 'var(--sp-border-strong)' }}>
      <div ref={ref} className="w-full h-full" aria-label="Click or drag pin to pick coordinates" />
    </div>
  );
}
