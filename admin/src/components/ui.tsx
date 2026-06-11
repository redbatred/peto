import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { initials } from '../lib/format';

// ── Icons (inline, stroke-based) ─────────────────────────────────────────────
const ic = (paths: React.ReactNode) => (props: { size?: number }) => (
  <svg
    width={props.size ?? 17} height={props.size ?? 17} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
  >
    {paths}
  </svg>
);

export const Icons = {
  dashboard: ic(<><rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/></>),
  users: ic(<><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>),
  business: ic(<><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 9h1M9 13h1M14 9h1M14 13h1"/><path d="M10 21v-4h4v4"/></>),
  calendar: ic(<><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></>),
  flag: ic(<><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><path d="M4 22v-7"/></>),
  pulse: ic(<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>),
  bell: ic(<><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></>),
  bellOff: ic(<><path d="M8.7 3A6 6 0 0 1 18 8c0 4.5 1.2 6.9 2.2 8M6.3 6.3C6.1 6.8 6 7.4 6 8c0 7-3 9-3 9h14"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/><path d="M2 2l20 20"/></>),
  camera: ic(<><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></>),
  logout: ic(<><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/></>),
  search: ic(<><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></>),
  left: ic(<path d="M15 18l-6-6 6-6"/>),
  right: ic(<path d="M9 18l6-6-6-6"/>),
  paw: ic(<><ellipse cx="8.5" cy="6.5" rx="2" ry="2.6"/><ellipse cx="15.5" cy="6.5" rx="2" ry="2.6"/><ellipse cx="4.6" cy="11" rx="1.8" ry="2.3"/><ellipse cx="19.4" cy="11" rx="1.8" ry="2.3"/><path d="M12 11c3 0 5.5 2.4 5.5 5 0 1.9-1.5 2.8-3 2.8-1 0-1.6-.4-2.5-.4s-1.5.4-2.5.4c-1.5 0-3-.9-3-2.8 0-2.6 2.5-5 5.5-5z"/></>),
  star: ic(<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>),
  message: ic(<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>),
  shield: ic(<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>),
  check: ic(<path d="M20 6L9 17l-5-5"/>),
  x: ic(<path d="M18 6L6 18M6 6l12 12"/>),
  refresh: ic(<><path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.5 15"/></>),
  download: ic(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="M7 10l5 5 5-5M12 15V3"/></>),
  mail: ic(<><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 7l-10 6L2 7"/></>),
  smartphone: ic(<><rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/></>),
  mapPin: ic(<><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></>),
  share: ic(<><path d="M12 16V4M8 8l4-4 4 4"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/></>),
  wifi: ic(<><path d="M5 12.55a11 11 0 0 1 14 0M8.5 16.05a6 6 0 0 1 7 0M2 8.82a16 16 0 0 1 20 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></>),
  wifiOff: ic(<><path d="M1 1l22 22M16.72 11.06A10.94 10.94 0 0 1 19 12.55M5 12.55a10.94 10.94 0 0 1 5.17-2.39M10.71 5.05A16 16 0 0 1 22 8.82M1.42 9a15.91 15.91 0 0 1 4.7-2.88M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></>),
};

// ── Primitives ───────────────────────────────────────────────────────────────
export const Spinner: React.FC = () => <div className="spinner" />;

export const Empty: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <div className="empty">{children ?? 'Nothing here yet.'}</div>
);

export const ErrorBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="error-box">{children}</div>
);

export const Avatar: React.FC<{ url?: string | null; name: string; size?: number }> = ({ url, name, size }) => {
  const style = size ? { width: size, height: size } : undefined;
  return url ? (
    <img className="avatar" src={url} alt={name} style={style} />
  ) : (
    <div className="avatar" style={style}>{initials(name) || '?'}</div>
  );
};

const STATUS_TONE: Record<string, string> = {
  upcoming: 'blue', completed: 'mint', canceled: 'rose', no_show: 'amber',
  open: 'rose', reviewing: 'amber', resolved: 'mint', dismissed: 'dim',
  vet: 'blue', grooming: 'violet', both: 'mint',
};
export const StatusBadge: React.FC<{ value: string }> = ({ value }) => (
  <span className={`badge ${STATUS_TONE[value] ?? 'dim'}`}>{value.replace('_', ' ')}</span>
);

/** Admin kill-switch: force-logout every session of an account (bumps tokenVersion). */
export const RevokeSessionsButton: React.FC<{ path: string; label?: string }> = ({ path, label = 'Force log out' }) => {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const click = async () => {
    if (!window.confirm('Force log out all sessions for this account? They will have to sign in again.')) return;
    setBusy(true);
    try {
      await api(path, { method: 'POST' });
      setDone(true);
    } finally {
      setBusy(false);
    }
  };
  if (done) return <span className="badge rose">Sessions revoked</span>;
  return (
    <button className="btn sm danger" disabled={busy} onClick={click} title="Revoke all sessions for this account">
      {busy ? '…' : label}
    </button>
  );
};

export const OnlineDot: React.FC<{ online: boolean; label?: boolean }> = ({ online, label }) => (
  <span className="row" style={{ gap: 6 }}>
    <span className={`dot ${online ? 'on' : 'off'}`} />
    {label && <span className="dim" style={{ fontSize: 12 }}>{online ? 'online' : 'offline'}</span>}
  </span>
);

export const StatCard: React.FC<{
  label: string;
  value: React.ReactNode;
  hint?: string;
  accent?: string;
  delta?: React.ReactNode;
}> = ({ label, value, hint, accent, delta }) => (
  <div className="stat" style={accent ? ({ '--accent': accent } as React.CSSProperties) : undefined}>
    <div className="label">{label}</div>
    <div className="stat-value-row">
      <div className="value">{value}</div>
      {delta}
    </div>
    {hint && <div className="hint">{hint}</div>}
  </div>
);

/** Week-over-week trend chip. `null` = no prior baseline (brand new). */
export const Delta: React.FC<{ value: number | null; suffix?: string }> = ({ value, suffix = '' }) => {
  if (value === null) return <span className="delta flat">new</span>;
  if (value === 0) return <span className="delta flat">0%</span>;
  const up = value > 0;
  return (
    <span className={`delta ${up ? 'up' : 'down'}`} title={`${up ? '+' : ''}${value}% vs last week`}>
      {up ? '▲' : '▼'} {Math.abs(value)}%{suffix}
    </span>
  );
};

/** Horizontal ranked bar list - leaderboards & breakdowns. */
export const BarList: React.FC<{
  items: { label: string; value: number; sub?: string; href?: string; avatar?: string | null }[];
  unit?: string;
  color?: string;
}> = ({ items, unit, color = 'var(--mint)' }) => {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (items.length === 0) return <Empty>No data yet.</Empty>;
  return (
    <div className="barlist">
      {items.map((it, i) => {
        const inner = (
          <>
            <span className="barlist-rank">{i + 1}</span>
            {it.avatar !== undefined && <Avatar url={it.avatar} name={it.label} size={26} />}
            <span className="barlist-main">
              <span className="barlist-top">
                <span className="barlist-label">{it.label}</span>
                <span className="barlist-value mono">{it.value.toLocaleString()}{unit ? ` ${unit}` : ''}</span>
              </span>
              <span className="barlist-track">
                <span className="barlist-fill" style={{ width: `${(it.value / max) * 100}%`, background: color }} />
              </span>
              {it.sub && <span className="barlist-sub dim">{it.sub}</span>}
            </span>
          </>
        );
        return it.href ? (
          <Link className="barlist-item" key={it.label + i} to={it.href}>{inner}</Link>
        ) : (
          <div className="barlist-item" key={it.label + i}>{inner}</div>
        );
      })}
    </div>
  );
};

export const Pager: React.FC<{
  page: number;
  total: number;
  pageSize: number;
  onPage: (p: number) => void;
}> = ({ page, total, pageSize, onPage }) => {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  return (
    <div className="pager">
      <span className="mono">{page} / {pages}</span>
      <button className="btn sm icon" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page">
        <Icons.left size={14} />
      </button>
      <button className="btn sm icon" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">
        <Icons.right size={14} />
      </button>
    </div>
  );
};

// ── Charts (dependency-free SVG/CSS) ─────────────────────────────────────────
export const BarChart: React.FC<{
  data: { date: string; count: number }[];
  accent?: string;
}> = ({ data, accent }) => {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div>
      <div className="chart-bars" style={accent ? ({ '--accent': accent } as React.CSSProperties) : undefined}>
        {data.map((d) => (
          <div
            key={d.date}
            className="bar"
            style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }}
            title={`${d.date}: ${d.count}`}
          />
        ))}
      </div>
      <div className="chart-x">
        {data.map((d, i) => (
          <span key={d.date}>{i % 2 === 0 ? d.date.slice(8) : ''}</span>
        ))}
      </div>
    </div>
  );
};

