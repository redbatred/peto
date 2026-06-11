import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../lib/api';
import { fmtDate, fmtDateTime, fmtMoney } from '../lib/format';
import { Avatar, Empty, ErrorBox, OnlineDot, RevokeSessionsButton, Spinner, StatCard, StatusBadge } from '../components/ui';

interface Detail {
  id: string; email: string; fullName: string; phone: string | null;
  avatarUrl: string | null; locale: string; googleLinked: boolean;
  createdAt: string; online: boolean;
  pets: {
    id: string; name: string; species: string; breed: string | null; photoUrl: string | null;
    _count: { appointments: number; vaccines: number };
  }[];
  reviews: { id: string; rating: number; comment: string | null; createdAt: string; clinic: { name: string } }[];
  appointments: {
    id: string; status: string; startsAt: string; type: string;
    pet: { name: string };
    clinic: { id: string; name: string };
    service: { name: string; priceCents: number; currency: string };
  }[];
  reportsAgainst: number;
  reportsBy: number;
  _count: { conversations: number; pushTokens: number };
}

export const UserDetail: React.FC = () => {
  const { id } = useParams();
  const { data, error, loading } = useApi<Detail>(`/users/${id}`);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  return (
    <div className="fade-in">
      <Link to="/users" className="dim" style={{ fontSize: 12.5 }}>← All users</Link>

      <div className="detail-head" style={{ marginTop: 12 }}>
        <Avatar url={data.avatarUrl} name={data.fullName} size={56} />
        <div>
          <div className="row" style={{ gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{data.fullName}</h2>
            <OnlineDot online={data.online} label />
          </div>
          <div className="dim" style={{ fontSize: 13 }}>{data.email}</div>
        </div>
        <div className="row" style={{ marginLeft: 'auto', gap: 8 }}>
          {data.reportsAgainst > 0 && (
            <span className="badge rose">
              {data.reportsAgainst} report{data.reportsAgainst > 1 ? 's' : ''} against
            </span>
          )}
          <RevokeSessionsButton path={`/users/${data.id}/revoke-sessions`} />
        </div>
      </div>

      <div className="grid grid-stats" style={{ marginBottom: 14 }}>
        <StatCard label="Pets" value={data.pets.length} accent="var(--violet)" />
        <StatCard label="Bookings" value={data.appointments.length} accent="var(--amber)" />
        <StatCard label="Conversations" value={data._count.conversations} />
        <StatCard label="Reviews" value={data.reviews.length} accent="var(--blue)" />
        <StatCard label="Reports filed" value={data.reportsBy} accent="var(--rose)" />
      </div>

      <div className="grid grid-2" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>Profile</h3>
          <dl className="kv">
            <dt>Email</dt><dd>{data.email}</dd>
            <dt>Phone</dt><dd>{data.phone ?? '—'}</dd>
            <dt>Language</dt><dd className="mono">{data.locale}</dd>
            <dt>Sign-in</dt><dd>{data.googleLinked ? 'Google-linked' : 'Email + password'}</dd>
            <dt>Push devices</dt><dd className="mono">{data._count.pushTokens}</dd>
            <dt>Joined</dt><dd>{fmtDate(data.createdAt)}</dd>
            <dt>User ID</dt><dd className="mono dim">{data.id}</dd>
          </dl>
        </div>

        <div className="card">
          <h3>Pets</h3>
          {data.pets.length === 0 && <Empty>No pets.</Empty>}
          {data.pets.map((p) => (
            <Link to={`/pets/${p.id}`} key={p.id} className="row" style={{ padding: '7px 0' }}>
              <Avatar url={p.photoUrl} name={p.name} />
              <span className="col" style={{ flex: 1 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{p.name}</span>
                <span className="dim" style={{ fontSize: 11.5, textTransform: 'capitalize' }}>
                  {p.species}{p.breed ? ` · ${p.breed}` : ''}
                </span>
              </span>
              <span className="dim mono" style={{ fontSize: 11.5 }}>
                {p._count.appointments} visits · {p._count.vaccines} vax
              </span>
            </Link>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Recent bookings</h3>
        {data.appointments.length === 0 ? (
          <Empty>No bookings.</Empty>
        ) : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead>
                <tr><th>When</th><th>Pet</th><th>Clinic</th><th>Service</th><th>Price</th><th>Status</th></tr>
              </thead>
              <tbody>
                {data.appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.startsAt)}</td>
                    <td>{a.pet.name}</td>
                    <td>{a.clinic.name}</td>
                    <td>{a.service.name}</td>
                    <td className="mono">{fmtMoney(a.service.priceCents, a.service.currency)}</td>
                    <td><StatusBadge value={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <h3>Reviews written</h3>
        {data.reviews.length === 0 && <Empty>No reviews.</Empty>}
        {data.reviews.map((r) => (
          <div key={r.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
            <div className="row">
              <span className="badge amber">★ {r.rating}</span>
              <span style={{ fontWeight: 600, fontSize: 13 }}>{r.clinic.name}</span>
              <span className="dim mono" style={{ marginLeft: 'auto', fontSize: 11 }}>{fmtDate(r.createdAt)}</span>
            </div>
            {r.comment && <div className="ink2" style={{ fontSize: 12.5, marginTop: 4 }}>{r.comment}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};
