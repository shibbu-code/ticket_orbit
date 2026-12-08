import { useEffect, useState } from 'react';
import { Accessibility, CheckCircle2, Info } from 'lucide-react';
import { bookingsApi, servicesApi, trainsApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const ASSISTANCE_OPTIONS = [
  { id: 'WHEELCHAIR', label: 'Wheelchair Support' },
  { id: 'STATION_NAVIGATION', label: 'Station Navigation Guidance' },
  { id: 'BOARDING', label: 'Coach Boarding Support' },
  { id: 'ELDERLY_SUPPORT', label: 'Senior / Elderly Passenger Care' },
  { id: 'DISABILITY_SUPPORT', label: 'Accessibility & Mobility Support' },
];

const STAFF_STATUSES = ['Requested', 'Accepted', 'Assigned', 'In Progress', 'Completed', 'Cancelled'];

export function AccessibilityAssistancePage() {
  const { user } = useAuth();
  const isStaff = ['STAFF', 'ADMIN'].includes(user?.role);

  const [stations, setStations] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [stationDir, setStationDir] = useState([]);
  const [requests, setRequests] = useState([]);

  const [stationCode, setStationCode] = useState('BPL');
  const [bookingId, setBookingId] = useState('');
  const [journeyDate, setJourneyDate] = useState(tomorrowDate());
  const [assistanceTypes, setAssistanceTypes] = useState(['WHEELCHAIR', 'BOARDING']);
  const [notes, setNotes] = useState('');

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [stList, bList, dir, reqList] = await Promise.all([
        trainsApi.listStations(),
        bookingsApi.listMyBookings(),
        servicesApi.getAccessibilityStationsInfo(),
        servicesApi.listAccessibilityRequests(),
      ]);
      setStations(stList);
      setBookings(bList);
      setStationDir(dir.stations || []);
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

  const toggleType = (id) => {
    setAssistanceTypes((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await servicesApi.createAccessibilityRequest({
        bookingId: bookingId || null,
        stationCode,
        journeyDate,
        assistanceTypes,
        notes,
      });
      setNotes('');
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      await servicesApi.updateAccessibilityStatus(id, {
        status,
        assignedStaffName: isStaff ? user?.fullName : '',
      });
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading accessibility support directory..." />;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-navy-900">Accessibility Assistance</h1>
        <p className="text-sm text-slate-600 mt-1">
          Dedicated support for wheelchair access, station navigation, boarding assistance, senior citizens, and passengers with disabilities.
        </p>
      </div>

      <ErrorBanner message={error} />

      <div className="grid lg:grid-cols-12 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-6 card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-navy-900 flex items-center gap-2">
            <Accessibility className="h-5 w-5 text-royal-600" />
            Request Station &amp; Boarding Support
          </h2>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Station</label>
              <select value={stationCode} onChange={(e) => setStationCode(e.target.value)} className="input-field">
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Date</label>
              <input type="date" value={journeyDate} onChange={(e) => setJourneyDate(e.target.value)} className="input-field" required />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Linked Booking (Optional)</label>
            <select value={bookingId} onChange={(e) => setBookingId(e.target.value)} className="input-field">
              <option value="">General Station Assistance</option>
              {bookings.map((b) => (
                <option key={b._id} value={b._id}>
                  PNR {b.pnr} • {b.fromStationCode} → {b.toStationCode}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-2">Support Required</label>
            <div className="flex flex-wrap gap-2">
              {ASSISTANCE_OPTIONS.map((opt) => {
                const active = assistanceTypes.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => toggleType(opt.id)}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-royal-600 bg-royal-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Additional Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Any specific coach gate or mobility preferences..."
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting || assistanceTypes.length === 0} className="btn-primary w-full py-3">
            {submitting ? 'Submitting...' : 'Submit Accessibility Request'}
          </button>
        </form>

        {/* Station Accessibility Directory */}
        <div className="lg:col-span-6 card-surface p-6 space-y-4">
          <h2 className="text-base font-bold text-navy-900">Station Accessibility Amenities (Demo Data)</h2>
          <div className="space-y-3">
            {stationDir.map((st) => (
              <div key={st.stationCode} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-navy-900">
                    {st.stationCode} — {st.stationName}
                  </span>
                  <span className="text-emerald-700 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Wheelchairs &amp; Ramps
                  </span>
                </div>
                <p className="text-slate-600">
                  {st.helpDeskLocation} • Tactile Paths: {st.tactilePathways ? 'Yes' : 'Limited'} • Battery Cart: {st.batteryCartAvailable ? 'Yes' : 'No'}
                </p>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-royal-600" />
            Simulated station accessibility directory for prototype use.
          </p>
        </div>
      </div>

      {/* Requests Tracker + Staff Queue */}
      <div className="card-surface p-6 space-y-4">
        <h2 className="text-lg font-bold text-navy-900">
          {isStaff ? 'Staff Accessibility Queue & Requests' : 'My Accessibility Requests'}
        </h2>
        {requests.length === 0 ? (
          <p className="text-xs text-slate-500">No accessibility requests submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <div key={r._id} className="rounded-xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono font-bold bg-navy-900 text-white px-2 py-0.5 rounded">{r.requestId}</span>
                    <span className="font-bold text-navy-900">{r.stationCode} ({r.journeyDate})</span>
                    <StatusBadge status={r.status === 'Completed' ? 'CONFIRMED' : r.status === 'Cancelled' ? 'CANCELLED' : 'WAITING'} />
                  </div>
                  <p className="text-slate-600 mt-1">
                    Support: {r.assistanceTypes.join(', ')} {r.notes ? `• ${r.notes}` : ''}
                  </p>
                </div>

                {isStaff ? (
                  <select
                    value={r.status}
                    onChange={(e) => handleStatusUpdate(r._id, e.target.value)}
                    className="input-field w-auto py-1 text-xs"
                  >
                    {STAFF_STATUSES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                ) : (
                  r.status === 'Requested' && (
                    <button
                      type="button"
                      onClick={() => handleStatusUpdate(r._id, 'Cancelled')}
                      className="text-rose-600 font-semibold hover:underline self-start"
                    >
                      Cancel Request
                    </button>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
