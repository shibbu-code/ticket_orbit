import { useEffect, useState } from 'react';
import { AlertOctagon } from 'lucide-react';
import { adminApi, servicesApi } from '../../api/endpoints';
import { AdminLayout } from '../../components/AdminLayout';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminComplaintsPage() {
  const [complaints, setComplaints] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listSupportComplaints();
      setComplaints(res.complaints || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      await servicesApi.updateComplaintStatus(id, { status, adminResponse: notes[id] || '' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Complaint Management</h1>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <div key={c._id} className="card-surface p-5 space-y-2.5 text-xs">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-bold text-navy-900">
                  <span className="font-mono bg-navy-900 text-white px-2 py-0.5 rounded mr-2">{c.complaintId}</span>
                  {c.category} • {c.user?.fullName}
                </span>
                <StatusBadge status={c.status === 'Resolved' ? 'CONFIRMED' : c.status === 'Rejected' ? 'FAILED' : 'WAITING'} />
              </div>
              <p className="text-slate-700 text-sm">{c.description}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                <input
                  type="text"
                  placeholder="Admin response..."
                  value={notes[c._id] ?? c.adminResponse ?? ''}
                  onChange={(e) => setNotes({ ...notes, [c._id]: e.target.value })}
                  className="input-field flex-1 min-w-[200px] text-xs"
                />
                {['Under Review', 'In Progress', 'Resolved', 'Rejected'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateStatus(c._id, st)}
                    className="btn-secondary py-1.5 text-[11px]"
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminLostFoundPage() {
  const [data, setData] = useState({ reports: [], claims: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listSupportLostFound();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const review = async (claimId, status) => {
    try {
      await servicesApi.reviewClaim(claimId, { status, adminNotes: `Reviewed as ${status}` });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Lost &amp; Found Management</h1>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-6">
          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-bold text-navy-900">Claim Verification Queue ({data.claims.length})</h2>
            {data.claims.map((cl) => (
              <div key={cl._id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="font-bold text-navy-900">{cl.claimId} • {cl.report?.itemName} ({cl.claimant?.fullName})</span>
                  <StatusBadge status={cl.status === 'Returned' || cl.status === 'Approved' ? 'CONFIRMED' : 'WAITING'} />
                </div>
                <p className="text-slate-600">{cl.verificationDetails}</p>
                <div className="flex gap-2">
                  {['Under Verification', 'Approved', 'Returned', 'Rejected'].map((st) => (
                    <button key={st} type="button" onClick={() => review(cl._id, st)} className="btn-secondary py-1 text-[11px]">
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-bold text-navy-900">Reported Items ({data.reports.length})</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {data.reports.map((r) => (
                <div key={r._id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
                  <span className="font-mono font-bold text-navy-900">{r.reportId}</span> • <strong>{r.reportType}</strong> • {r.itemName} ({r.locationStationCode})
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminAccessibilityPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listSupportAccessibility();
      setRequests(res.requests || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      await servicesApi.updateAccessibilityStatus(id, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Accessibility Assistance Management</h1>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <div key={r._id} className="card-surface p-5 flex flex-wrap justify-between items-center gap-3 text-xs">
              <div>
                <span className="font-mono font-bold bg-navy-900 text-white px-2 py-0.5 rounded mr-2">{r.requestId}</span>
                <strong>{r.user?.fullName}</strong> • {r.stationCode} ({r.journeyDate}) • {r.assistanceTypes.join(', ')}
              </div>
              <select value={r.status} onChange={(e) => updateStatus(r._id, e.target.value)} className="input-field w-auto py-1 text-xs">
                {['Requested', 'Accepted', 'Assigned', 'In Progress', 'Completed', 'Cancelled'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminEmergencyPage() {
  const [data, setData] = useState({ requests: [], disclaimer: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await adminApi.listSupportEmergency();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateStatus = async (id, status) => {
    try {
      await servicesApi.updateEmergencyStatus(id, { status });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Emergency Assistance Queue (Simulated)</h1>
      <div className="rounded-xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900 flex items-center gap-2">
        <AlertOctagon className="h-4 w-4 text-rose-600 shrink-0" />
        <span>{data.disclaimer || 'Simulated emergency assistance queue — not connected to official emergency dispatch.'}</span>
      </div>
      <ErrorBanner message={error} />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="space-y-3">
          {data.requests.map((r) => (
            <div key={r._id} className="card-surface p-5 border-l-4 border-l-rose-500 flex flex-wrap justify-between items-center gap-3 text-xs">
              <div>
                <span className="font-mono font-bold bg-rose-700 text-white px-2 py-0.5 rounded mr-2">{r.requestId}</span>
                <strong>{r.issueCategory}</strong> • {r.user?.fullName} • {r.description}
              </div>
              <select value={r.status} onChange={(e) => updateStatus(r._id, e.target.value)} className="input-field w-auto py-1 text-xs">
                {['Submitted', 'Acknowledged', 'Dispatched', 'Resolved'].map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
