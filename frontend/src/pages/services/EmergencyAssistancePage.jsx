import { useEffect, useState } from 'react';
import { AlertOctagon, PhoneCall, ShieldAlert } from 'lucide-react';
import { bookingsApi, servicesApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function EmergencyAssistancePage() {
  const { user } = useAuth();
  const isStaff = ['STAFF', 'ADMIN'].includes(user?.role);

  const [directory, setDirectory] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({
    bookingId: '',
    stationCode: '',
    issueCategory: 'MEDICAL',
    description: '',
  });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [dir, bList, reqList] = await Promise.all([
        servicesApi.getEmergencyContacts(),
        bookingsApi.listMyBookings(),
        servicesApi.listEmergencyRequests(),
      ]);
      setDirectory(dir);
      setBookings(bList);
      setRequests(reqList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await servicesApi.createEmergencyRequest(form);
      setForm({ ...form, description: '' });
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStaffUpdate = async (id, status) => {
    try {
      await servicesApi.updateEmergencyStatus(id, { status });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading emergency assistance directory..." />;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-6 space-y-2 text-rose-950">
        <div className="flex items-center gap-2 font-extrabold text-lg text-rose-800">
          <AlertOctagon className="h-6 w-6 text-rose-600" />
          Important Safety Notice — Simulated Prototype Workflow
        </div>
        <p className="text-sm">{directory?.disclaimer}</p>
      </div>

      {/* Verified Guidance Contacts */}
      <div className="grid sm:grid-cols-3 gap-4">
        {(directory?.officialGuidanceContacts || []).map((c) => (
          <div key={c.number} className="card-surface p-5 flex items-center gap-4">
            <div className="rounded-xl bg-rose-50 p-3 text-rose-600">
              <PhoneCall className="h-6 w-6" />
            </div>
            <div>
              <p className="text-2xl font-extrabold font-mono text-navy-900">{c.number}</p>
              <p className="text-xs font-bold text-navy-900">{c.label}</p>
              <p className="text-[11px] text-slate-500">{c.scope}</p>
            </div>
          </div>
        ))}
      </div>

      <ErrorBanner message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-5 card-surface p-6 space-y-4 h-fit">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            Log Demo Assistance Request
          </h2>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Issue Category</label>
            <select
              value={form.issueCategory}
              onChange={(e) => setForm({ ...form, issueCategory: e.target.value })}
              className="input-field"
            >
              <option value="MEDICAL">Medical Assistance</option>
              <option value="SECURITY">Security Concern</option>
              <option value="STRANDED">Stranded / Missed Connection</option>
              <option value="FIRE_HAZARD">Safety / Hazard</option>
              <option value="HARASSMENT">Passenger Harassment</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Related Booking (Optional)</label>
            <select
              value={form.bookingId}
              onChange={(e) => setForm({ ...form, bookingId: e.target.value })}
              className="input-field"
            >
              <option value="">Not linked to specific PNR</option>
              {bookings.map((b) => (
                <option key={b._id} value={b._id}>
                  PNR {b.pnr} • {b.fromStationCode} → {b.toStationCode}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Station / Coach Location</label>
            <input
              type="text"
              value={form.stationCode}
              onChange={(e) => setForm({ ...form, stationCode: e.target.value })}
              placeholder="e.g. BPL or Coach B1"
              className="input-field"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Issue Description</label>
            <textarea
              required
              minLength={8}
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe the situation clearly..."
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting} className="w-full rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50">
            {submitting ? 'Submitting...' : 'Submit Demo Assistance Request'}
          </button>
        </form>

        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-navy-900">
            {isStaff ? 'Staff Emergency Request Queue' : 'My Assistance Requests'}
          </h2>
          {requests.length === 0 ? (
            <p className="text-xs text-slate-500">No emergency assistance requests logged.</p>
          ) : (
            <div className="space-y-3">
              {requests.map((r) => (
                <div key={r._id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold bg-rose-700 text-white px-2 py-0.5 rounded">
                        {r.requestId}
                      </span>
                      <span className="font-bold text-navy-900">{r.issueCategory}</span>
                    </div>
                    <StatusBadge status={r.status === 'Resolved' ? 'CONFIRMED' : 'WAITING'} />
                  </div>
                  <p className="text-slate-700">{r.description}</p>
                  {isStaff && (
                    <div className="flex gap-2 pt-1">
                      {['Submitted', 'Acknowledged', 'Dispatched', 'Resolved'].map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => handleStaffUpdate(r._id, st)}
                          className={`rounded-lg border px-2.5 py-1 font-bold ${
                            r.status === st ? 'bg-royal-600 text-white border-royal-600' : 'bg-white text-slate-700 border-slate-200'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
