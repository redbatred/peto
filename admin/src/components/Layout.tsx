import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { toPng } from 'html-to-image';
import { useAuth } from '../lib/auth';
import { useApi } from '../lib/api';
import { currentSubscription, disablePush, enablePush, pushSupported } from '../lib/push';
import { Icons } from './ui';

const NAV = [
  { to: '/', label: 'Dashboard', icon: Icons.dashboard, end: true },
  { to: '/users', label: 'Users', icon: Icons.users },
  { to: '/businesses', label: 'Businesses', icon: Icons.business },
  { to: '/bookings', label: 'Bookings', icon: Icons.calendar },
  { to: '/reports', label: 'Reports', icon: Icons.flag },
  { to: '/live', label: 'Live', icon: Icons.pulse },
] as const;

/**
 * Captures the current page as a PNG and downloads it - on phones this lands
 * in Files/Downloads and can be shared like any screenshot.
 */
async function downloadScreenshot(setBusy: (b: boolean) => void) {
  const node = document.getElementById('capture-root');
  if (!node) return;
  setBusy(true);
  try {
    const png = await toPng(node, {
      backgroundColor: '#07090f',
      pixelRatio: 2,
      filter: (el) => !(el instanceof HTMLElement && el.dataset.nocapture !== undefined),
    });
    const a = document.createElement('a');
    a.href = png;
    a.download = `peto-admin-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
    a.click();
  } finally {
    setBusy(false);
  }
}

function PushToggle() {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const supported = pushSupported();

  useEffect(() => {
    if (supported) void currentSubscription().then((s) => setEnabled(Boolean(s)));
  }, [supported]);

  if (!supported) return null;
  const toggle = async () => {
    setBusy(true);
    try {
      if (enabled) {
        await disablePush();
        setEnabled(false);
      } else {
        setEnabled(await enablePush());
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      className="btn icon"
      onClick={toggle}
      disabled={busy}
      data-nocapture
      title={enabled ? 'Disable push notifications' : 'Enable push notifications'}
      style={enabled ? { color: 'var(--mint)', borderColor: 'var(--mint)' } : undefined}
    >
      {enabled ? <Icons.bell /> : <Icons.bellOff />}
    </button>
  );
}

export const Layout: React.FC = () => {
  const { admin, logout } = useAuth();
  const location = useLocation();
  const [shotBusy, setShotBusy] = useState(false);

  // Open-reports badge for the nav, refreshed quietly in the background.
  const { data: reportsPeek } = useApi<{ total: number }>('/reports?status=open', { refreshMs: 60_000 });
  const openReports = reportsPeek?.total ?? 0;

  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  const links = (mobile: boolean) =>
    NAV.map(({ to, label, icon: Icon, ...rest }) => (
      <NavLink
        key={to}
        to={to}
        end={'end' in rest ? rest.end : undefined}
        className={({ isActive }) => `${mobile ? '' : 'nav-item'} ${isActive ? 'active' : ''}`}
      >
        <Icon size={mobile ? 19 : 17} />
        <span>{label}</span>
        {label === 'Reports' && openReports > 0 && <span className="nav-badge">{openReports}</span>}
      </NavLink>
    ));

  return (
    <div className="shell">
      <aside className="sidebar" data-nocapture>
        <div className="brand">
          <span className="brand-mark"><Icons.paw size={19} /></span>
          <span>
            Peto
            <small>Admin Panel</small>
          </span>
        </div>
        {links(false)}
        <div className="sidebar-footer">
          <div className="nav-item" style={{ cursor: 'default' }}>
            <span className="dot on" />
            <span className="col" style={{ minWidth: 0 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink)' }}>{admin?.fullName}</span>
              <span className="dim" style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {admin?.email}
              </span>
            </span>
          </div>
          <button className="nav-item" onClick={logout} style={{ border: 'none', background: 'none', width: '100%', textAlign: 'left' }}>
            <Icons.logout />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <main className="main" id="capture-root">
        <div className="topbar">
          <div>
            <h1>{NAV.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)))?.label ?? 'Peto Admin'}</h1>
            <span className="sub">{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
          </div>
          <div className="topbar-actions" data-nocapture>
            <PushToggle />
            <button
              className="btn icon"
              onClick={() => void downloadScreenshot(setShotBusy)}
              disabled={shotBusy}
              title="Download a screenshot of this page"
            >
              <Icons.camera />
            </button>
          </div>
        </div>
        <Outlet />
      </main>

      <nav className="bottombar" data-nocapture>{links(true)}</nav>
    </div>
  );
};
