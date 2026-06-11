import React from 'react';
import { Link } from 'react-router-dom';
import { useApi } from '../lib/api';
import { useLiveRefetch } from '../lib/realtime';
import { fmtMoneyShort, fmtNum, timeAgo } from '../lib/format';
import { Avatar, BarChart, BarList, Delta, Donut, ErrorBox, Spinner, StatCard, StatusBadge } from '../components/ui';

interface Money { currency: string; cents: number }
interface Trend { thisWeek: number; delta: number | null }

interface Overview {
  totals: {
    users: number; businesses: number; pets: number; appointments: number;
    messages: number; conversations: number; reviews: number;
    blocks: number; reports: number; openReports: number;
  };
  appointmentsByStatus: { upcoming: number; completed: number; canceled: number; no_show: number };
  online: { users: number; clinics: number };
  messages24h: number;
  waitlist: { total: number; thisWeek: number };
  growth: { users: Trend; businesses: Trend; bookings: Trend };
  revenue: { earned: Money[]; pipeline: Money[] };
  avgRating: number;
  leaderboards: {
    topClinics: { id: string; name: string; city: string; rating: number; imageUrl: string | null; businessUserId: string | null; bookings: number }[];
    cities: { label: string; value: number }[];
    species: { label: string; value: number }[];
  };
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

const money = (list: Money[]) =>
  list.length === 0 ? '0' : fmtMoneyShort(list[0].cents, list[0].currency);

export const Dashboard: React.FC = () => {
  const { data, error, loading, refetch } = useApi<Overview>('/overview', { refreshMs: 30_000 });
  useLiveRefetch(refetch); // any platform activity refreshes the dashboard live

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  const { totals, online, appointmentsByStatus: byStatus, growth, revenue } = data;
  const pipelineAll = revenue.pipeline.reduce((s, m) => s + m.cents, 0);

  return (
    <div className="fade-in">
      <div className="grid grid-stats" style={{ marginBottom: 14 }}>
        <StatCard label="Users" value={fmtNum(totals.users)} hint={`${online.users} online · +${growth.users.thisWeek} this week`} delta={<Delta value={growth.users.delta} />} />
        <StatCard label="Businesses" value={fmtNum(totals.businesses)} hint={`${online.clinics} online · +${growth.businesses.thisWeek} this week`} accent="var(--blue)" delta={<Delta value={growth.businesses.delta} />} />
        <StatCard label="Bookings" value={fmtNum(totals.appointments)} hint={`${byStatus.upcoming} upcoming · +${growth.bookings.thisWeek} this week`} accent="var(--amber)" delta={<Delta value={growth.bookings.delta} />} />
        <StatCard label="Revenue earned" value={money(revenue.earned)} hint={pipelineAll > 0 ? `${money(revenue.pipeline)} in pipeline` : `${byStatus.completed} completed`} accent="var(--mint)" />
        <StatCard label="Pets" value={fmtNum(totals.pets)} hint={`${(totals.pets / Math.max(1, totals.users)).toFixed(1)} per user`} accent="var(--violet)" />
        <StatCard label="Avg rating" value={`${data.avgRating.toFixed(2)} ★`} hint={`${fmtNum(totals.reviews)} reviews`} accent="var(--amber)" />
        <StatCard label="Waitlist" value={fmtNum(data.waitlist.total)} hint={`+${data.waitlist.thisWeek} this week`} accent="var(--violet)" />
        <StatCard label="Messages 24h" value={fmtNum(data.messages24h)} hint={`${fmtNum(totals.messages)} all time`} accent="var(--blue)" />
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

      <div className="grid grid-3" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>Top clinics by bookings</h3>
          <BarList
            items={data.leaderboards.topClinics.map((c) => ({
              label: c.name,
              value: c.bookings,
              sub: `${c.city} · ${c.rating.toFixed(1)} ★`,
              avatar: c.imageUrl,
              href: c.businessUserId ? `/businesses/${c.businessUserId}` : undefined,
            }))}
          />
        </div>
        <div className="card">
          <h3>Pets by species</h3>
          <BarList color="var(--violet)" items={data.leaderboards.species.map((s) => ({ label: s.label, value: s.value }))} />
        </div>
        <div className="card">
          <h3>Clinics by city</h3>
          <BarList color="var(--blue)" items={data.leaderboards.cities.map((c) => ({ label: c.label, value: c.value }))} />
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
