import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Polyline, Tooltip, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useTheme } from '@/lib/theme';
import { fmtNum } from './ui';

/* Real map (OpenStreetMap tiles). Lines connect sites in the order the batch reached them —
   they show the recorded sequence, not the actual road route. */
const pin = (n, active) => L.divIcon({
  className: '',
  html: `<div style="transform:translate(-50%,-50%);display:grid;place-items:center;width:30px;height:30px;border-radius:999px;background:${active ? '#ff6a2b' : '#141311'};color:#fff;font:700 12px 'Plus Jakarta Sans',sans-serif;border:3px solid #fff;box-shadow:0 4px 14px rgba(0,0,0,.3)">${n}</div>`,
  iconSize: [0, 0],
});
// Single site: a map-pin with a soft pulse instead of a number
const sitePin = () => L.divIcon({
  className: '',
  html: `<div style="position:relative;width:30px;height:40px;transform:translate(-50%,-100%)">
    <div style="position:absolute;left:50%;bottom:-10px;width:22px;height:22px;margin-left:-11px;border-radius:999px;background:#ff6a2b;opacity:.35" class="live-dot"></div>
    <svg width="30" height="40" viewBox="0 0 24 32" style="position:absolute;inset:0;filter:drop-shadow(0 4px 8px rgba(0,0,0,.35))"><path d="M12 0C5.4 0 0 5.2 0 11.7 0 20.4 12 32 12 32s12-11.6 12-20.3C24 5.2 18.6 0 12 0z" fill="#ff6a2b"/><circle cx="12" cy="11.5" r="4.5" fill="#fff"/></svg>
  </div>`,
  iconSize: [0, 0],
});

// Gentle arc between two points so overlapping lanes stay readable
function arc([lat1, lng1], [lat2, lng2], bend = 0.18) {
  const mx = (lat1 + lat2) / 2, my = (lng1 + lng2) / 2;
  const dx = lat2 - lat1, dy = lng2 - lng1;
  const cx = mx - dy * bend, cy = my + dx * bend;
  return Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    return [(1 - t) ** 2 * lat1 + 2 * (1 - t) * t * cx + t ** 2 * lat2, (1 - t) ** 2 * lng1 + 2 * (1 - t) * t * cy + t ** 2 * lng2];
  });
}

function Fit({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 7);
    else if (points.length > 1) map.fitBounds(points, { padding: [50, 50] });
  }, [map, JSON.stringify(points)]); // eslint-disable-line
  return null;
}

// stops: [{ id, name, latitude, longitude, stock? }] in order
export default function RouteMap({ stops, height = 380, highlightLast = true }) {
  const { dark } = useTheme();
  const located = stops.filter((s) => s.latitude != null && s.longitude != null);
  const missing = stops.length - located.length;
  const points = located.map((s) => [s.latitude, s.longitude]);

  if (!located.length) {
    return <div className="grid place-items-center rounded-2xl bg-zinc-100 text-center text-[13px] text-zinc-500" style={{ height }}>
      <div>No map coordinates for these locations yet.<br /><span className="text-zinc-400">Add latitude / longitude under More → Locations.</span></div>
    </div>;
  }

  // OpenStreetMap standard tiles — free, no API key. Dark mode is a CSS filter on the tile layer.
  const tiles = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

  return (
    <div className="relative overflow-hidden rounded-2xl ring-1 ring-zinc-200/70" style={{ height }}>
      <MapContainer center={points[0]} zoom={7} scrollWheelZoom={false} className="h-full w-full" style={{ background: dark ? '#0d0c0b' : '#f3f2ee' }}>
        <TileLayer url={tiles} maxZoom={19} className={dark ? 'tq-tiles-dark' : 'tq-tiles-light'} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' />
        {points.slice(1).map((p, i) => (
          <Polyline key={i} positions={arc(points[i], p)} pathOptions={{ color: '#ff6a2b', weight: 3.5, opacity: 0.9, dashArray: i === points.length - 2 && highlightLast ? '8 8' : null }} />
        ))}
        {located.map((s, i) => (
          <Marker key={s.id} position={[s.latitude, s.longitude]} icon={located.length === 1 ? sitePin() : pin(i + 1, i === located.length - 1 && highlightLast)}>
            <Tooltip direction={located.length === 1 ? 'top' : i % 2 ? 'right' : 'left'} offset={located.length === 1 ? [0, -44] : i % 2 ? [18, 0] : [-18, 0]} opacity={1} permanent={located.length <= 6}>
              <div style={{ fontFamily: 'Plus Jakarta Sans', fontWeight: 700, fontSize: 12 }}>{s.name}</div>
              {s.address && <div style={{ fontSize: 11, color: '#7a766c' }}>{s.address}</div>}
              {s.stock != null && <div style={{ fontSize: 11, color: '#7a766c' }}>{fmtNum(s.stock)} units now</div>}
            </Tooltip>
          </Marker>
        ))}
        <Fit points={points} />
      </MapContainer>
      {missing > 0 && <div className="absolute bottom-3 left-3 z-[500] rounded-full bg-surface px-3 py-1 text-[11.5px] font-semibold text-zinc-600 shadow">{missing} site(s) without coordinates not shown</div>}
    </div>
  );
}
