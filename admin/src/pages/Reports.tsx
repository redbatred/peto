import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { api, useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtDate, fmtDateTime } from '../lib/format';
import { Avatar, Empty, ErrorBox, Pager, Spinner, StatusBadge } from '../components/ui';

const STATUSES = ['all', 'open', 'reviewing', 'resolved', 'dismissed'] as const;

interface ReportRow {
  id: string; reporterType: string; reporterId: string; reporterName: string | null;
  targetType: string; targetId: string; targetName: string | null;
  reason: string; note: string | null; status: string; adminNote: string | null;
  resolvedAt: string | null; createdAt: string;
}
interface ReportsResponse { total: number; page: number; pageSize: number; reports: ReportRow[] }

interface PartyUser { id: string; fullName: string; email: string; phone: string | null; avatarUrl: string | null; createdAt: string }
interface PartyClinic { id: string; name: string; city: string; kind: string; imageUrl: string | null; addressLine: string; businessUser: { id: string; fullName: string; email: string } | null }
interface ChatMsg { id: string; senderType: string; body: string; mediaUrl: string | null; mediaType: string | null; fileName: string | null; createdAt: string; readAt: string | null }
interface ReportDetailData {
  report: ReportRow & { adminNote: string | null };
  user: PartyUser | null;
  clinic: PartyClinic | null;
  reportedMessage: (ChatMsg & { conversationId: string }) | null;
  reportedReview: { id: string; rating: number; comment: string | null; createdAt: string; user: { fullName: string }; clinic: { name: string } } | null;
  conversation: { id: string; createdAt: string; messages: ChatMsg[] } | null;
  blocks: { blockedBy: string; createdAt: string }[];
  relatedReports: { id: string; reporterType: string; targetType: string; reason: string; status: string; createdAt: string }[];
  targetReportCount: number;
}

const Bubble: React.FC<{ m: ChatMsg }> = ({ m }) => {
  const fromUser = m.senderType === 'user';
  return (
    <div style={{ display: 'flex', justifyContent: fromUser ? 'flex-start' : 'flex-end', marginBottom: 6 }}>
      <div
        style={{
          maxWidth: '78%',
          background: fromUser ? 'var(--panel-3)' : 'var(--blue-soft)',
          border: '1px solid var(--line)',
          borderRadius: 12,
          padding: '7px 11px',
        }}
      >
        <div style={{ fontSize: 9.5, letterSpacing: '0.06em', color: 'var(--ink-3)', textTransform: 'uppercase', marginBottom: 2 }}>
          {fromUser ? 'User' : 'Business'} · {fmtDateTime(m.createdAt)}
        </div>
        {m.body && <div style={{ fontSize: 12.5 }}>{m.body}</div>}
        {m.mediaUrl && (
          <a href={m.mediaUrl} target="_blank" rel="noreferrer" className="mono" style={{ fontSize: 11, color: 'var(--blue)' }}>
            {m.mediaType ?? 'attachment'}{m.fileName ? ` · ${m.fileName}` : ''}
          </a>
        )}
      </div>
    </div>
  );
};

