import { useEffect, useState } from 'react';
import { adminApi } from '../../api/endpoints';
import { AdminLayout } from '../../components/AdminLayout';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [bookingType, setBookingType] = useState('');
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [res, ana] = await Promise.all([
        adminApi.listBookings({ q, status, bookingType }),
        adminApi.getBookingAnalytics(),
      ]);
      setBookings(res.bookings || []);
      setAnalytics(ana);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status, bookingType]);

  const inspectBooking = async (id) => {
    try {
      const det = await adminApi.getBookingDetails(id);
      setSelectedDetail(det);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Booking Management (Part 1 Integration)</h1>
          <p className="text-xs text-slate-600">Monitor standard, mid-journey, group, waitlisted, and cancelled reservations.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex flex-wrap gap-2"
        >
          <input
            type="text"
            placeholder="Search PNR or station..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="input-field w-44 text-xs"
          />
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="input-field w-auto text-xs">
            <option value="">All Status</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="WAITING">Waiting</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          <select value={bookingType} onChange={(e) => setBookingType(e.target.value)} className="input-field w-auto text-xs">
            <option value="">All Types</option>
            <option value="STANDARD">Standard</option>
            <option value="MID_JOURNEY">Mid-Journey</option>
            <option value="GROUP">Group</option>
          </select>
          <button type="submit" className="btn-primary py-2 text-xs">Filter</button>
        </form>
      </div>

      {analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {(analytics.byType || []).map((t) => (
            <div key={t._id} className="card-surface p-4 text-xs">
              <p className="text-slate-500 font-semibold">{t._id} Bookings</p>
              <p className="text-xl font-extrabold font-mono text-navy-900 mt-1">{t.count}</p>
            </div>
          ))}
        </div>
      )}

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="p-3">PNR</th>
                <th className="p-3">Passenger</th>
                <th className="p-3">Train &amp; Segment</th>
                <th className="p-3">Type</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Fare</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((b) => (
                <tr key={b._id} className="hover:bg-slate-50 cursor-pointer" onClick={() => inspectBooking(b._id)}>
                  <td className="p-3 font-mono font-bold text-royal-600">{b.pnr}</td>
                  <td className="p-3">{b.user?.fullName}</td>
                  <td className="p-3">
                    {b.train?.trainNumber} • {b.fromStationCode} → {b.toStationCode} ({b.journeyDate})
                  </td>
                  <td className="p-3">{b.bookingType}</td>
                  <td className="p-3"><StatusBadge status={b.status} /></td>
                  <td className="p-3 text-right font-mono font-bold">₹{b.totalFare}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedDetail && (
        <div className="card-surface p-5 space-y-3 border-royal-200">
          <h2 className="text-sm font-bold text-navy-900">
            Allocation &amp; Audit Details for PNR {selectedDetail.booking.pnr}
          </h2>
          <div className="flex flex-wrap gap-2 text-xs">
            {selectedDetail.allocations.map((a) => (
              <span key={a._id} className="rounded-lg bg-slate-100 px-3 py-1 font-mono">
                {a.seatLabel} [{a.fromStationCode}→{a.toStationCode}] ({a.status} • {a.allocationSource})
              </span>
            ))}
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminWaitingListPage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    adminApi
      .listWaitingList()
      .then((res) => setEntries(res.entries || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Global Waiting List Monitor</h1>
      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="p-3">PNR</th>
                <th className="p-3">Passenger</th>
                <th className="p-3">Train &amp; Segment</th>
                <th className="p-3">Queue #</th>
                <th className="p-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e) => (
                <tr key={e._id}>
                  <td className="p-3 font-mono font-bold">{e.booking?.pnr}</td>
                  <td className="p-3">{e.user?.fullName}</td>
                  <td className="p-3">{e.train?.trainNumber} • {e.fromStationCode} → {e.toStationCode} ({e.journeyDate})</td>
                  <td className="p-3 font-mono font-bold">WL #{e.queueNumber}</td>
                  <td className="p-3"><StatusBadge status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminPassengersPage() {
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState('');
  const [selected360, setSelected360] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi.listPassengers({ q, role: 'PASSENGER' });
      setUsers(res.users || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggleStatus = async (u) => {
    try {
      await adminApi.updatePassengerStatus(u._id, u.isActive === false);
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const inspectUser = async (id) => {
    try {
      const data = await adminApi.getPassenger360(id);
      setSelected360(data);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-navy-900">Passenger Management</h1>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            placeholder="Search name or email..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="input-field w-52 text-xs"
          />
          <button type="submit" className="btn-primary py-2 text-xs">Search</button>
        </form>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="p-3">Passenger</th>
                <th className="p-3">Email</th>
                <th className="p-3">ID Proof (Masked)</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="p-3 font-bold text-navy-900">{u.fullName}</td>
                  <td className="p-3">{u.email}</td>
                  <td className="p-3 font-mono">{u.idProofNumber || 'None'}</td>
                  <td className="p-3">
                    <StatusBadge status={u.isActive !== false ? 'CONFIRMED' : 'CANCELLED'} />
                  </td>
                  <td className="p-3 text-right space-x-2">
                    <button type="button" onClick={() => inspectUser(u._id)} className="text-royal-600 font-bold hover:underline">
                      360° View
                    </button>
                    <button type="button" onClick={() => toggleStatus(u)} className="text-slate-700 font-bold hover:underline">
                      {u.isActive !== false ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected360 && (
        <div className="card-surface p-5 space-y-2 text-xs border-royal-200">
          <h2 className="text-sm font-bold text-navy-900">
            {selected360.user.fullName} ({selected360.user.email})
          </h2>
          <p className="text-slate-600">
            Bookings: <strong>{selected360.bookings.length}</strong> • Complaints:{' '}
            <strong>{selected360.complaints.length}</strong> • Assistance Requests:{' '}
            <strong>{selected360.assistanceRequests.length}</strong>
          </p>
        </div>
      )}
    </AdminLayout>
  );
}
