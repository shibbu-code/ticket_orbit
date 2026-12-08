import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { AlertTriangle, ArrowLeft, ArrowUpCircle, CheckCircle2, History, XCircle } from 'lucide-react';
import { bookingsApi, upgradesApi } from '../api/endpoints';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

export function BookingDetailsPage() {
  const { bookingId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelReason, setCancelReason] = useState('Change in travel plans');
  const [cancelling, setCancelling] = useState(false);
  const [actionBanner, setActionBanner] = useState('');

  const loadDetails = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await bookingsApi.getBookingDetails(bookingId);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetails();
  }, [bookingId]);

  const handleCancel = async () => {
    setCancelling(true);
    setError('');
    try {
      const res = await bookingsApi.cancelBooking(bookingId, cancelReason);
      setActionBanner(
        `Ticket cancelled. Refund ₹${res.refundAmount} initiated.${
          res.promotedWaitlist?.length
            ? ` ${res.promotedWaitlist.length} waitlisted passenger(s) were automatically promoted!`
            : ''
        }`
      );
      await loadDetails();
    } catch (err) {
      setError(err.message);
    } finally {
      setCancelling(false);
    }
  };

  const handleToggleUpgrade = async () => {
    if (!data?.booking) return;
    try {
      await upgradesApi.setPreference(bookingId, {
        optedIn: !data.booking.upgradePreference?.optedIn,
      });
      await loadDetails();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading booking details..." />;
  if (error && !data) return <div className="mx-auto max-w-5xl p-8"><ErrorBanner message={error} /></div>;
  if (!data) return null;

  const { booking, allocations, waitingInfo } = data;
  const canCancel = ['CONFIRMED', 'WAITING', 'PENDING_PAYMENT'].includes(booking.status);

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <Link to="/bookings" className="inline-flex items-center gap-1.5 text-xs font-bold text-royal-600 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Bookings
      </Link>

      <ErrorBanner message={error} />

      {actionBanner && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {/* Main Ticket Card */}
      <div className="card-surface p-6 sm:p-8 grid md:grid-cols-12 gap-6">
        <div className="md:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-mono text-sm font-extrabold bg-navy-900 text-white px-3 py-1 rounded-lg">
              PNR {booking.pnr}
            </span>
            <StatusBadge status={booking.status} />
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-600">
              {booking.bookingType}
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-extrabold text-navy-900">
              {booking.train?.trainNumber} — {booking.train?.name}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {booking.fromStationName} ({booking.fromStationCode}, {booking.departureTime}) →{' '}
              {booking.toStationName} ({booking.toStationCode}, {booking.arrivalTime})
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Date: <strong>{booking.journeyDate}</strong> • Class: <strong>{booking.coachClass}</strong> • Distance:{' '}
              {booking.distanceKm} km • Segment [{booking.fromIndex} → {booking.toIndex})
            </p>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Passengers
            </h2>
            {booking.passengers.map((p) => (
              <div
                key={p._id}
                className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-sm"
              >
                <div>
                  <span className="font-bold text-navy-900">{p.name}</span>
                  <span className="text-xs text-slate-500 ml-2">
                    {p.age} yrs • {p.gender}
                  </span>
                </div>
                <span className="font-mono text-xs font-bold text-royal-700">
                  {p.assignedSeatLabel
                    ? `${p.assignedSeatLabel} (${p.assignedBerthType})`
                    : waitingInfo
                    ? `WL #${waitingInfo.queueNumber} (${waitingInfo.status})`
                    : p.allocationStatus}
                </span>
              </div>
            ))}
          </div>

          {booking.status === 'CONFIRMED' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-royal-50/70 border border-royal-200 p-4">
              <div className="flex items-center gap-2.5">
                <ArrowUpCircle className="h-5 w-5 text-royal-600" />
                <div>
                  <p className="text-xs font-bold text-navy-900">
                    Smart Upgrade Preference: {booking.upgradePreference?.status || 'NONE'}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {booking.upgradePreference?.optedIn
                      ? 'Monitoring higher classes across your exact journey segment'
                      : 'Opt in to receive automatic higher-class upgrade offers'}
                  </p>
                </div>
              </div>
              <button type="button" onClick={handleToggleUpgrade} className="btn-secondary text-xs py-1.5">
                {booking.upgradePreference?.optedIn ? 'Disable Monitoring' : 'Enable Upgrade Monitoring'}
              </button>
            </div>
          )}
        </div>

        <div className="md:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <QRCodeSVG
            value={JSON.stringify({
              pnr: booking.pnr,
              from: booking.fromStationCode,
              to: booking.toStationCode,
              date: booking.journeyDate,
              status: booking.status,
            })}
            size={150}
            bgColor="#f8fafc"
            fgColor="#0A192F"
          />
          <p className="mt-3 text-lg font-extrabold font-mono text-navy-900">₹{booking.totalFare}</p>
          <p className="text-xs text-slate-500">Total Fare Paid</p>
        </div>
      </div>

      {/* Seat Allocation Audit History */}
      <div className="card-surface p-6">
        <h2 className="text-base font-bold text-navy-900 mb-3 flex items-center gap-2">
          <History className="h-4 w-4 text-royal-600" />
          Seat Allocation History
        </h2>
        {allocations.length === 0 ? (
          <p className="text-xs text-slate-500">No physical seat allocations tied to this booking.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">Passenger</th>
                  <th className="py-2 pr-3">Seat</th>
                  <th className="py-2 pr-3">Segment</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allocations.map((a) => (
                  <tr key={a._id}>
                    <td className="py-2.5 pr-3 font-semibold">{a.passengerName}</td>
                    <td className="py-2.5 pr-3 font-mono font-bold text-navy-900">{a.seatLabel}</td>
                    <td className="py-2.5 pr-3">
                      {a.fromStationCode} → {a.toStationCode} [{a.fromIndex},{a.toIndex})
                    </td>
                    <td className="py-2.5 pr-3">{a.allocationSource}</td>
                    <td className="py-2.5">
                      <StatusBadge status={a.status === 'ACTIVE' ? 'CONFIRMED' : a.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Cancellation Box */}
      {canCancel && (
        <div className="card-surface p-6 border-rose-200 bg-rose-50/30 space-y-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-navy-900">Cancel Ticket &amp; Release Segments</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Cancelling releases your seat segments immediately and triggers intelligent waiting-list reallocation. Confirmed bookings receive a 90% refund; waitlisted bookings receive 100%.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Reason for cancellation"
              className="input-field flex-1"
            />
            <button
              type="button"
              disabled={cancelling}
              onClick={handleCancel}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" />
              {cancelling ? 'Cancelling...' : 'Cancel Booking'}
            </button>
          </div>
        </div>
      )}

      {/* Cancellation History */}
      {booking.cancellationHistory?.length > 0 && (
        <div className="card-surface p-6">
          <h2 className="text-base font-bold text-navy-900 mb-3">Cancellation History</h2>
          {booking.cancellationHistory.map((c, idx) => (
            <div key={idx} className="text-xs text-slate-600 flex flex-wrap gap-6">
              <span>Previous Status: <strong>{c.previousStatus}</strong></span>
              <span>Refund Amount: <strong className="font-mono text-emerald-700">₹{c.refundAmount}</strong></span>
              <span>Reason: {c.reason}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
