import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Activity, CheckCircle2, Clock, MapPin } from 'lucide-react';
import { bookingsApi, journeyApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function JourneyTimelinePage() {
  const { bookingId } = useParams();
  const [bookings, setBookings] = useState([]);
  const [selectedId, setSelectedId] = useState(bookingId || '');
  const [booking, setBooking] = useState(null);
  const [trainStatus, setTrainStatus] = useState(null);
  const [coachFinder, setCoachFinder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadForBooking = async (bId) => {
    if (!bId) return;
    setLoading(true);
    setError('');
    try {
      const det = await bookingsApi.getBookingDetails(bId);
      const b = det.booking;
      setBooking(b);
      const [st, cf] = await Promise.all([
        journeyApi.getTrainStatus(b.train._id, b.journeyDate),
        journeyApi.getCoachFinder(b.train._id, {
          stationCode: b.fromStationCode,
          bookingId: b._id,
        }),
      ]);
      setTrainStatus(st);
      setCoachFinder(cf);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    bookingsApi
      .listMyBookings()
      .then((list) => {
        const active = list.filter((b) => ['CONFIRMED', 'WAITING'].includes(b.status));
        setBookings(active);
        const target = bookingId || active[0]?._id || '';
        setSelectedId(target);
        if (target) loadForBooking(target);
        else setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, [bookingId]);

  if (loading) return <LoadingState message="Building your live journey timeline..." />;

  const stopsInJourney = (trainStatus?.stopsStatus || []).filter(
    (s) => booking && s.stopOrder >= booking.fromIndex && s.stopOrder <= booking.toIndex
  );

  return (
    <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">My Journey Timeline</h1>
          <p className="text-sm text-slate-600 mt-1">
            Live progression across your boarding, intermediate, and destination stops.
          </p>
        </div>
        {bookings.length > 0 && (
          <select
            value={selectedId}
            onChange={(e) => {
              setSelectedId(e.target.value);
              loadForBooking(e.target.value);
            }}
            className="input-field w-auto text-xs"
          >
            {bookings.map((b) => (
              <option key={b._id} value={b._id}>
                PNR {b.pnr} • {b.fromStationCode} → {b.toStationCode} ({b.journeyDate})
              </option>
            ))}
          </select>
        )}
      </div>

      <ErrorBanner message={error} />

      {!booking ? (
        <div className="card-surface p-10 text-center space-y-3">
          <Activity className="h-10 w-10 text-royal-600 mx-auto" />
          <p className="text-base font-bold text-navy-900">No active journey selected</p>
          <Link to="/search" className="btn-primary inline-flex">Book a Journey</Link>
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-navy-900 p-6 text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-bold bg-royal-600 px-2.5 py-0.5 rounded">
                  {booking.pnr}
                </span>
                <StatusBadge status={booking.status} />
              </div>
              <h2 className="text-xl font-extrabold mt-2">
                {booking.train?.trainNumber} • {booking.train?.name}
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                {booking.fromStationCode} → {booking.toStationCode} on {booking.journeyDate} • Platform{' '}
                <strong>PF {coachFinder?.platformInfo?.platformNumber}</strong>
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Live Train State</p>
              <p className="text-lg font-extrabold text-amber-400">
                {trainStatus?.runningState?.replace(/_/g, ' ')} (+{trainStatus?.delayMinutes || 0}m)
              </p>
            </div>
          </div>

          <div className="card-surface p-6">
            <div className="relative pl-6 border-l-2 border-royal-200 space-y-6">
              {stopsInJourney.map((s, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === stopsInJourney.length - 1;
                return (
                  <div key={s.stationCode} className="relative">
                    <span
                      className={`absolute -left-[33px] top-1 flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        isFirst || isLast
                          ? 'border-royal-600 bg-royal-600 text-white'
                          : 'border-royal-400 bg-white text-royal-600'
                      }`}
                    >
                      {isFirst || isLast ? <CheckCircle2 className="h-3 w-3" /> : <MapPin className="h-3 w-3" />}
                    </span>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-navy-900">
                          {s.stationCode} — {s.stationName}
                          {isFirst && (
                            <span className="ml-2 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                              BOARDING
                            </span>
                          )}
                          {isLast && (
                            <span className="ml-2 text-[11px] font-bold text-royal-700 bg-royal-100 px-2 py-0.5 rounded">
                              DESTINATION
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-slate-600 mt-1">
                          Platform {s.platform} •{' '}
                          {s.scheduledArrival ? `Arr ${s.estimatedArrival || s.scheduledArrival}` : 'Origin'}{' '}
                          {s.scheduledDeparture ? `• Dep ${s.estimatedDeparture || s.scheduledDeparture}` : ''}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-mono font-bold text-amber-700">
                        <Clock className="h-3.5 w-3.5" />
                        {s.delayMinutes > 0 ? `+${s.delayMinutes}m delay` : 'On Schedule'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