const ReportFullDetail: React.FC<{ id: string }> = ({ id }) => {
  const { data, error, loading } = useApi<ReportDetailData>(`/reports/${id}`);
  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  return (
    <div style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
      {/* Parties involved */}
      <div className="grid grid-2" style={{ marginBottom: 12 }}>
        <div>
          <h3 style={{ marginBottom: 8 }}>User</h3>
          {data.user ? (
            <Link to={`/users/${data.user.id}`} className="row" style={{ gap: 10 }}>
              <Avatar url={data.user.avatarUrl} name={data.user.fullName} />
              <span className="col">
                <span style={{ fontWeight: 600, fontSize: 13 }}>{data.user.fullName}</span>
                <span className="dim" style={{ fontSize: 11.5 }}>{data.user.email}{data.user.phone ? ` · ${data.user.phone}` : ''}</span>
                <span className="dim mono" style={{ fontSize: 10.5 }}>joined {fmtDate(data.user.createdAt)}</span>
              </span>
            </Link>
          ) : <Empty>Not involved / deleted.</Empty>}
        </div>
        <div>
          <h3 style={{ marginBottom: 8 }}>Business</h3>
          {data.clinic ? (
            <Link to={data.clinic.businessUser ? `/businesses/${data.clinic.businessUser.id}` : '/businesses'} className="row" style={{ gap: 10 }}>
              <Avatar url={data.clinic.imageUrl} name={data.clinic.name} />
              <span className="col">
                <span style={{ fontWeight: 600, fontSize: 13 }}>{data.clinic.name} <span className="badge dim" style={{ textTransform: 'capitalize' }}>{data.clinic.kind}</span></span>
                <span className="dim" style={{ fontSize: 11.5 }}>{data.clinic.addressLine}, {data.clinic.city}</span>
                {data.clinic.businessUser && <span className="dim mono" style={{ fontSize: 10.5 }}>{data.clinic.businessUser.email}</span>}
              </span>
            </Link>
          ) : <Empty>Not involved / deleted.</Empty>}
        </div>
      </div>

      {/* Block + history summary */}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
        {data.blocks.length === 0 ? (
          <span className="badge mint">No blocks between them</span>
        ) : (
          data.blocks.map((b, i) => (
            <span key={i} className="badge rose">Blocked by {b.blockedBy} · {fmtDate(b.createdAt)}</span>
          ))
        )}
        <span className="badge dim">{data.targetReportCount} report(s) on this target</span>
        {data.relatedReports.length > 0 && <span className="badge amber">{data.relatedReports.length} related report(s)</span>}
      </div>

      {/* Reported content */}
      {data.reportedMessage && (
        <div className="card" style={{ marginBottom: 12, background: 'var(--rose-soft)', borderColor: 'var(--rose)' }}>
          <h3 style={{ color: 'var(--rose)' }}>Reported message</h3>
          <Bubble m={data.reportedMessage} />
        </div>
      )}
      {data.reportedReview && (
        <div className="card" style={{ marginBottom: 12, background: 'var(--rose-soft)', borderColor: 'var(--rose)' }}>
          <h3 style={{ color: 'var(--rose)' }}>Reported review</h3>
          <div className="row" style={{ gap: 8 }}>
            <span className="badge amber">★ {data.reportedReview.rating}</span>
            <span style={{ fontWeight: 600, fontSize: 13 }}>{data.reportedReview.user.fullName} → {data.reportedReview.clinic.name}</span>
            <span className="dim mono" style={{ marginLeft: 'auto', fontSize: 11 }}>{fmtDate(data.reportedReview.createdAt)}</span>
          </div>
          {data.reportedReview.comment && <div className="ink2" style={{ fontSize: 12.5, marginTop: 6 }}>{data.reportedReview.comment}</div>}
        </div>
      )}

      {/* Conversation thread */}
      <div className="card" style={{ marginBottom: 12 }}>
        <h3>Conversation {data.conversation ? `(${data.conversation.messages.length} recent)` : ''}</h3>
        {!data.conversation ? (
          <Empty>No conversation between these parties.</Empty>
        ) : (
          <div style={{ maxHeight: 320, overflowY: 'auto', paddingRight: 4 }}>
            {data.conversation.messages.map((m) => <Bubble key={m.id} m={m} />)}
          </div>
        )}
      </div>

      {/* History */}
      {data.relatedReports.length > 0 && (
        <div className="card">
          <h3>Related reports</h3>
          {data.relatedReports.map((r) => (
            <div key={r.id} className="row" style={{ padding: '6px 0', gap: 8 }}>
              <span className="badge violet" style={{ textTransform: 'capitalize' }}>{r.reason}</span>
              <span className="badge dim" style={{ textTransform: 'capitalize' }}>{r.targetType}</span>
              <span className="dim" style={{ fontSize: 11.5 }}>by {r.reporterType}</span>
              <StatusBadge value={r.status} />
              <span className="dim mono" style={{ marginLeft: 'auto', fontSize: 11 }}>{fmtDate(r.createdAt)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const ReportCard: React.FC<{ report: ReportRow; onChanged: () => void }> = ({ report, onChanged }) => {
  const [note, setNote] = useState(report.adminNote ?? '');
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);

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

      <button
        className="btn sm"
        style={{ marginTop: 12 }}
        onClick={() => setExpanded((v) => !v)}
      >
        {expanded ? 'Hide full detail' : 'View full detail'}
      </button>
      {expanded && <ReportFullDetail id={report.id} />}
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
