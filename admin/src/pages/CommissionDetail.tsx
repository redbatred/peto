import React, { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, useApi } from '../lib/api';
import { Spinner, ErrorBox, StatCard } from '../components/ui';
import { fmtMoney, fmtDate } from '../lib/format';
import { moneyList } from './Commissions';

interface Money { currency: string; cents: number }
interface Statement {
  id: string; currency: string; totalCents: number;
  status: 'issued' | 'paid' | 'void';
  periodStart: string; periodEnd: string; issuedAt: string; paidAt: string | null; paidNote: string | null;
}
interface Entry {
  id: string; amountCents: number; basisCents: number; pct: number; currency: string;
  status: 'pending' | 'billed' | 'settled_in_app' | 'void';
  createdAt: string; serviceName: string | null; petName: string | null; startsAt: string | null;
}
interface Ledger {
  clinic: { id: string; name: string };
  commissionPct: number; freeMode: boolean;
  outstanding: Money[]; pendingThisMonth: Money[]; lifetimePaid: Money[];
  statements: Statement[]; recentEntries: Entry[];
}

const TONE: Record<string, string> = {
  paid: 'mint', settled_in_app: 'mint', issued: 'amber', pending: 'amber', billed: 'blue', void: 'dim',
};
const Badge: React.FC<{ value: string }> = ({ value }) => (
  <span className={`badge ${TONE[value] ?? 'dim'}`}>{value.replace(/_/g, ' ')}</span>
);

export const CommissionDetail: React.FC = () => {
  const { clinicId } = useParams();
  const navigate = useNavigate();
  const { data, error, loading, refetch } = useApi<Ledger>(`/commissions/${clinicId}`);
  const [busy, setBusy] = useState(false);

  const issue = async () => {
    setBusy(true);
    try {
      await api(`/commissions/${clinicId}/issue`, { method: 'POST', body: '{}' });
      await refetch();
    } finally {
      setBusy(false);
    }
  };

  const markPaid = async (id: string) => {
    if (!window.confirm('Mark this statement as paid? (records an out-of-band settlement)')) return;
    setBusy(true);
    try {
      await api(`/statements/${id}/pay`, { method: 'POST', body: JSON.stringify({ note: 'Marked paid in admin' }) });
      await refetch();
    } finally {
      setBusy(false);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  const hasPending = data.recentEntries.some((e) => e.status === 'pending');

  return (
    <div className="fade-in">
      <button className="btn sm" onClick={() => navigate('/commissions')} style={{ marginBottom: 14 }}>← Back</button>
      <h2 style={{ margin: '0 0 4px' }}>{data.clinic.name}</h2>
      <p className="dim" style={{ marginTop: 0 }}>
        {data.freeMode ? 'Free mode is ON, no new commission accrues.' : `${data.commissionPct}% commission on completed bookings.`}
      </p>

      <div className="grid grid-stats" style={{ marginTop: 12 }}>
        <StatCard label="Outstanding" value={moneyList(data.outstanding)} accent="var(--amber)" />
        <StatCard label="This month" value={moneyList(data.pendingThisMonth)} />
        <StatCard label="Paid to date" value={moneyList(data.lifetimePaid)} accent="var(--mint)" />
      </div>

      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', marginTop: 24 }}>
        <h3 style={{ margin: 0 }}>Statements</h3>
        <button className="btn sm" disabled={busy || !hasPending} onClick={issue} title="Roll pending commission into a statement">
          {busy ? '…' : 'Issue pending'}
        </button>
      </div>
      {data.statements.length === 0 ? (
        <p className="dim">No statements issued yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Issued</th><th>Period</th><th>Amount</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {data.statements.map((s) => (
                <tr key={s.id}>
                  <td data-label="Issued">{fmtDate(s.issuedAt)}</td>
                  <td data-label="Period" className="dim">{fmtDate(s.periodStart)} to {fmtDate(s.periodEnd)}</td>
                  <td data-label="Amount" className="mono">{fmtMoney(s.totalCents, s.currency)}</td>
                  <td data-label="Status"><Badge value={s.status} /></td>
                  <td>
                    {s.status === 'issued'
                      ? <button className="btn sm" disabled={busy} onClick={() => markPaid(s.id)}>Mark paid</button>
                      : <span className="dim">{s.paidNote ?? ''}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 style={{ marginTop: 28 }}>Recent commission</h3>
      {data.recentEntries.length === 0 ? (
        <p className="dim">No commission entries yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Booking</th><th>Date</th><th>Basis</th><th>Commission</th><th>Status</th></tr>
            </thead>
            <tbody>
              {data.recentEntries.map((e) => (
                <tr key={e.id}>
                  <td data-label="Booking">{e.serviceName ?? 'Booking'}{e.petName ? ` · ${e.petName}` : ''}</td>
                  <td data-label="Date" className="dim">{e.startsAt ? fmtDate(e.startsAt) : fmtDate(e.createdAt)}</td>
                  <td data-label="Basis" className="mono dim">{fmtMoney(e.basisCents, e.currency)}</td>
                  <td data-label="Commission" className="mono">{fmtMoney(e.amountCents, e.currency)} <span className="dim">({e.pct}%)</span></td>
                  <td data-label="Status"><Badge value={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
