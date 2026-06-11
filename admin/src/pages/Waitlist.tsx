import React, { useState } from 'react';
import { useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtDateTime } from '../lib/format';
import { Empty, ErrorBox, Icons, Pager, Spinner } from '../components/ui';

const KINDS = ['all', 'consumer', 'business'] as const;

interface Entry {
  id: string;
  email: string | null;
  phone: string | null;
  kind: string;
  businessName: string | null;
  locale: string;
  ip: string | null;
  city: string | null;
  country: string | null;
  deviceOs: string | null;
  deviceModel: string | null;
  createdAt: string;
}
interface WaitlistResponse { total: number; page: number; pageSize: number; entries: Entry[] }

const LOCALE_LABEL: Record<string, string> = { sq: '🇦🇱 Shqip', en: '🇬🇧 English', it: '🇮🇹 Italiano' };

const deviceLabel = (e: Entry) => {
  if (!e.deviceOs) return '—';
  if (e.deviceModel && e.deviceModel !== e.deviceOs) return `${e.deviceOs} · ${e.deviceModel}`;
  return e.deviceOs;
};

export const Waitlist: React.FC = () => {
  const [page, setPage] = useState(1);
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const params = new URLSearchParams({ page: String(page) });
  if (kind !== 'all') params.set('kind', kind);
  if (query) params.set('search', query);
  const { data, error, loading, refetch } = useApi<WaitlistResponse>(`/waitlist?${params}`, { refreshMs: 30_000 });
  useLiveRefetch(refetch, ['waitlist']);

  return (
    <div className="fade-in table-as-cards">
      <div className="filter-pills">
        {KINDS.map((k) => (
          <button
            key={k}
            className={`pill ${kind === k ? 'active' : ''}`}
            onClick={() => { setKind(k); setPage(1); }}
          >
            {k === 'all' ? 'All' : k === 'consumer' ? 'Pet owners' : 'Businesses'}
          </button>
        ))}
      </div>

      <form
        className="search-row"
        onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}
      >
        <input
          className="input"
          placeholder="Search email, phone, business or city…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn" type="submit">Search</button>
        {data && <span className="dim" style={{ alignSelf: 'center', fontSize: 12.5 }}>{data.total} signups</span>}
      </form>

      {error && <ErrorBox>{error}</ErrorBox>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          {data.entries.length === 0 ? (
            <Empty>No waitlist signups yet. Share the landing page! 🚀</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Contact</th><th>Type</th><th>Language</th><th>Device</th><th>Location</th><th>IP</th><th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {data.entries.map((e) => (
                    <tr key={e.id}>
                      <td>
                        <span className="col">
                          <span style={{ fontWeight: 600 }}>
                            {e.businessName ?? e.email ?? e.phone}
                          </span>
                          <span className="dim" style={{ fontSize: 11.5 }}>
                            {e.businessName ? (e.email ?? e.phone ?? '') : (e.email && e.phone ? e.phone : '')}
                          </span>
                        </span>
                      </td>
                      <td data-label="Type">
                        {e.kind === 'business'
                          ? <span className="badge blue">business</span>
                          : <span className="badge mint">pet owner</span>}
                      </td>
                      <td data-label="Language">{LOCALE_LABEL[e.locale] ?? e.locale}</td>
                      <td data-label="Device">
                        <span className="row" style={{ gap: 6 }}>
                          {e.deviceOs && <Icons.smartphone size={13} />}
                          <span className="ink2" style={{ fontSize: 12.5 }}>{deviceLabel(e)}</span>
                        </span>
                      </td>
                      <td data-label="Location">
                        {e.city || e.country ? (
                          <span className="row" style={{ gap: 6 }}>
                            <Icons.mapPin size={13} />
                            <span className="ink2" style={{ fontSize: 12.5 }}>
                              {[e.city, e.country].filter(Boolean).join(', ')}
                            </span>
                          </span>
                        ) : '—'}
                      </td>
                      <td data-label="IP" className="mono dim" style={{ fontSize: 11.5 }}>{e.ip ?? '—'}</td>
                      <td data-label="Joined" className="dim mono" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(e.createdAt)}</td>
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
