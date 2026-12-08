import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, Filter, SlidersHorizontal, Sparkles, TrainFront, ArrowRight } from 'lucide-react';
import { trainsApi } from '../api/endpoints';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';
import { useBookingFlow } from '../context/BookingFlowContext';

export function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { updateFlow } = useBookingFlow();

  const from = searchParams.get('from') || 'BPL';
  const to = searchParams.get('to') || 'NGP';
  const date = searchParams.get('date') || new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [coachClass, setCoachClass] = useState(searchParams.get('coachClass') || '');
  const [trainType, setTrainType] = useState(searchParams.get('trainType') || '');
  const [onlyAvailable, setOnlyAvailable] = useState(searchParams.get('onlyAvailable') === 'true');
  const [sortBy, setSortBy] = useState(searchParams.get('sortBy') || 'departure');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchResults = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await trainsApi.searchTrains({
        from,
        to,
        date,
        ...(coachClass ? { coachClass } : {}),
        ...(trainType ? { trainType } : {}),
        ...(onlyAvailable ? { onlyAvailable: 'true' } : {}),
        sortBy,
      });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResults();
  }, [from, to, date, coachClass, trainType, onlyAvailable, sortBy]);

  const handleSelectClass = (train, clsItem) => {
    updateFlow({
      train: {
        _id: train.trainId,
        trainNumber: train.trainNumber,
        name: train.trainName,
        type: train.trainType,
      },
      journeyDate: date,
      fromCode: from,
      toCode: to,
      coachClass: clsItem.coachClass,
      selectedSeats: [],
      farePerPassenger: clsItem.fare,
      bookingType: train.isMidJourney ? 'MID_JOURNEY' : 'STANDARD',
      waitlistMode: clsItem.availableSeats === 0,
    });
    navigate(`/trains/${train.trainId}/seats?from=${from}&to=${to}&date=${date}&class=${clsItem.coachClass}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Search Header */}
      <div className="rounded-2xl bg-navy-900 p-6 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-royal-300">
            <TrainFront className="h-4 w-4" />
            Segment Search Results
          </div>
          <h1 className="text-2xl font-extrabold mt-1">
            {from} → {to} <span className="text-royal-300 font-semibold text-lg">on {date}</span>
          </h1>
          <p className="text-xs text-slate-300 mt-1">
            {data ? `${data.count} train(s) found matching your journey segment` : 'Searching...'}
          </p>
        </div>
        <Link to="/search" className="btn-secondary bg-navy-800 border-navy-700 text-white hover:bg-navy-700 self-start">
          Modify Search
        </Link>
      </div>

      {/* Filters & Sorting Bar */}
      <div className="card-surface p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-slate-500">
            <Filter className="h-4 w-4 text-royal-600" />
            Filters:
          </span>
          <select
            value={coachClass}
            onChange={(e) => setCoachClass(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="">All Classes</option>
            <option value="1A">1A</option>
            <option value="2A">2A</option>
            <option value="3A">3A</option>
            <option value="CC">CC</option>
            <option value="SL">SL</option>
          </select>

          <select
            value={trainType}
            onChange={(e) => setTrainType(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="">All Types</option>
            <option value="RAJDHANI">Rajdhani</option>
            <option value="SHATABDI">Shatabdi</option>
            <option value="SUPERFAST">Superfast</option>
            <option value="EXPRESS">Express</option>
          </select>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
              className="rounded border-slate-300 text-royal-600 focus:ring-royal-500"
            />
            Confirmed Seats Only
          </label>
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-slate-500" />
          <span className="text-xs font-bold text-slate-500">Sort:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="input-field w-auto py-1.5 text-xs"
          >
            <option value="departure">Earliest Departure</option>
            <option value="duration">Fastest Duration</option>
            <option value="fare">Lowest Fare</option>
            <option value="availability">Most Available Seats</option>
          </select>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={fetchResults} />

      {loading ? (
        <LoadingState message="Scanning train routes and real-time seat segments..." />
      ) : data?.trains?.length === 0 ? (
        <div className="card-surface p-12 text-center">
          <p className="text-base font-bold text-navy-900">No trains found for {from} → {to}</p>
          <p className="text-xs text-slate-500 mt-1">
            Try clearing filters or choosing another corridor on the Search page.
          </p>
          <Link to="/search" className="btn-primary mt-4 inline-flex">
            Back to Search
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data.trains.map((t) => (
            <div key={t.trainId} className="card-surface p-6 space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="rounded-lg bg-navy-900 px-2.5 py-1 font-mono text-xs font-bold text-white">
                      {t.trainNumber}
                    </span>
                    <h2 className="text-lg font-extrabold text-navy-900">{t.trainName}</h2>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                      {t.trainType}
                    </span>
                    {t.isMidJourney && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-royal-50 border border-royal-200 px-2.5 py-0.5 text-[11px] font-bold text-royal-700">
                        <Sparkles className="h-3 w-3" />
                        Mid-Journey Segment
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Segment Index [{t.fromIndex} → {t.toIndex}] of {t.totalStopsInRoute} stops • {t.distanceKm} km
                  </p>
                </div>

                {/* Timings */}
                <div className="flex items-center gap-5 bg-slate-50 rounded-xl px-4 py-2.5 border border-slate-200">
                  <div>
                    <p className="text-lg font-extrabold font-mono text-navy-900">{t.departureTime}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{t.fromStop.stationCode}</p>
                  </div>
                  <div className="text-center px-2">
                    <p className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500">
                      <Clock className="h-3 w-3" />
                      {t.durationLabel}
                    </p>
                    <div className="h-0.5 w-16 bg-royal-300 mt-1 rounded-full" />
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-extrabold font-mono text-navy-900">{t.arrivalTime}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{t.toStop.stationCode}</p>
                  </div>
                </div>
              </div>

              {/* Coach Class Availability Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {t.classAvailability.map((cls) => {
                  const avail = cls.availableSeats > 0;
                  return (
                    <button
                      key={cls.coachClass}
                      type="button"
                      onClick={() => handleSelectClass(t, cls)}
                      className={`text-left rounded-xl border p-3.5 transition-all hover:shadow-md ${
                        avail
                          ? 'border-emerald-200 bg-emerald-50/40 hover:border-emerald-400'
                          : 'border-amber-200 bg-amber-50/40 hover:border-amber-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-sm text-navy-900">{cls.coachClass}</span>
                        <span className="font-mono text-xs font-bold text-navy-900">₹{cls.fare}</span>
                      </div>
                      <p
                        className={`text-xs font-bold mt-1.5 ${
                          avail ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {avail
                          ? `AVL ${cls.availableSeats}`
                          : `WL ${cls.waitingListCount + 1}`}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {avail ? 'Dynamic seats ready' : 'Join smart waitlist'}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex flex-wrap gap-2">
                  {(t.amenities || []).map((a) => (
                    <span key={a} className="text-[11px] text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-md">
                      {a}
                    </span>
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to={`/trains/${t.trainId}?from=${from}&to=${to}&date=${date}`}
                    className="btn-secondary py-2 text-xs"
                  >
                    Route &amp; Details
                  </Link>
                  <Link
                    to={`/trains/${t.trainId}/seats?from=${from}&to=${to}&date=${date}&class=${t.classAvailability[0]?.coachClass || '3A'}`}
                    className="btn-primary py-2 text-xs"
                  >
                    Select Seats
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
