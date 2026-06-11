import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApi } from '../lib/api';
import { fmtDate, fmtDateTime, fmtMoney } from '../lib/format';
import { Avatar, Empty, ErrorBox, Spinner, StatCard, StatusBadge } from '../components/ui';

interface PetDetailData {
  id: string; name: string; species: string; breed: string | null; gender: string;
  birthDate: string | null; weightKg: number | null; colorHex: string | null;
  photoUrl: string | null; microchipId: string | null; notes: string | null;
  createdAt: string; updatedAt: string;
  owner: { id: string; fullName: string; email: string; avatarUrl: string | null; phone: string | null };
  passport: { passportNumber: string; issuedAt: string; issuedBy: string; country: string } | null;
  vaccines: { id: string; name: string; status: string; administeredAt: string | null; dueAt: string | null; batchNumber: string | null; clinicName: string | null }[];
  medicalRecords: { id: string; kind: string; title: string; date: string; vetName: string | null; summary: string | null; clinicName: string | null }[];
  reminders: { id: string; kind: string; title: string; dueAt: string; status: string; notes: string | null }[];
  documents: { id: string; name: string; fileUrl: string; mimeType: string; sizeBytes: number; createdAt: string }[];
  appointments: { id: string; status: string; startsAt: string; type: string; notes: string | null; clinic: { id: string; name: string } | null; service: { name: string; priceCents: number; currency: string } | null }[];
}

function ageOf(birthDate: string | null): string | null {
  if (!birthDate) return null;
  const b = new Date(birthDate);
  const now = new Date();
  let months = (now.getFullYear() - b.getFullYear()) * 12 + (now.getMonth() - b.getMonth());
  if (now.getDate() < b.getDate()) months--;
  if (months < 0) return null;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return y > 0 ? `${y}y ${m}m` : `${m}m`;
}

