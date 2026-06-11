import React from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../lib/api';
import { Avatar, Empty, ErrorBox, Spinner } from '../components/ui';

interface Presence {
  users: { id: string; fullName: string; email: string; avatarUrl: string | null }[];
  clinics: { id: string; name: string; city: string; imageUrl: string | null; businessUser: { id: string } | null }[];
}

/** Who is connected to the realtime layer right now. Refreshes every 10s. */
export const Live: React.FC = () => {
  const { data, error, loading } = useApi<Presence>('/presence', { refreshMs: 10_000 });

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  return (
    <div className="fade-in grid grid-2">
      <div className="card">
        <h3>
          <span className="dot on" style={{ marginRight: 7 }} />
          Users online · {data.users.length}
        </h3>
        {data.users.length === 0 && <Empty>No users connected right now.</Empty>}
        {data.users.map((u) => (
          <Link to={`/users/${u.id}`} key={u.id} className="row" style={{ padding: '7px 0' }}>
            <Avatar url={u.avatarUrl} name={u.fullName} />
            <span className="col">
              <span style={{ fontWeight: 600, fontSize: 13 }}>{u.fullName}</span>
              <span className="dim" style={{ fontSize: 11.5 }}>{u.email}</span>
            </span>
            <span className="dot on" style={{ marginLeft: 'auto' }} />
          </Link>
        ))}
      </div>

      <div className="card">
        <h3>
          <span className="dot on" style={{ marginRight: 7 }} />
          Businesses online · {data.clinics.length}
        </h3>
        {data.clinics.length === 0 && <Empty>No businesses connected right now.</Empty>}
        {data.clinics.map((c) => (
          <Link
            to={c.businessUser ? `/businesses/${c.businessUser.id}` : '/businesses'}
            key={c.id}
            className="row"
            style={{ padding: '7px 0' }}
          >
            <Avatar url={c.imageUrl} name={c.name} />
            <span className="col">
              <span style={{ fontWeight: 600, fontSize: 13 }}>{c.name}</span>
              <span className="dim" style={{ fontSize: 11.5 }}>{c.city}</span>
            </span>
            <span className="dot on" style={{ marginLeft: 'auto' }} />
          </Link>
        ))}
      </div>
    </div>
  );
};
