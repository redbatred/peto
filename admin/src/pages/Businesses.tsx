import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtDate } from '../lib/format';
import { Avatar, Empty, ErrorBox, OnlineDot, Pager, Spinner, StatusBadge } from '../components/ui';

interface BizRow {
  id: string; email: string; fullName: string; phone: string | null;
  createdAt: string; pushEnabled: boolean; online: boolean;
  clinic: {
    id: string; name: string; kind: string; city: string; rating: number;
    reviewCount: number; imageUrl: string | null;
    _count: { services: number; appointments: number; conversations: number };
  };
}
interface BizResponse { total: number; page: number; pageSize: number; businesses: BizRow[] }

export const Businesses: React.FC = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set('search', query);
  const { data, error, loading, refetch } = useApi<BizResponse>(`/businesses?${params}`, { refreshMs: 30_000 });
  useLiveRefetch(refetch, ['business']);

  return (
    <div className="fade-in table-as-cards">
      <form
        className="search-row"
        onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}
      >
        <input
          className="input"
          placeholder="Search clinic, owner, email or city…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn" type="submit">Search</button>
        {data && <span className="dim" style={{ alignSelf: 'center', fontSize: 12.5 }}>{data.total} businesses</span>}
      </form>

      {error && <ErrorBox>{error}</ErrorBox>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          {data.businesses.length === 0 ? (
            <Empty>No businesses match.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Clinic</th><th>Status</th><th>Type</th><th>City</th><th>Owner</th>
                    <th>Rating</th><th>Services</th><th>Bookings</th><th>Push</th><th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {data.businesses.map((b) => (
                    <tr key={b.id} className="click" onClick={() => navigate(`/businesses/${b.id}`)}>
                      <td>
                        <span className="row">
                          <Avatar url={b.clinic.imageUrl} name={b.clinic.name} />
                          <span style={{ fontWeight: 600 }}>{b.clinic.name}</span>
                        </span>
                      </td>
                      <td data-label="Status"><OnlineDot online={b.online} label /></td>
                      <td data-label="Type"><StatusBadge value={b.clinic.kind} /></td>
                      <td data-label="City" className="ink2">{b.clinic.city}</td>
                      <td data-label="Owner">
                        <span className="col" style={{ alignItems: 'flex-end' }}>
                          <span>{b.fullName}</span>
                          <span className="dim" style={{ fontSize: 11.5 }}>{b.email}</span>
                        </span>
                      </td>
                      <td data-label="Rating" className="mono">{b.clinic.rating.toFixed(1)} <span className="dim">({b.clinic.reviewCount})</span></td>
                      <td data-label="Services" className="mono">{b.clinic._count.services}</td>
                      <td data-label="Bookings" className="mono">{b.clinic._count.appointments}</td>
                      <td data-label="Push">{b.pushEnabled ? <span className="badge mint">on</span> : <span className="badge dim">off</span>}</td>
                      <td data-label="Joined" className="dim mono" style={{ whiteSpace: 'nowrap' }}>{fmtDate(b.createdAt)}</td>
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
