import React, { useEffect, useRef, useState } from 'react';
import { MapPin, Phone, User } from 'lucide-react';

const CENTER = [16.005, 108.2496];
const BOUNDS = [
  [15.955, 108.205],
  [16.06, 108.28],
];

const FALLBACK_COORDS = [
  [16.0142, 108.2435],
  [16.0225, 108.238],
  [16.0405, 108.2415],
  [15.9865, 108.2285],
  [15.978, 108.256],
];

function inferCoords(point, index) {
  const text = `${point.name || ''} ${point.address || ''}`.toLowerCase();
  if (text.includes('k20')) return [16.0225, 108.238];
  if (text.includes('mỹ an')) return [16.0405, 108.2415];
  if (text.includes('hòa quý') || text.includes('cổ cò')) return [15.9865, 108.2285];
  if (text.includes('hòa hải') || text.includes('non nước')) return [15.978, 108.256];
  if (text.includes('ubnd') || text.includes('khuê mỹ')) return [16.0142, 108.2435];
  return FALLBACK_COORDS[index % FALLBACK_COORDS.length];
}

export default function CollectionPointsMap({ points = [] }) {
  const mapEl = useRef(null);
  const mapObj = useRef(null);
  const markers = useRef([]);
  const [selected, setSelected] = useState(null);

  const enriched = points.map((p, idx) => ({
    ...p,
    coords: inferCoords(p, idx),
  }));

  useEffect(() => {
    if (!selected && enriched.length > 0) {
      setSelected(enriched[0]);
    }
  }, [points.length]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.L || !mapEl.current) return;
    if (!mapObj.current) {
      const map = window.L.map(mapEl.current, {
        center: CENTER,
        zoom: 13,
        minZoom: 12,
        maxZoom: 17,
        maxBounds: BOUNDS,
        maxBoundsViscosity: 0.9,
      });
      window.L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        attribution: '&copy; Google Maps | Quận Ngũ Hành Sơn, Đà Nẵng',
        subdomains: ['0', '1', '2', '3'],
        maxZoom: 19,
      }).addTo(map);
      mapObj.current = map;
    }

    const map = mapObj.current;
    markers.current.forEach((m) => map.removeLayer(m));
    markers.current = [];

    enriched.forEach((hub) => {
      const icon = window.L.divIcon({
        className: 'coord-map-pin',
        html: `<div style="background:#065F46;color:#FFFFFF;border:2px solid #FFFFFF;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(17,24,39,0.28);"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      const marker = window.L.marker(hub.coords, { icon })
        .addTo(map)
        .bindPopup(`<strong>${hub.name}</strong><br/>${hub.address}<br/>SĐT: ${hub.phone || '—'}`);
      marker.on('click', () => setSelected(hub));
      markers.current.push(marker);
    });

    const rafId = requestAnimationFrame(() => {
      if (mapObj.current) {
        mapObj.current.invalidateSize({ animate: false });
      }
    });
    const timerId = setTimeout(() => {
      if (mapObj.current) {
        mapObj.current.invalidateSize({ animate: false });
      }
    }, 250);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
    };
  }, [points]);

  useEffect(() => {
    const el = mapEl.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (mapObj.current) {
        mapObj.current.invalidateSize({ animate: false });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (mapObj.current) {
        mapObj.current.remove();
        mapObj.current = null;
      }
    };
  }, []);

  const focusPoint = (hub) => {
    setSelected(hub);
    if (mapObj.current) {
      mapObj.current.setView(hub.coords, 14, { animate: true });
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: 'stretch' }}>
      <div ref={mapEl} className="map-frame" />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {enriched.length === 0 ? (
          <div className="alert alert-info">Chưa có điểm tập kết nào trong cơ sở dữ liệu.</div>
        ) : (
          enriched.map((hub) => (
            <button
              key={hub.id}
              type="button"
              onClick={() => focusPoint(hub)}
              className={`hub-list-btn ${selected?.id === hub.id ? 'active' : ''}`}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <strong style={{ color: 'var(--text-dark)', display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.92rem' }}>
                  <MapPin size={15} strokeWidth={2} style={{ color: 'var(--primary)', flexShrink: 0 }} />
                  {hub.name}
                </strong>
                <span className="badge badge-success">{hub.status}</span>
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-light)', marginTop: 4 }}>{hub.address}</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, fontSize: '0.8rem', color: 'var(--text-mid)', marginTop: 6 }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <User size={13} strokeWidth={1.75} />
                  {hub.contactPerson || 'Trực ban'}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Phone size={13} strokeWidth={1.75} />
                  {hub.phone || '—'}
                </span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
