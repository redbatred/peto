import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtDate } from '../lib/format';
import { Avatar, Empty, ErrorBox, OnlineDot, Pager, Spinner } from '../components/ui';

interface UserRow {
  id: string; email: string; fullName: string; phone: string | null;
  avatarUrl: string | null; locale: string; googleLinked: boolean;
  createdAt: string; online: boolean;
  _count: { pets: number; conversations: number; reviews: number; pushTokens: number };
}
interface UsersResponse { total: number; page: number; pageSize: number; users: UserRow[] }

export const Users: React.FC = () => {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');

  const params = new URLSearchParams({ page: String(page) });
  if (query) params.set('search', query);
  const { data, error, loading, refetch } = useApi<UsersResponse>(`/users?${params}`, { refreshMs: 30_000 });
  useLiveRefetch(refetch, ['user']);

  return (
    <div className="fade-in table-as-cards">
      <form
        className="search-row"
        onSubmit={(e) => { e.preventDefault(); setPage(1); setQuery(search.trim()); }}
      >
        <input
          className="input"
          placeholder="Search name, email or phone…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn" type="submit">Search</button>
        {data && <span className="dim" style={{ alignSelf: 'center', fontSize: 12.5 }}>{data.total} users</span>}
      </form>

      {error && <ErrorBox>{error}</ErrorBox>}
      {loading && !data && <Spinner />}

      {data && (
        <>
          {data.users.length === 0 ? (
            <Empty>No users match.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>User</th><th>Status</th><th>Phone</th><th>Pets</th>
                    <th>Chats</th><th>Reviews</th><th>Push</th><th>Sign-in</th><th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {data.users.map((u) => (
                    <tr key={u.id} className="click" onClick={() => navigate(`/users/${u.id}`)}>
                      <td>
                        <span className="row">
                          <Avatar url={u.avatarUrl} name={u.fullName} />
                          <span className="col">
                            <span style={{ fontWeight: 600 }}>{u.fullName}</span>
                            <span className="dim" style={{ fontSize: 11.5 }}>{u.email}</span>
                          </span>
                        </span>
                      </td>
                      <td data-label="Status"><OnlineDot online={u.online} label /></td>
                      <td data-label="Phone" className="mono dim">{u.phone ?? '—'}</td>
                      <td data-label="Pets" className="mono">{u._count.pets}</td>
                      <td data-label="Chats" className="mono">{u._count.conversations}</td>
                      <td data-label="Reviews" className="mono">{u._count.reviews}</td>
                      <td data-label="Push">{u._count.pushTokens > 0 ? <span className="badge mint">on</span> : <span className="badge dim">off</span>}</td>
                      <td data-label="Sign-in">{u.googleLinked ? <span className="badge blue">Google</span> : <span className="badge dim">email</span>}</td>
                      <td data-label="Joined" className="dim mono" style={{ whiteSpace: 'nowrap' }}>{fmtDate(u.createdAt)}</td>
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
