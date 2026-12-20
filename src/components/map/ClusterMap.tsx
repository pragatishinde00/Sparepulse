import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { AlertTriangle, MapPin, RefreshCw } from 'lucide-react';
import type { Organisation, RankedMatch } from '../../types';
import { formatInr } from '../../lib/format';

interface BasePinProps {
  centerLat: number;
  centerLng: number;
  centerLabel: string;
  radiusKm?: number;
  heightClass?: string;
}

interface MatchMapProps extends BasePinProps {
  mode?: 'matches';
  matches: RankedMatch[];
  selectedItemId: string | null;
  onSelectMatch: (itemId: string) => void;
}

interface OrgMapProps extends BasePinProps {
  mode: 'organisations';
  organisations: Organisation[];
  selectedOrgId: string | null;
  onSelectOrg: (orgId: string) => void;
}

export function ClusterMap(props: MatchMapProps | OrgMapProps) {
  const {
    centerLat,
    centerLng,
    centerLabel,
    radiusKm = 10,
    heightClass = 'h-[440px] xl:h-[540px]',
  } = props;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const originRef = useRef<L.Marker | null>(null);
  const markerMapRef = useRef<Map<string, L.Marker>>(new Map());
  const errCountRef = useRef(0);
  const [tileFailed, setTileFailed] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 12,
      zoomControl: true,
    });
    const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    });
    tiles.on('tileerror', () => {
      errCountRef.current += 1;
      if (errCountRef.current >= 3) setTileFailed(true);
    });
    tiles.on('tileload', () => {
      if (errCountRef.current > 0) {
        errCountRef.current = 0;
        setTileFailed(false);
      }
    });
    tiles.addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    window.setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
      circleRef.current = null;
      originRef.current = null;
      markerMapRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (circleRef.current) {
      circleRef.current.setLatLng([centerLat, centerLng]).setRadius(radiusKm * 1000);
    } else {
      circleRef.current = L.circle([centerLat, centerLng], {
        radius: radiusKm * 1000,
        color: '#2563EB',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#2563EB',
        fillOpacity: 0.08,
      }).addTo(map);
    }

    const originIcon = L.divIcon({
      className: 'sp-pin-wrapper',
      html: `<div class="sp-pulse-ring relative flex items-center justify-center w-8 h-8 rounded-full bg-red-600 text-white border-2 border-white shadow-md font-bold text-[10px]">HQ</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });
    if (originRef.current) {
      originRef.current.setLatLng([centerLat, centerLng]).setPopupContent(`<strong>Origin</strong><br/>${centerLabel}`);
    } else {
      originRef.current = L.marker([centerLat, centerLng], { icon: originIcon, zIndexOffset: 1000 })
        .bindPopup(`<strong>Origin</strong><br/>${centerLabel}`)
        .addTo(map);
    }
  }, [centerLat, centerLng, centerLabel, radiusKm]);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    markerMapRef.current.clear();
    const bounds: L.LatLngExpression[] = [[centerLat, centerLng]];
    const seen = new Map<string, number>();

    if (props.mode === 'organisations') {
      props.organisations.forEach((org) => {
        const isSel = org.id === props.selectedOrgId;
        const bg = org.verificationStatus === 'verified' ? '#10B981' : '#2563EB';
        const icon = L.divIcon({
          className: 'sp-pin-wrapper',
          html: `<div style="display:flex;align-items:center;justify-content:center;width:${isSel ? 34 : 28}px;height:${isSel ? 34 : 28}px;border-radius:9999px;background:${bg};color:#fff;border:${isSel ? '3px solid #0F172A' : '2px solid #fff'};box-shadow:0 4px 10px rgba(15,23,42,0.28);font-weight:700;font-size:10px">${org.orgType === 'repair_shop' ? 'RP' : 'DL'}</div>`,
          iconSize: [isSel ? 34 : 28, isSel ? 34 : 28],
          iconAnchor: [isSel ? 17 : 14, isSel ? 17 : 14],
        });
        bounds.push([org.lat, org.lng]);
        const mk = L.marker([org.lat, org.lng], { icon })
          .bindPopup(
            `<div style="min-width:190px;line-height:1.35">
              <strong style="font-size:13px">${org.name}</strong><br/>
              <span style="font-size:11px;color:${bg};font-weight:700">${org.verificationStatus === 'verified' ? 'Verified' : 'Pending'} · ${org.orgType.replace('_', ' ')}</span><br/>
              <span style="font-size:11px;opacity:0.8">${org.zone} · Avg ${org.avgResponseMin} min · ★ ${org.rating}</span>
            </div>`
          )
          .on('click', () => props.onSelectOrg(org.id));
        mk.addTo(layer);
        markerMapRef.current.set(org.id, mk);
      });
    } else {
      props.matches.forEach((m) => {
        const key = `${m.item.lat.toFixed(4)},${m.item.lng.toFixed(4)}`;
        const count = seen.get(key) || 0;
        seen.set(key, count + 1);
        const lat = m.item.lat + (count ? Math.sin(count * 2.1) * 0.002 : 0);
        const lng = m.item.lng + (count ? Math.cos(count * 2.1) * 0.002 : 0);
        bounds.push([lat, lng]);

        const isSel = m.item.id === props.selectedItemId;
        const bg =
          m.matchLabel === 'Exact Match'
            ? '#10B981'
            : m.matchLabel === 'Similar Match'
              ? '#2563EB'
              : '#D97706';

        const icon = L.divIcon({
          className: 'sp-pin-wrapper',
          html: `<div style="display:flex;align-items:center;justify-content:center;width:${isSel ? 34 : 28}px;height:${isSel ? 34 : 28}px;border-radius:9999px;background:${bg};color:#fff;border:${isSel ? '3px solid #0F172A' : '2px solid #fff'};box-shadow:0 4px 10px rgba(15,23,42,0.28);font-weight:700;font-size:11px">${m.score.totalScore}</div>`,
          iconSize: [isSel ? 34 : 28, isSel ? 34 : 28],
          iconAnchor: [isSel ? 17 : 14, isSel ? 17 : 14],
        });

        const mk = L.marker([lat, lng], { icon, zIndexOffset: isSel ? 900 : m.score.totalScore })
          .bindPopup(
            `<div style="min-width:210px;line-height:1.35">
              <div style="font-size:10px;font-weight:700;color:${bg};text-transform:uppercase">${m.matchLabel} · ${m.score.totalScore}/100</div>
              <div style="font-weight:700;font-size:13px">${m.item.partName}</div>
              <div style="font-family:monospace;font-size:11px;opacity:0.75">${m.item.partNumber || 'No P/N'}</div>
              <div style="font-size:12px;margin-top:3px">${m.item.supplierName}</div>
              <div style="font-size:11px;opacity:0.8">${m.distanceKm.toFixed(1)} km · ~${m.etaMin} min · ${formatInr(m.item.unitPrice)}</div>
            </div>`
          )
          .on('click', () => props.onSelectMatch(m.item.id));
        mk.addTo(layer);
        markerMapRef.current.set(m.item.id, mk);
      });
    }

    const selId = props.mode === 'organisations' ? props.selectedOrgId : props.selectedItemId;
    if (bounds.length > 1 && !selId) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 13 });
    }
  }, [props, centerLat, centerLng]);

  useEffect(() => {
    const map = mapRef.current;
    const selId = props.mode === 'organisations' ? props.selectedOrgId : props.selectedItemId;
    if (!map || !selId) return;
    const mk = markerMapRef.current.get(selId);
    if (mk) {
      map.flyTo(mk.getLatLng(), Math.max(map.getZoom(), 13), { duration: 0.4 });
      mk.openPopup();
    }
  }, [props.mode === 'organisations' ? props.selectedOrgId : props.selectedItemId]);

  const handleFit = () => {
    const map = mapRef.current;
    if (!map) return;
    const bounds: L.LatLngExpression[] = [[centerLat, centerLng]];
    markerMapRef.current.forEach((m) => bounds.push(m.getLatLng()));
    if (bounds.length > 1) {
      map.fitBounds(bounds as L.LatLngBoundsExpression, { padding: [36, 36], maxZoom: 13 });
    } else {
      map.setView([centerLat, centerLng], 12);
    }
  };

  return (
    <div className="sp-card rounded-2xl overflow-hidden flex flex-col">
      <div className="px-4 py-3 border-b flex items-center justify-between gap-2" style={{ borderColor: 'var(--sp-border)' }}>
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 shrink-0" style={{ color: 'var(--sp-blue)' }} aria-hidden="true" />
          <div className="min-w-0">
            <h3 className="text-sm font-bold truncate">Live Cluster Map (OpenStreetMap)</h3>
            <p className="text-[11px] truncate" style={{ color: 'var(--sp-text-muted)' }}>
              {radiusKm} km radius · Haversine live distances
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleFit}
          className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer"
          style={{ borderColor: 'var(--sp-border)', backgroundColor: 'var(--sp-surface-subtle)' }}
        >
          <RefreshCw className="w-3 h-3" aria-hidden="true" />
          Fit
        </button>
      </div>

      {tileFailed && (
        <div
          role="alert"
          className="px-4 py-2.5 border-b flex items-start gap-2 text-xs"
          style={{
            backgroundColor: 'var(--sp-amber-soft)',
            borderColor: 'var(--sp-amber)',
            color: 'var(--sp-amber-text)',
          }}
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            Map tiles failed to load (network offline or blocked). Pins, radius, and the adjacent
            list view remain fully usable.
          </span>
        </div>
      )}

      <div className={`relative w-full ${heightClass}`}>
        <div ref={containerRef} className="w-full h-full" aria-label="Interactive OpenStreetMap" />
      </div>

      <div
        className="px-4 py-2 border-t flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium"
        style={{
          borderColor: 'var(--sp-border)',
          backgroundColor: 'var(--sp-surface-subtle)',
          color: 'var(--sp-text-secondary)',
        }}
      >
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
          Origin HQ
        </span>
        {props.mode === 'organisations' ? (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Verified Partner
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              Pending Verification
            </span>
          </>
        ) : (
          <>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Exact Match
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
              Similar Match
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600" />
              Needs Verification
            </span>
          </>
        )}
      </div>
    </div>
  );
}
