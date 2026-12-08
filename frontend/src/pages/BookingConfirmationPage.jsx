import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { CheckCircle2, Clock, XCircle, Ticket, ArrowRight } from 'lucide-react';
import { bookingsApi, paymentsApi } from '../api/endpoints';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

export function BookingConfirmationPage() {
  const { bookingId } = useParams();
  const location = useLocation();
  const [details, setDetails] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [det, payList] = await Promise.all([
          bookingsApi.getBookingDetails(bookingId),
          paymentsApi.getBookingPayments(bookingId),
        ]);
        setDetails(det);
        setPayments(payList);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [bookingId]);

  if (loading) return <LoadingState message="Generating your booking confirmation..." />;
  if (error) return <div className="mx-auto max-w-4xl p-8"><ErrorBanner message={error} /></div>;
  if (!details) return null;

  const { booking, waitingInfo } = details;
  const latestPayment = location.state?.payment || payments[0];

  const isConfirmed = booking.status === 'CONFIRMED';
  const isWaiting = booking.status === 'WAITING';

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Status Banner */}
      <div
        className={`rounded-2xl p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
          isConfirmed
            ? 'bg-emerald-700'
            : isWaiting
            ? 'bg-amber-600'
            : 'bg-rose-700'
        }`}
      >
        <div className="flex items-center gap-3">
          {isConfirmed ? (
            <CheckCircle2 className="h-9 w-9 shrink-0" />
          ) : isWaiting ? (
            <Clock className="h-9 w-9 shrink-0" />
          ) : (
            <XCircle className="h-9 w-9 shrink-0" />
          )}
          <div>
            <h1 className="text-2xl font-extrabold">
              {isConfirmed
                ? 'Booking Confirmed!'
                : isWaiting
                ? `Added to Intelligent Waiting Queue (#${waitingInfo?.queueNumber || 1})`
                : 'Payment Failed — Booking Not Confirmed'}
            </h1>
            <p className="text-sm opacity-90 mt-0.5">
              PNR: <strong className="font-mono">{booking.pnr}</strong> • {booking.fromStationCode} → {booking.toStationCode} on {booking.journeyDate}
            </p>
          </div>
        </div>
        <StatusBadge status={booking.status} />
      </div>

      <div className="card-surface p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-8 space-y-4">
          <div>
            <p className="text-xs font-bold uppercase text-slate-500">Train &amp; Journey</p>
            <h2 className="text-xl font-extrabold text-navy-900">
              {booking.train?.trainNumber} — {booking.train?.name}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              {booking.fromStationName} ({booking.departureTime}) → {booking.toStationName} ({booking.arrivalTime}) • Class {booking.coachClass}
            </p>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="text-xs font-bold uppercase text-slate-500 mb-2">Passengers &amp; Allocated Berths</p>
            <div className="space-y-2">
              {booking.passengers.map((p) => (
                <div
                  key={p._id}
                  className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-sm"
                >
                  <div>
                    <span className="font-bold text-navy-900">{p.name}</span>
                    <span className="text-xs text-slate-500 ml-2">
                      ({p.age} yrs, {p.gender})
                    </span>
                  </div>
                  <span className="font-mono font-bold text-royal-700">
                    {p.assignedSeatLabel
                      ? `${p.assignedSeatLabel} (${p.assignedBerthType})`
                      : `WL #${waitingInfo?.queueNumber || '-'}`}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {latestPayment && (
            <div className="border-t border-slate-100 pt-4 flex flex-wrap gap-6 text-xs text-slate-600">
              <div>
                <span className="block font-bold text-slate-500">Transaction Ref</span>
                <span className="font-mono font-bold text-navy-900">{latestPayment.transactionRef}</span>
              </div>
              <div>
                <span className="block font-bold text-slate-500">Amount</span>
                <span className="font-mono font-bold text-navy-900">₹{latestPayment.amount}</span>
              </div>
              <div>
                <span className="block font-bold text-slate-500">Payment Status</span>
                <span className="font-bold text-navy-900">{latestPayment.status}</span>
              </div>
            </div>
          )}
        </div>

        {/* QR Code */}
        <div className="md:col-span-4 flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6">
          <QRCodeSVG
            value={JSON.stringify({
              pnr: booking.pnr,
              from: booking.fromStationCode,
              to: booking.toStationCode,
              date: booking.journeyDate,
              status: booking.status,
            })}
            size={156}
            bgColor="#f8fafc"
            fgColor="#0A192F"
          />
          <p className="mt-3 font-mono text-xs font-bold text-navy-900">{booking.pnr}</p>
          <p className="text-[11px] text-slate-500 text-center mt-0.5">
            Scan at coach gate for digital verification
          </p>
        </div>
      </div>

      <div className="flex flex-wrap justify-between gap-3">
        <Link to="/bookings" className="btn-secondary">
          <Ticket className="h-4 w-4" />
          Go to My Bookings
        </Link>
        <Link to={`/bookings/${booking._id}`} className="btn-primary">
          Manage Ticket &amp; Upgrades
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
