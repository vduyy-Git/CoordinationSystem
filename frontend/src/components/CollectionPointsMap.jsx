import React, { useEffect, useRef, useState } from 'react';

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
        html: `<div style="background:#102a43;color:#F0CC55;border:2px solid #D4AF37;border-radius:50%;width:34px;height:34px;display:flex;align-items:center;justify-content:center;font-weight:800;box-shadow:0 3px 10px rgba(0,0,0,0.35);">📍</div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
      });
      const marker = window.L.marker(hub.coords, { icon })
        .addTo(map)
        .bindPopup(`<strong>${hub.name}</strong><br/>${hub.address}<br/>📞 ${hub.phone || '—'}`);
      marker.on('click', () => setSelected(hub));
      markers.current.push(marker);
    });
  }, [points]);

  const focusPoint = (hub) => {
    setSelected(hub);
    if (mapObj.current) {
      mapObj.current.setView(hub.coords, 14, { animate: true });
    }
  };

  return (
    <div className="grid-2" style={{ alignItems: 'stretch' }}>
      <div
        ref={mapEl}
        style={{
          minHeight: 340,
          borderRadius: 14,
          overflow: 'hidden',
          border: '1px solid var(--beige-mid)',
        }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {enriched.length === 0 ? (
          <div className="alert alert-info">Chưa có điểm tập kết nào trong cơ sở dữ liệu.</div>
        ) : (
          enriched.map((hub) => (
            <button
              key={hub.id}
              type="button"
              onClick={() => focusPoint(hub)}
              style={{
                textAlign: 'left',
                padding: '12px 14px',
                borderRadius: 12,
                border: selected?.id === hub.id ? '2px solid var(--gold-2)' : '1px solid var(--beige-mid)',
                background: selected?.id === hub.id ? 'var(--gold-pale)' : '#fff',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
                <strong style={{ color: 'var(--navy-mid)' }}>📍 {hub.name}</strong>
                <span className="badge badge-success">{hub.status}</span>
              </div>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-light)', marginTop: 4 }}>{hub.address}</div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-mid)', marginTop: 4 }}>
                Liên hệ: {hub.contactPerson || 'Trực ban'} · 📞 {hub.phone || '—'}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