export const Donut: React.FC<{
  parts: { label: string; value: number; color: string }[];
  size?: number;
}> = ({ parts, size = 132 }) => {
  const total = Math.max(1, parts.reduce((s, p) => s + p.value, 0));
  const r = 44;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="donut-row">
      <svg width={size} height={size} viewBox="0 0 110 110">
        <circle cx="55" cy="55" r={r} fill="none" stroke="var(--panel-3)" strokeWidth="13" />
        {parts.map((p) => {
          const len = (p.value / total) * c;
          const el = (
            <circle
              key={p.label}
              cx="55" cy="55" r={r} fill="none"
              stroke={p.color} strokeWidth="13"
              strokeDasharray={`${len} ${c - len}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 55 55)"
              strokeLinecap="butt"
            />
          );
          offset += len;
          return el;
        })}
        <text x="55" y="52" textAnchor="middle" fill="var(--ink)" fontSize="17" fontWeight="700" fontFamily="var(--font-mono)">
          {total}
        </text>
        <text x="55" y="67" textAnchor="middle" fill="var(--ink-3)" fontSize="8.5" letterSpacing="1">
          TOTAL
        </text>
      </svg>
      <div className="legend">
        {parts.map((p) => (
          <div className="row" key={p.label}>
            <span className="swatch" style={{ background: p.color }} />
            <span className="ink2">{p.label}</span>
            <span className="mono" style={{ marginLeft: 6 }}>{p.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
};
