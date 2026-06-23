import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { Spinner, ErrorBox, Empty, StatCard } from '../components/ui';
import { fmtMoney } from '../lib/format';

interface Money { currency: string; cents: number }
interface ClinicRow {
  clinicId: string;
  clinicName: string;
  outstanding: Money[];
  pendingCount: number;
  issuedCount: number;
}
interface Overview {
  totals: { outstanding: Money[]; collected: Money[] };
  clinics: ClinicRow[];
}

export const moneyList = (list: Money[]): string =>
  list.length ? list.map((m) => fmtMoney(m.cents, m.currency)).join('  +  ') : '0';

/** Per-clinic commission ledger: outstanding totals + statement issuance. */
export const Commissions: React.FC = () => {
  const navigate = useNavigate();
  const { data, error, loading, refetch } = useApi<Overview>('/commissions');
  useLiveRefetch(refetch, ['booking']);
  const [busy, setBusy] = useState<string | null>(null);

  const issue = async (clinicId: string) => {
    setBusy(clinicId);
    try {
      await api(`/commissions/${clinicId}/issue`, { method: 'POST', body: '{}' });
      await refetch();
    } finally {
      setBusy(null);
    }
  };

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  return (
    <div className="fade-in">
      <div className="grid grid-stats" style={{ marginBottom: 18 }}>
        <StatCard label="Outstanding" value={moneyList(data.totals.outstanding)} accent="var(--amber)" />
        <StatCard label="Collected" value={moneyList(data.totals.collected)} accent="var(--mint)" />
        <StatCard label="Clinics with activity" value={data.clinics.length} />
      </div>

      {data.clinics.length === 0 ? (
        <Empty>No commission activity yet. Entries appear as bookings are completed.</Empty>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Clinic</th>
                <th>Outstanding</th>
                <th>Pending</th>
                <th>Statements</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.clinics.map((c) => (
                <tr key={c.clinicId} className="click" onClick={() => navigate(`/commissions/${c.clinicId}`)}>
                  <td data-label="Clinic">{c.clinicName}</td>
                  <td data-label="Outstanding" className="mono">{moneyList(c.outstanding)}</td>
                  <td data-label="Pending">{c.pendingCount}</td>
                  <td data-label="Statements">{c.issuedCount}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <button
                      className="btn sm"
                      disabled={busy === c.clinicId || c.pendingCount === 0}
                      onClick={() => issue(c.clinicId)}
                      title={c.pendingCount === 0 ? 'Nothing pending to bill' : 'Roll pending commission into a statement'}
                    >
                      {busy === c.clinicId ? '…' : 'Issue'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
