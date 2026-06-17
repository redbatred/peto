import React, { useEffect, useState } from 'react';
import { api, useApi } from '../lib/api';
import { ErrorBox, Spinner } from '../components/ui';

interface Config {
  freeMode: boolean;
  commissionPct: number;
}

/** Global pricing controls: the "free switch" and the booking commission rate. */
export const Settings: React.FC = () => {
  const { data, error, loading, refetch } = useApi<Config>('/config');
  const [saving, setSaving] = useState(false);
  const [pct, setPct] = useState('');

  useEffect(() => { if (data) setPct(String(data.commissionPct)); }, [data]);

  const patch = async (body: Partial<Config>) => {
    setSaving(true);
    try {
      await api<Config>('/config', { method: 'PATCH', body: JSON.stringify(body) });
      await refetch();
    } finally {
      setSaving(false);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  return (
    <div style={{ maxWidth: 580 }}>
      <div className="card" style={{ padding: 20 }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
          <div style={{ flex: 1 }}>
            <h3 style={{ margin: 0 }}>Free mode {data.freeMode ? <span style={{ color: 'var(--mint-deep)' }}>(ON)</span> : <span style={{ opacity: 0.6 }}>(OFF)</span>}</h3>
            <p style={{ margin: '6px 0 0', opacity: 0.7, lineHeight: 1.5 }}>
              When ON, everything is free for everyone and the apps show a "free for a limited time"
              promo where it matters (paywall, Plus/Pro cards). Commission is ignored. Turning it OFF
              restores the paid subscription and commission flow.
            </p>
          </div>
          <button
            className="btn"
            disabled={saving}
            onClick={() => patch({ freeMode: !data.freeMode })}
            style={data.freeMode ? { background: 'var(--rose)', borderColor: 'var(--rose)' } : undefined}
          >
            {data.freeMode ? 'Turn OFF' : 'Turn ON'}
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 20, marginTop: 16 }}>
        <h3 style={{ margin: 0 }}>Booking commission</h3>
        <p style={{ margin: '6px 0 14px', opacity: 0.7, lineHeight: 1.5 }}>
          Platform commission percent taken on bookings. Applies only while free mode is OFF.
        </p>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <input
            className="input"
            style={{ width: 110 }}
            type="number"
            min={0}
            max={100}
            step={0.5}
            value={pct}
            onChange={(e) => setPct(e.target.value)}
          />
          <span style={{ opacity: 0.7 }}>%</span>
          <button
            className="btn"
            disabled={saving || pct === '' || Number(pct) === data.commissionPct}
            onClick={() => patch({ commissionPct: Number(pct) })}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
};
