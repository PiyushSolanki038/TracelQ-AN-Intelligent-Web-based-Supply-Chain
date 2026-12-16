import { Link } from 'react-router-dom';
import { fmtNum } from './ui';

/* Schematic supply-chain network (not geographic): factories → warehouses → distribution,
   lanes drawn from recorded shipments. layout="path" lays nodes out left-to-right in order (trace view). */
const COL = { FACTORY: 0.1, WAREHOUSE: 0.5, DISTRIBUTION_CENTER: 0.9 };
const TYPE_LABEL = { FACTORY: 'Factory', WAREHOUSE: 'Warehouse', DISTRIBUTION_CENTER: 'Distribution' };

export default function NetworkMap({ nodes, edges, layout = 'network', height = 300, inverted = false }) {
  const W = 1000, H = height;
  const pos = {};
  if (layout === 'path') {
    nodes.forEach((n, i) => { pos[n.id] = { x: nodes.length === 1 ? W / 2 : 90 + (i * (W - 180)) / (nodes.length - 1), y: H / 2 }; });
  } else {
    const cols = {};
    nodes.forEach((n) => (cols[n.type] ||= []).push(n));
    Object.entries(cols).forEach(([type, list]) => list.forEach((n, i) => {
      pos[n.id] = { x: (COL[type] ?? 0.5) * W, y: ((i + 1) * H) / (list.length + 1) };
    }));
  }
  const ink = inverted ? '#f2f0ea' : 'var(--color-zinc-900)';
  const mutedStroke = inverted ? 'rgba(255,255,255,.22)' : 'var(--color-zinc-300)';

  if (!nodes.length) return <div className="grid h-40 place-items-center text-[13px] text-zinc-400">Add locations to see your network</div>;

  return (
    <div className="relative w-full" style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible">
        {layout === 'network' && Object.entries(COL).map(([t, x]) => (
          <text key={t} x={x * W} y={14} textAnchor="middle" fontSize="11" fontWeight="700" letterSpacing="1.2" fill={inverted ? 'rgba(255,255,255,.35)' : 'var(--color-zinc-400)'}>{TYPE_LABEL[t].toUpperCase()}</text>
        ))}
        {edges.map((e, i) => {
          const a = pos[e.from], b = pos[e.to];
          if (!a || !b) return null;
          const dx = Math.max(60, Math.abs(b.x - a.x) * 0.45);
          const d = `M${a.x},${a.y} C${a.x + dx},${a.y} ${b.x - dx},${b.y} ${b.x},${b.y}`;
          const color = e.delayed ? '#ef4444' : e.live ? '#ff6a2b' : mutedStroke;
          return (
            <g key={i}>
              <path d={d} fill="none" stroke={color} strokeWidth={e.live || e.delayed ? 2.4 : 1.6} strokeLinecap="round" className={e.live || e.delayed ? 'route-live' : ''} opacity={e.live || e.delayed ? 1 : 0.9} />
              {e.label && <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 10} textAnchor="middle" fontSize="11" fontWeight="600" fill={inverted ? 'rgba(255,255,255,.6)' : 'var(--color-zinc-500)'}>{e.label}</text>}
            </g>
          );
        })}
        {nodes.map((n) => {
          const p = pos[n.id];
          const hot = edges.some((e) => (e.from === n.id || e.to === n.id) && (e.live || e.delayed));
          return (
            <g key={n.id}>
              {hot && <circle cx={p.x} cy={p.y} r="15" fill="#ff6a2b" opacity=".18" className="live-dot" />}
              <circle cx={p.x} cy={p.y} r="7" fill={hot ? '#ff6a2b' : ink} />
              <circle cx={p.x} cy={p.y} r="2.6" fill={inverted ? '#141311' : 'var(--color-surface)'} />
            </g>
          );
        })}
      </svg>
      {nodes.map((n) => {
        const p = pos[n.id];
        const left = `${(p.x / W) * 100}%`, top = `${(p.y / H) * 100}%`;
        const alignRight = layout === 'network' && p.x > W * 0.75;
        return (
          <Link key={n.id} to={`/locations/${n.id}`} style={{ left, top }}
            className={`absolute whitespace-nowrap rounded-lg px-2 py-1 text-[11.5px] leading-tight transition ${layout === 'path' ? '-translate-x-1/2 translate-y-3 text-center' : alignRight ? '-translate-x-[calc(100%+16px)] -translate-y-1/2 text-right' : 'translate-x-4 -translate-y-1/2'} ${inverted ? 'bg-[#141311]/85 text-white hover:bg-white/10' : 'bg-surface/85 text-zinc-900 hover:bg-zinc-100'}`}>
            <div className="font-semibold">{n.name}</div>
            {n.stock != null && <div className={inverted ? 'text-white/50' : 'text-zinc-500'}>{fmtNum(n.stock)} units</div>}
          </Link>
        );
      })}
    </div>
  );
}
