import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtDateTime, fmtMoney } from '../lib/format';
import { Empty, ErrorBox, Pager, Spinner, StatusBadge } from '../components/ui';

const STATUSES = ['all', 'upcoming', 'completed', 'canceled', 'no_show'] as const;

interface ApptRow {
  id: string; status: string; type: string; startsAt: string; endsAt: string;
  createdAt: string; notes: string | null;
  pet: { id: string; name: string; species: string; owner: { id: string; fullName: string } };
  clinic: { id: string; name: string; city: string };
  service: { name: string; priceCents: number; currency: string };
}
interface ApptResponse { total: number; page: number; pageSize: number; appointments: ApptRow[] }

export const Bookings: React.FC = () => {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const params = new URLSearchParams({ page: String(page) });
  if (status !== 'all') params.set('status', status);
  if (query) params.set('search', query);
  const { data, error, loading, refetch } = useApi<ApptResponse>(`/appointments?${params}`, { refreshMs: 30_000 });
  useLiveRefetch(refetch, ['booking']);

  return (
    <div className="fade-in table-as-cards">
      <div className="filter-pills">
        {STATUSES.map((s) => (
          <button
            key={s}
            className={`pill ${status === s ? 'active' : ''}`}
            onClick={() => { setStatus(s); setPage(1); }}
          >
            {s === 'all' ? 'All' : s.replace('_', '-')}
          </button>
        ))}
      </div>

      <form
        className="search-row"
        onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}
      >
        <input
          className="input"
          placeholder="Search pet, owner or clinic…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn" type="submit">Search</button>
        {data && <span className="dim" style={{ alignSelf: 'center', fontSize: 12.5 }}>{data.total} bookings</span>}
      </form>

      {error && <ErrorBox>{error}</ErrorBox>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          {data.appointments.length === 0 ? (
            <Empty>No bookings match.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Pet</th><th>When</th><th>Owner</th><th>Clinic</th><th>Service</th><th>Price</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {data.appointments.map((a) => (
                    <tr key={a.id}>
                      <td data-label="Pet">
                        <span className="col">
                          <span style={{ fontWeight: 600 }}>{a.pet.name}</span>
                          <span className="dim" style={{ fontSize: 11, textTransform: 'capitalize' }}>{a.pet.species}</span>
                        </span>
                      </td>
                      <td data-label="When" className="mono" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.startsAt)}</td>
                      <td data-label="Owner"><Link to={`/users/${a.pet.owner.id}`} style={{ color: 'var(--blue)' }}>{a.pet.owner.fullName}</Link></td>
                      <td data-label="Clinic">
                        <span className="col" style={{ alignItems: 'flex-end' }}>
                          <span>{a.clinic.name}</span>
                          <span className="dim" style={{ fontSize: 11 }}>{a.clinic.city}</span>
                        </span>
                      </td>
                      <td data-label="Service" className="ink2">{a.service.name}</td>
                      <td data-label="Price" className="mono">{fmtMoney(a.service.priceCents, a.service.currency)}</td>
                      <td data-label="Status"><StatusBadge value={a.status} /></td>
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
