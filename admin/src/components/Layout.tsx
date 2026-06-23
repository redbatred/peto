import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useRealtime, type Section } from '../lib/realtime';
import { useInstallPrompt } from '../lib/install';
import { currentSubscription, disablePush, enablePush, pushSupported } from '../lib/push';
import { Icons } from './ui';

const NAV: { to: string; label: string; icon: (p: { size?: number }) => React.ReactElement; end?: boolean; section?: Section }[] = [
  { to: '/', label: 'Dashboard', icon: Icons.dashboard, end: true },
  { to: '/users', label: 'Users', icon: Icons.users, section: 'users' },
  { to: '/businesses', label: 'Businesses', icon: Icons.business, section: 'businesses' },
  { to: '/bookings', label: 'Bookings', icon: Icons.calendar, section: 'bookings' },
  { to: '/reports', label: 'Reports', icon: Icons.flag, section: 'reports' },
  { to: '/waitlist', label: 'Waitlist', icon: Icons.mail, section: 'waitlist' },
  { to: '/audit', label: 'Audit', icon: Icons.shield },
  { to: '/live', label: 'Live', icon: Icons.pulse },
  { to: '/commissions', label: 'Commissions', icon: Icons.download },
  { to: '/settings', label: 'Pricing', icon: Icons.star },
];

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
      title={enabled ? 'Disable push notifications' : 'Enable push notifications'}
      style={enabled ? { color: 'var(--mint)', borderColor: 'var(--mint)' } : undefined}
    >
      {enabled ? <Icons.bell /> : <Icons.bellOff />}
    </button>
  );
}

/** "Add to home screen" button. Native prompt on Chrome/Android; iOS gets steps. */
function InstallButton() {
  const { installed, canInstall, isIOS, promptInstall } = useInstallPrompt();
  const [showIosHelp, setShowIosHelp] = useState(false);

  if (installed) return null;

  const onClick = async () => {
    if (canInstall) {
      await promptInstall();
    } else if (isIOS) {
      setShowIosHelp(true);
    } else {
      // Desktop browsers that haven't fired the event yet (or already installed).
      setShowIosHelp(true);
    }
  };

  return (
    <>
      <button className="btn icon" onClick={onClick} title="Install / add to home screen">
        <Icons.download />
      </button>
      {showIosHelp && (
        <div className="modal-overlay" onClick={() => setShowIosHelp(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ marginTop: 0 }}>Add Peto Admin to your home screen</h3>
            {isIOS ? (
              <ol className="install-steps">
                <li>Tap the <strong>Share</strong> button <Icons.share size={15} /> in Safari's toolbar.</li>
                <li>Scroll and choose <strong>Add to Home Screen</strong>.</li>
                <li>Tap <strong>Add</strong>. Open it from your home screen for push notifications.</li>
              </ol>
            ) : (
              <ol className="install-steps">
                <li>Open your browser menu (the <strong>⋮</strong> or install icon in the address bar).</li>
                <li>Choose <strong>Install app</strong> / <strong>Add to Home screen</strong>.</li>
                <li>Launch it from your home screen or desktop.</li>
              </ol>
            )}
            <button className="btn primary" style={{ width: '100%' }} onClick={() => setShowIosHelp(false)}>
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export const Layout: React.FC = () => {
  const { admin, logout } = useAuth();
  const location = useLocation();
  const { unseen, connected, markSeen } = useRealtime();

  // Mark the section seen whenever it becomes the active route, clearing its badge.
  useEffect(() => {
    const active = NAV.find((n) => (n.to === '/' ? location.pathname === '/' : location.pathname.startsWith(n.to)));
    if (active?.section) markSeen(active.section);
    window.scrollTo(0, 0);
  }, [location.pathname, markSeen]);

  const links = (mobile: boolean) =>
    NAV.map(({ to, label, icon: Icon, end, section }) => {
      const count = section ? unseen[section] : 0;
      return (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) => `${mobile ? '' : 'nav-item'} ${isActive ? 'active' : ''}`}
        >
          <Icon size={mobile ? 19 : 17} />
          <span>{label}</span>
          {count > 0 && <span className="nav-badge">{count > 99 ? '99+' : count}</span>}
        </NavLink>
      );
    });

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark"><Icons.paw size={19} /></span>
          <span>
            Peto
            <small>Admin Panel</small>
          </span>
        </div>
        {links(false)}
        <div className="sidebar-footer">
          <div className="nav-item" style={{ cursor: 'default' }} title={connected ? 'Live updates connected' : 'Reconnecting…'}>
            <span className={`dot ${connected ? 'on' : 'off'}`} />
            <span className="col" style={{ minWidth: 0 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink)' }}>{admin?.fullName}</span>
              <span className="dim" style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {connected ? 'Live' : 'Offline'}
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
            <span className="sub">
              <span className={`dot ${connected ? 'on' : 'off'}`} style={{ marginRight: 6 }} />
              {connected ? 'Live' : 'Reconnecting…'} · {new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
            </span>
          </div>
          <div className="topbar-actions">
            <InstallButton />
            <PushToggle />
          </div>
        </div>
        <Outlet />
      </main>

      <nav className="bottombar">{links(true)}</nav>
    </div>
  );
};
