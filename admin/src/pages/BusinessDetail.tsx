import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../lib/api';
import { fmtDate, fmtDateTime, fmtMoney } from '../lib/format';
import { Avatar, Empty, ErrorBox, OnlineDot, RevokeSessionsButton, Spinner, StatCard, StatusBadge } from '../components/ui';

interface Detail {
  id: string; email: string; fullName: string; phone: string | null;
  createdAt: string; pushEnabled: boolean; online: boolean;
  reportsAgainst: number;
  clinic: {
    id: string; name: string; kind: string; city: string; addressLine: string;
    phone: string | null; email: string | null; websiteUrl: string | null;
    description: string | null; rating: number; reviewCount: number; imageUrl: string | null;
    services: { id: string; name: string; category: string; durationMin: number; priceCents: number; currency: string }[];
    reviews: { id: string; rating: number; comment: string | null; createdAt: string; user: { fullName: string } }[];
    _count: { appointments: number; conversations: number; blocks: number };
  };
  appointments: {
    id: string; status: string; startsAt: string; type: string;
    pet: { name: string; owner: { id: string; fullName: string } };
    service: { name: string; priceCents: number; currency: string };
  }[];
}

export const BusinessDetail: React.FC = () => {
  const { id } = useParams();
  const { data, error, loading } = useApi<Detail>(`/businesses/${id}`);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  const { clinic } = data;

  return (
    <div className="fade-in">
      <Link to="/businesses" className="dim" style={{ fontSize: 12.5 }}>← All businesses</Link>

      <div className="detail-head" style={{ marginTop: 12 }}>
        <Avatar url={clinic.imageUrl} name={clinic.name} size={56} />
        <div>
          <div className="row" style={{ gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{clinic.name}</h2>
            <StatusBadge value={clinic.kind} />
            <OnlineDot online={data.online} label />
          </div>
          <div className="dim" style={{ fontSize: 13 }}>
            {clinic.addressLine}, {clinic.city}
          </div>
        </div>
        <div className="row" style={{ marginLeft: 'auto', gap: 8 }}>
          {data.reportsAgainst > 0 && (
            <span className="badge rose">
              {data.reportsAgainst} report{data.reportsAgainst > 1 ? 's' : ''} against
            </span>
          )}
          <RevokeSessionsButton path={`/businesses/${data.id}/revoke-sessions`} />
        </div>
      </div>

      <div className="grid grid-stats" style={{ marginBottom: 14 }}>
        <StatCard label="Rating" value={`${clinic.rating.toFixed(1)} ★`} hint={`${clinic.reviewCount} reviews`} accent="var(--amber)" />
        <StatCard label="Bookings" value={clinic._count.appointments} />
        <StatCard label="Services" value={clinic.services.length} accent="var(--blue)" />
        <StatCard label="Conversations" value={clinic._count.conversations} accent="var(--violet)" />
        <StatCard label="Blocks" value={clinic._count.blocks} accent="var(--rose)" />
      </div>

      <div className="grid grid-2" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>Owner account</h3>
          <dl className="kv">
            <dt>Owner</dt><dd>{data.fullName}</dd>
            <dt>Email</dt><dd>{data.email}</dd>
            <dt>Phone</dt><dd>{data.phone ?? '—'}</dd>
            <dt>Push</dt><dd>{data.pushEnabled ? 'Enabled' : 'Disabled'}</dd>
            <dt>Joined</dt><dd>{fmtDate(data.createdAt)}</dd>
            <dt>Business ID</dt><dd className="mono dim">{data.id}</dd>
            <dt>Clinic ID</dt><dd className="mono dim">{clinic.id}</dd>
          </dl>
        </div>

        <div className="card">
          <h3>Clinic profile</h3>
          <dl className="kv">
            <dt>Public phone</dt><dd>{clinic.phone ?? '—'}</dd>
            <dt>Public email</dt><dd>{clinic.email ?? '—'}</dd>
            <dt>Website</dt><dd>{clinic.websiteUrl ?? '—'}</dd>
            <dt>About</dt><dd className="ink2">{clinic.description ?? '—'}</dd>
          </dl>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Services ({clinic.services.length})</h3>
        {clinic.services.length === 0 ? (
          <Empty>No services.</Empty>
        ) : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead><tr><th>Service</th><th>Category</th><th>Duration</th><th>Price</th></tr></thead>
              <tbody>
                {clinic.services.map((s) => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.name}</td>
                    <td className="ink2" style={{ textTransform: 'capitalize' }}>{s.category}</td>
                    <td className="mono">{s.durationMin} min</td>
                    <td className="mono">{fmtMoney(s.priceCents, s.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Recent bookings</h3>
        {data.appointments.length === 0 ? (
          <Empty>No bookings.</Empty>
        ) : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead><tr><th>When</th><th>Pet</th><th>Owner</th><th>Service</th><th>Price</th><th>Status</th></tr></thead>
              <tbody>
                {data.appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.startsAt)}</td>
                    <td>{a.pet.name}</td>
                    <td><Link to={`/users/${a.pet.owner.id}`} style={{ color: 'var(--blue)' }}>{a.pet.owner.fullName}</Link></td>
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
        <h3>Latest reviews</h3>
        {clinic.reviews.length === 0 && <Empty>No reviews.</Empty>}
        {clinic.reviews.map((r) => (
          <div key={r.id} style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
            <div className="row">
              <span className="badge amber">★ {r.rating}</span>
              <span style={{ fontWeight: 600, fontSize: 13 }}>{r.user.fullName}</span>
              <span className="dim mono" style={{ marginLeft: 'auto', fontSize: 11 }}>{fmtDate(r.createdAt)}</span>
            </div>
            {r.comment && <div className="ink2" style={{ fontSize: 12.5, marginTop: 4 }}>{r.comment}</div>}
          </div>
        ))}
      </div>
    </div>
  );
};
