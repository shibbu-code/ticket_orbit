
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Info, MapPin, TrainFront } from 'lucide-react';
import { bookingsApi, journeyApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

export function PlatformCoachFinderPage() {
  const [searchParams] = useSearchParams();
  const [trains, setTrains] = useState([]);
  const [bookings, setBookings] = useState([]);

  const [trainId, setTrainId] = useState(searchParams.get('trainId') || '');
  const [stationCode, setStationCode] = useState(searchParams.get('stationCode') || '');
  const [bookingId, setBookingId] = useState(searchParams.get('bookingId') || '');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFinder = async (tid, stCode, bId) => {
    if (!tid) return;
    setLoading(true);
    setError('');
    try {
      const res = await journeyApi.getCoachFinder(tid, {
        ...(stCode ? { stationCode: stCode } : {}),
        ...(bId ? { bookingId: bId } : {}),
      });
      setData(res);
      if (!stCode && res.platformInfo?.stationCode) {
        setStationCode(res.platformInfo.stationCode);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([journeyApi.listTrains(), bookingsApi.listMyBookings('CONFIRMED')])
      .then(([tList, bList]) => {
        setTrains(tList);
        setBookings(bList);
        const initTrain = searchParams.get('trainId') || bList[0]?.train?._id || tList[0]?._id || '';
        const initStation = searchParams.get('stationCode') || bList[0]?.fromStationCode || '';
        const initBooking = searchParams.get('bookingId') || bList[0]?._id || '';
        setTrainId(initTrain);
        setStationCode(initStation);
        setBookingId(initBooking);
        if (initTrain) loadFinder(initTrain, initStation, initBooking);
        else setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Smart Platform &amp; Coach Finder</h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect assigned platforms, full train rake sequence, and your highlighted coach &amp; berth.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={trainId}
            onChange={(e) => {
              setTrainId(e.target.value);
              setStationCode('');
              loadFinder(e.target.value, '', bookingId);
            }}
            className="input-field w-auto text-xs"
          >
            {trains.map((t) => (
              <option key={t._id} value={t._id}>{t.trainNumber} — {t.name}</option>
            ))}
          </select>

          {data?.stops && (
            <select
              value={stationCode}
              onChange={(e) => {
                setStationCode(e.target.value);
                loadFinder(trainId, e.target.value, bookingId);
              }}
              className="input-field w-auto text-xs"
            >
              {data.stops.map((s) => (
                <option key={s.stationCode} value={s.stationCode}>
                  {s.stationCode} — {s.stationName}
                </option>
              ))}
            </select>
          )}

          {bookings.length > 0 && (
            <select
              value={bookingId}
              onChange={(e) => {
                setBookingId(e.target.value);
                loadFinder(trainId, stationCode, e.target.value);
              }}
              className="input-field w-auto text-xs"
            >
              <option value="">No Booking Highlight</option>
              {bookings.map((b) => (
                <option key={b._id} value={b._id}>
                  Highlight PNR {b.pnr}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState message="Loading platform & coach layout..." />
      ) : data ? (
        <>
          <div className="rounded-2xl bg-navy-900 p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase text-royal-300">
                {data.train.trainNumber} • {data.train.name}
              </p>
              <h2 className="text-2xl font-extrabold mt-1 flex items-center gap-2">
                <MapPin className="h-6 w-6 text-royal-400" />
                {data.platformInfo.stationName} ({data.platformInfo.stationCode})
              </h2>
              <p className="text-xs text-slate-300 mt-1">
                {data.platformInfo.boardingNotes} • Updated:{' '}
                {new Date(data.platformInfo.lastUpdatedAt).toLocaleString()}
              </p>
            </div>

            <div className="rounded-2xl bg-royal-600 px-6 py-4 text-center shrink-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-royal-100">
                Assigned Platform
              </p>
              <p className="text-3xl font-extrabold font-mono">
                PF {data.platformInfo.platformNumber}
              </p>
            </div>
          </div>

          {/* Visual Train Coach Sequence */}
          <div className="card-surface p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-bold text-navy-900 flex items-center gap-2">
                <TrainFront className="h-5 w-5 text-royal-600" />
                Visual Train Coach Sequence
              </h3>
              <span className="text-xs text-slate-500">
                Front of Platform → Engine first
              </span>
            </div>

            <div className="overflow-x-auto pb-2">
              <div className="flex items-center gap-2 min-w-max">
                {data.platformInfo.coachSequence.map((code, idx) => {
                  const isEngine = code === 'ENG';
                  const isHighlighted =
                    data.passengerHighlight?.assignedCoaches?.includes(code);
                  const posMeta = data.platformInfo.coachPositions?.find(
                    (cp) => cp.coachCode === code
                  );

                  return (
                    <div key={code} className="flex items-center gap-2">
                      <div
                        className={`min-w-[84px] rounded-2xl border-2 px-3.5 py-3 text-center transition-all ${
                          isEngine
                            ? 'border-navy-900 bg-navy-900 text-white'
                            : isHighlighted
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-950 ring-2 ring-emerald-400'
                            : 'border-slate-200 bg-slate-50 text-navy-900'
                        }`}
                      >
                        <p className="text-sm font-extrabold font-mono">{code}</p>
                        <p className="text-[10px] font-semibold opacity-80 mt-0.5">
                          {isEngine ? 'LOCOMOTIVE' : posMeta?.coachClass || 'COACH'}
                        </p>
                        {isHighlighted && (
                          <span className="mt-1 inline-block rounded bg-emerald-600 px-1.5 py-0.5 text-[9px] font-bold text-white">
                            YOUR COACH
                          </span>
                        )}
                      </div>
                      {idx < data.platformInfo.coachSequence.length - 1 && (
                        <span className="text-slate-400 font-bold">→</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {data.passengerHighlight && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                <p className="text-xs font-bold uppercase text-emerald-800">
                  Allocated Seats for PNR {data.passengerHighlight.pnr} (Class {data.passengerHighlight.coachClass})
                </p>
                <div className="flex flex-wrap gap-2">
                  {data.passengerHighlight.seats.map((s, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-white border border-emerald-200 px-3 py-1 text-xs font-bold text-navy-900"
                    >
                      {s.name}: Coach {s.coachCode} • {s.seatLabel} ({s.berthType})
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Info className="h-4 w-4 text-royal-600 shrink-0" />
              <span>{data.platformInfo.dataSourceLabel}</span>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
