import React, { useState } from 'react';
import { useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtDateTime } from '../lib/format';
import { Empty, ErrorBox, Pager, Spinner } from '../components/ui';

const ACTORS = ['all', 'admin', 'user', 'business', 'system'] as const;

interface Entry {
  id: string;
  actorType: string;
  actorId: string | null;
  actorLabel: string | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
}
interface AuditResponse { total: number; page: number; pageSize: number; entries: Entry[] }

const ACTION_TONE: Record<string, string> = {
  'admin.login': 'blue',
  'admin.password_change': 'amber',
  'admin.report_update': 'violet',
  'admin.revoke_sessions': 'rose',
  'account.delete': 'rose',
  'password.reset': 'amber',
};

const actionLabel = (a: string) => a.replace(/[._]/g, ' ');

export const Audit: React.FC = () => {
  const [page, setPage] = useState(1);
  const [actor, setActor] = useState<(typeof ACTORS)[number]>('all');

  const params = new URLSearchParams({ page: String(page) });
  if (actor !== 'all') params.set('actorType', actor);
  const { data, error, loading, refetch } = useApi<AuditResponse>(`/audit?${params}`, { refreshMs: 30_000 });
  useLiveRefetch(refetch);

  return (
    <div className="fade-in table-as-cards">
      <div className="filter-pills">
        {ACTORS.map((a) => (
          <button key={a} className={`pill ${actor === a ? 'active' : ''}`} onClick={() => { setActor(a); setPage(1); }}>
            {a === 'all' ? 'All actors' : a}
          </button>
        ))}
        {data && <span className="dim" style={{ alignSelf: 'center', fontSize: 12.5 }}>{data.total} events</span>}
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          {data.entries.length === 0 ? (
            <Empty>No audit events yet.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Action</th><th>Actor</th><th>Target</th><th>Details</th><th>IP</th><th>When</th></tr>
                </thead>
                <tbody>
                  {data.entries.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <span className={`badge ${ACTION_TONE[e.action] ?? 'dim'}`} style={{ textTransform: 'capitalize' }}>
                          {actionLabel(e.action)}
                        </span>
                      </td>
                      <td data-label="Actor">
                        <span className="col">
                          <span style={{ fontWeight: 600 }}>{e.actorLabel ?? e.actorType}</span>
                          <span className="dim" style={{ fontSize: 11 }}>{e.actorType}</span>
                        </span>
                      </td>
                      <td data-label="Target" className="ink2">
                        {e.targetType ? (
                          <span className="col">
                            <span>{e.targetType}</span>
                            <span className="dim mono" style={{ fontSize: 10.5 }}>{e.targetId?.slice(0, 12) ?? ''}</span>
                          </span>
                        ) : '—'}
                      </td>
                      <td data-label="Details" className="dim" style={{ fontSize: 11.5 }}>
                        {e.metadata ? Object.entries(e.metadata).filter(([, v]) => v != null).map(([k, v]) => `${k}: ${v}`).join(', ') || '—' : '—'}
                      </td>
                      <td data-label="IP" className="mono dim" style={{ fontSize: 11.5 }}>{e.ip ?? '—'}</td>
                      <td data-label="When" className="dim mono" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(e.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </>
      )}
    </div>
  );
};
