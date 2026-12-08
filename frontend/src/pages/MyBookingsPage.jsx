import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Ticket, ArrowRight, QrCode, Navigation } from 'lucide-react';
import { bookingsApi } from '../api/endpoints';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

export function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBookings = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await bookingsApi.listMyBookings(statusFilter);
      setBookings(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookings();
  }, [statusFilter]);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">My Bookings</h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage confirmed tickets, waitlisted reservations, and cancellations.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['', 'CONFIRMED', 'WAITING', 'CANCELLED', 'FAILED'].map((st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition ${
                statusFilter === st
                  ? 'border-royal-600 bg-royal-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {st || 'ALL'}
            </button>
          ))}
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadBookings} />

      {loading ? (
        <LoadingState message="Fetching your booking history..." />
      ) : bookings.length === 0 ? (
        <div className="card-surface p-12 text-center space-y-3">
          <Ticket className="h-10 w-10 text-slate-400 mx-auto" />
          <p className="text-base font-bold text-navy-900">No bookings match this filter</p>
          <Link to="/search" className="btn-primary inline-flex">
            Search &amp; Book a Train
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((b) => (
            <div key={b._id} className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2.5 py-0.5 rounded">
                    {b.pnr}
                  </span>
                  <span className="text-base font-bold text-navy-900">
                    {b.train?.trainNumber} • {b.train?.name}
                  </span>
                  <StatusBadge status={b.status} />
                  <span className="text-[11px] font-semibold bg-slate-100 text-slate-600 px-2 py-0.5 rounded">
                    {b.bookingType}
                  </span>
                </div>
                <p className="text-sm text-slate-600">
                  <strong>{b.fromStationCode}</strong> ({b.departureTime}) → <strong>{b.toStationCode}</strong> ({b.arrivalTime}) •{' '}
                  {b.journeyDate} • Class {b.coachClass}
                </p>
                <p className="text-xs text-slate-500">
                  Passengers ({b.passengers.length}):{' '}
                  {b.passengers
                    .map((p) => `${p.name} [${p.assignedSeatLabel || `WL #${b.waitingInfo?.queueNumber || '-'}`}]`)
                    .join(', ')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="text-right mr-1">
                  <p className="text-xs text-slate-500">Total Fare</p>
                  <p className="text-lg font-extrabold font-mono text-navy-900">₹{b.totalFare}</p>
                </div>
                {b.status === 'CONFIRMED' && (
                  <Link
                    to={`/journey/boarding-pass/${b._id}`}
                    className="btn-secondary py-2 text-xs"
                  >
                    <QrCode className="h-3.5 w-3.5 text-royal-600" />
                    QR Pass
                  </Link>
                )}
                <Link
                  to={`/journey/timeline/${b._id}`}
                  className="btn-secondary py-2 text-xs"
                >
                  <Navigation className="h-3.5 w-3.5 text-royal-600" />
                  Timeline
                </Link>
                <Link to={`/bookings/${b._id}`} className="btn-primary py-2 text-xs">
                  View Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
