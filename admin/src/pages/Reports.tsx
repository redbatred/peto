import React, { useState } from 'react';
import { api, useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtDateTime } from '../lib/format';
import { Empty, ErrorBox, Pager, Spinner, StatusBadge } from '../components/ui';

const STATUSES = ['all', 'open', 'reviewing', 'resolved', 'dismissed'] as const;

interface ReportRow {
  id: string; reporterType: string; reporterId: string; reporterName: string | null;
  targetType: string; targetId: string; targetName: string | null;
  reason: string; note: string | null; status: string; adminNote: string | null;
  resolvedAt: string | null; createdAt: string;
}
interface ReportsResponse { total: number; page: number; pageSize: number; reports: ReportRow[] }

const ReportCard: React.FC<{ report: ReportRow; onChanged: () => void }> = ({ report, onChanged }) => {
  const [note, setNote] = useState(report.adminNote ?? '');
  const [busy, setBusy] = useState(false);

  const update = async (status: string) => {
    setBusy(true);
    try {
      await api(`/reports/${report.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, ...(note.trim() ? { adminNote: note.trim() } : {}) }),
      });
      onChanged();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card" style={{ marginBottom: 12 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <span className="badge violet" style={{ textTransform: 'capitalize' }}>{report.reason}</span>
        <span className="badge dim" style={{ textTransform: 'capitalize' }}>{report.targetType}</span>
        <StatusBadge value={report.status} />
        <span className="dim mono" style={{ marginLeft: 'auto', fontSize: 11 }}>{fmtDateTime(report.createdAt)}</span>
      </div>

      <dl className="kv" style={{ marginTop: 12 }}>
        <dt>Reported by</dt>
        <dd>{report.reporterName ?? report.reporterId} <span className="dim">({report.reporterType})</span></dd>
        <dt>Target</dt>
        <dd>
          {report.targetName ?? <span className="mono dim">{report.targetId}</span>}{' '}
          <span className="dim">({report.targetType})</span>
        </dd>
        {report.note && (<><dt>Reporter note</dt><dd className="ink2">{report.note}</dd></>)}
        {report.resolvedAt && (<><dt>Closed</dt><dd>{fmtDateTime(report.resolvedAt)}</dd></>)}
      </dl>

      {(report.status === 'open' || report.status === 'reviewing') && (
        <div style={{ marginTop: 12 }}>
          <input
            className="input"
            placeholder="Internal note (optional)…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            style={{ marginBottom: 9 }}
          />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {report.status === 'open' && (
              <button className="btn sm" disabled={busy} onClick={() => update('reviewing')}>Start review</button>
            )}
            <button className="btn sm primary" disabled={busy} onClick={() => update('resolved')}>Resolve</button>
            <button className="btn sm danger" disabled={busy} onClick={() => update('dismissed')}>Dismiss</button>
          </div>
        </div>
      )}
      {report.adminNote && report.status !== 'open' && report.status !== 'reviewing' && (
        <div className="ink2" style={{ marginTop: 10, fontSize: 12.5 }}>
          <strong style={{ color: 'var(--ink-3)', fontSize: 10.5, letterSpacing: '0.08em' }}>ADMIN NOTE </strong>
          {report.adminNote}
        </div>
      )}
    </div>
  );
};

export const Reports: React.FC = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all');

  const params = new URLSearchParams({ page: String(page) });
  if (status !== 'all') params.set('status', status);
  const { data, error, loading, refetch } = useApi<ReportsResponse>(`/reports?${params}`, { refreshMs: 30_000 });
  useLiveRefetch(refetch, ['report']);

  return (
    <div className="fade-in">
      <div className="filter-pills">
        {STATUSES.map((s) => (
          <button
            key={s}
            className={`pill ${status === s ? 'active' : ''}`}
            onClick={() => { setStatus(s); setPage(1); }}
          >
            {s === 'all' ? 'All' : s}
          </button>
        ))}
        {data && <span className="dim" style={{ alignSelf: 'center', fontSize: 12.5 }}>{data.total} reports</span>}
      </div>

      {error && <ErrorBox>{error}</ErrorBox>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          {data.reports.length === 0 ? (
            <Empty>No reports — all clear. 🎉</Empty>
          ) : (
            data.reports.map((r) => <ReportCard key={r.id} report={r} onChanged={refetch} />)
          )}
          <Pager page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
        </>
      )}
    </div>
  );
};