const fmtBytes = (n: number) => (n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1048576).toFixed(1)} MB`);

export const PetDetail: React.FC = () => {
  const { id } = useParams();
  const { data, error, loading } = useApi<PetDetailData>(`/pets/${id}`);

  if (loading && !data) return <Spinner />;
  if (error) return <ErrorBox>{error}</ErrorBox>;
  if (!data) return null;

  const age = ageOf(data.birthDate);

  return (
    <div className="fade-in">
      <Link to={`/users/${data.owner.id}`} className="dim" style={{ fontSize: 12.5 }}>← {data.owner.fullName}</Link>

      <div className="detail-head" style={{ marginTop: 12 }}>
        <Avatar url={data.photoUrl} name={data.name} size={56} />
        <div>
          <div className="row" style={{ gap: 10 }}>
            <h2 style={{ margin: 0, fontSize: 19 }}>{data.name}</h2>
            <span className="badge violet" style={{ textTransform: 'capitalize' }}>{data.species}</span>
          </div>
          <div className="dim" style={{ fontSize: 13, textTransform: 'capitalize' }}>
            {[data.breed, data.gender].filter(Boolean).join(' · ') || '—'}
          </div>
        </div>
      </div>

      <div className="grid grid-stats" style={{ marginBottom: 14 }}>
        <StatCard label="Age" value={age ?? '—'} accent="var(--violet)" />
        <StatCard label="Weight" value={data.weightKg != null ? `${data.weightKg} kg` : '—'} accent="var(--blue)" />
        <StatCard label="Visits" value={data.appointments.length} accent="var(--amber)" />
        <StatCard label="Vaccines" value={data.vaccines.length} accent="var(--mint)" />
        <StatCard label="Records" value={data.medicalRecords.length} />
        <StatCard label="Documents" value={data.documents.length} accent="var(--blue)" />
      </div>

      <div className="grid grid-2" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>Profile</h3>
          <dl className="kv">
            <dt>Species</dt><dd style={{ textTransform: 'capitalize' }}>{data.species}</dd>
            <dt>Breed</dt><dd>{data.breed ?? '—'}</dd>
            <dt>Gender</dt><dd style={{ textTransform: 'capitalize' }}>{data.gender}</dd>
            <dt>Birth date</dt><dd>{data.birthDate ? `${fmtDate(data.birthDate)}${age ? ` (${age})` : ''}` : '—'}</dd>
            <dt>Weight</dt><dd>{data.weightKg != null ? `${data.weightKg} kg` : '—'}</dd>
            <dt>Colour</dt><dd>
              {data.colorHex ? (
                <span className="row" style={{ gap: 7 }}>
                  <span style={{ width: 14, height: 14, borderRadius: 4, background: data.colorHex, border: '1px solid var(--line-strong)' }} />
                  <span className="mono">{data.colorHex}</span>
                </span>
              ) : '—'}
            </dd>
            <dt>Microchip</dt><dd className="mono">{data.microchipId ?? '—'}</dd>
            <dt>Owner</dt><dd><Link to={`/users/${data.owner.id}`} style={{ color: 'var(--blue)' }}>{data.owner.fullName}</Link></dd>
            <dt>Added</dt><dd>{fmtDate(data.createdAt)}</dd>
            <dt>Pet ID</dt><dd className="mono dim">{data.id}</dd>
          </dl>
          {data.notes && (
            <div className="ink2" style={{ marginTop: 10, fontSize: 12.5 }}>
              <strong style={{ color: 'var(--ink-3)', fontSize: 10.5, letterSpacing: '0.08em' }}>NOTES </strong>
              {data.notes}
            </div>
          )}
        </div>

        <div className="card">
          <h3>Passport</h3>
          {data.passport ? (
            <dl className="kv">
              <dt>Number</dt><dd className="mono">{data.passport.passportNumber}</dd>
              <dt>Country</dt><dd>{data.passport.country}</dd>
              <dt>Issued by</dt><dd>{data.passport.issuedBy}</dd>
              <dt>Issued at</dt><dd>{fmtDate(data.passport.issuedAt)}</dd>
            </dl>
          ) : (
            <Empty>No passport on file.</Empty>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Vaccines ({data.vaccines.length})</h3>
        {data.vaccines.length === 0 ? <Empty>No vaccines.</Empty> : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead><tr><th>Vaccine</th><th>Status</th><th>Given</th><th>Due</th><th>Batch</th><th>Clinic</th></tr></thead>
              <tbody>
                {data.vaccines.map((v) => (
                  <tr key={v.id}>
                    <td style={{ fontWeight: 600 }}>{v.name}</td>
                    <td><StatusBadge value={v.status} /></td>
                    <td className="mono dim">{v.administeredAt ? fmtDate(v.administeredAt) : '—'}</td>
                    <td className="mono dim">{v.dueAt ? fmtDate(v.dueAt) : '—'}</td>
                    <td className="mono dim">{v.batchNumber ?? '—'}</td>
                    <td className="ink2">{v.clinicName ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <h3>Medical records ({data.medicalRecords.length})</h3>
        {data.medicalRecords.length === 0 ? <Empty>No records.</Empty> : (
          data.medicalRecords.map((r) => (
            <div key={r.id} style={{ padding: '9px 0', borderBottom: '1px solid var(--line)' }}>
              <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                <span className="badge dim" style={{ textTransform: 'capitalize' }}>{r.kind}</span>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{r.title}</span>
                <span className="dim mono" style={{ marginLeft: 'auto', fontSize: 11 }}>{fmtDate(r.date)}</span>
              </div>
              <div className="dim" style={{ fontSize: 11.5, marginTop: 3 }}>
                {[r.vetName, r.clinicName].filter(Boolean).join(' · ') || '—'}
              </div>
              {r.summary && <div className="ink2" style={{ fontSize: 12.5, marginTop: 4 }}>{r.summary}</div>}
            </div>
          ))
        )}
      </div>

      <div className="grid grid-2" style={{ marginBottom: 14 }}>
        <div className="card">
          <h3>Reminders ({data.reminders.length})</h3>
          {data.reminders.length === 0 ? <Empty>No reminders.</Empty> : (
            data.reminders.map((r) => (
              <div key={r.id} className="row" style={{ padding: '7px 0', gap: 10 }}>
                <span className="col" style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 600, fontSize: 13 }}>{r.title}</span>
                  <span className="dim" style={{ fontSize: 11.5, textTransform: 'capitalize' }}>{r.kind} · {fmtDate(r.dueAt)}</span>
                </span>
                <StatusBadge value={r.status} />
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h3>Documents ({data.documents.length})</h3>
          {data.documents.length === 0 ? <Empty>No documents.</Empty> : (
            data.documents.map((d) => (
              <a key={d.id} href={d.fileUrl} target="_blank" rel="noreferrer" className="row" style={{ padding: '7px 0', gap: 10 }}>
                <span className="col" style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--blue)' }}>{d.name}</span>
                  <span className="dim" style={{ fontSize: 11.5 }}>{d.mimeType} · {fmtBytes(d.sizeBytes)} · {fmtDate(d.createdAt)}</span>
                </span>
              </a>
            ))
          )}
        </div>
      </div>

      <div className="card">
        <h3>Bookings ({data.appointments.length})</h3>
        {data.appointments.length === 0 ? <Empty>No bookings.</Empty> : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table>
              <thead><tr><th>When</th><th>Clinic</th><th>Service</th><th>Price</th><th>Status</th></tr></thead>
              <tbody>
                {data.appointments.map((a) => (
                  <tr key={a.id}>
                    <td className="mono" style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(a.startsAt)}</td>
                    <td>{a.clinic ? <Link to={`/businesses`} style={{ color: 'var(--ink)' }}>{a.clinic.name}</Link> : '—'}</td>
                    <td className="ink2">{a.service?.name ?? '—'}</td>
                    <td className="mono">{a.service ? fmtMoney(a.service.priceCents, a.service.currency) : '—'}</td>
                    <td><StatusBadge value={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
