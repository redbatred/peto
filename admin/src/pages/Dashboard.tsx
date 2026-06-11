import React from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../lib/api';
import { fmtNum, timeAgo } from '../lib/format';
import { Avatar, BarChart, Donut, ErrorBox, Spinner, StatCard, StatusBadge } from '../components/ui';

interface Overview {
  totals: {
    users: number; businesses: number; pets: number; appointments: number;
    messages: number; conversations: number; reviews: number;
    blocks: number; reports: number; openReports: number;
  };
  appointmentsByStatus: { upcoming: number; completed: number; canceled: number; no_show: number };
  online: { users: number; clinics: number };
  messages24h: number;
  series: {
    newUsers: { date: string; count: number }[];
    newBookings: { date: string; count: number }[];
  };
  recent: {
    users: { id: string; fullName: string; email: string; avatarUrl: string | null; createdAt: string }[];
    appointments: {
      id: string; status: string; startsAt: string; createdAt: string;
      pet: { name: string; owner: { fullName: string } };
      clinic: { name: string }; service: { name: string };
    }[];
    reports: { id: string; reason: string; targetType: string; status: string; createdAt: string }[];
  };
}

export const Dashboard: React.FC = () => {
  const { data, error, loading } = useApi<Overview>('/overview', { refreshMs: 30_000 });

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  const { totals, online, appointmentsByStatus: byStatus } = data;

  return (
    <div className="fade-in">
      <div className="grid grid-stats" style={{ marginBottom: 14 }}>
        <StatCard label="Users" value={fmtNum(totals.users)} hint={`${online.users} online now`} />
        <StatCard label="Businesses" value={fmtNum(totals.businesses)} hint={`${online.clinics} online now`} accent="var(--blue)" />
        <StatCard label="Pets" value={fmtNum(totals.pets)} accent="var(--violet)" />
        <StatCard label="Bookings" value={fmtNum(totals.appointments)} hint={`${byStatus.upcoming} upcoming`} accent="var(--amber)" />
        <StatCard label="Messages 24h" value={fmtNum(data.messages24h)} hint={`${fmtNum(totals.messages)} all time`} />
        <StatCard
          label="Open reports"
          value={fmtNum(totals.openReports)}
          hint={`${fmtNum(totals.reports)} total · ${fmtNum(totals.blocks)} blocks`}
          accent={totals.openReports > 0 ? 'var(--rose)' : 'var(--mint)'}
        />
      </div>

      <div className="grid grid-3" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>New users · 14 days</h3>
          <BarChart data={data.series.newUsers} />
        </div>
        <div className="card">
          <h3>New bookings · 14 days</h3>
          <BarChart data={data.series.newBookings} accent="var(--amber)" />
        </div>
        <div className="card">
          <h3>Bookings by status</h3>
          <Donut
            parts={[
              { label: 'Upcoming', value: byStatus.upcoming, color: 'var(--blue)' },
              { label: 'Completed', value: byStatus.completed, color: 'var(--mint)' },
              { label: 'Cancelled', value: byStatus.canceled, color: 'var(--rose)' },
              { label: 'No-show', value: byStatus.no_show, color: 'var(--amber)' },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-3">
        <div className="card">
          <h3>Latest users</h3>
          {data.recent.users.map((u) => (
            <Link to={`/users/${u.id}`} key={u.id} className="row" style={{ padding: '7px 0' }}>
              <Avatar url={u.avatarUrl} name={u.fullName} />
              <span className="col" style={{ minWidth: 0, flex: 1 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{u.fullName}</span>
                <span className="dim" style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis' }}>{u.email}</span>
              </span>
              <span className="dim mono" style={{ fontSize: 11 }}>{timeAgo(u.createdAt)}</span>
            </Link>
          ))}
        </div>

        <div className="card">
          <h3>Latest bookings</h3>
          {data.recent.appointments.map((a) => (
            <div key={a.id} className="row" style={{ padding: '7px 0' }}>
              <span className="col" style={{ minWidth: 0, flex: 1 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>
                  {a.pet.name} · {a.service.name}
                </span>
                <span className="dim" style={{ fontSize: 11.5 }}>
                  {a.pet.owner.fullName} → {a.clinic.name}
                </span>
              </span>
              <StatusBadge value={a.status} />
            </div>
          ))}
        </div>

        <div className="card">
          <h3>Latest reports</h3>
          {data.recent.reports.length === 0 && <div className="empty">No reports filed.</div>}
          {data.recent.reports.map((r) => (
            <Link to="/reports" key={r.id} className="row" style={{ padding: '7px 0' }}>
              <span className="col" style={{ minWidth: 0, flex: 1 }}>
                <span style={{ fontWeight: 600, fontSize: 13, textTransform: 'capitalize' }}>
                  {r.reason} · {r.targetType}
                </span>
                <span className="dim" style={{ fontSize: 11.5 }}>{timeAgo(r.createdAt)}</span>
              </span>
              <StatusBadge value={r.status} />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
