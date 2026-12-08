import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, Info, Search } from 'lucide-react';
import { journeyApi, trainsApi } from '../../api/endpoints';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function AlternativeTrainsPage() {
  const [searchParams] = useSearchParams();
  const [stations, setStations] = useState([]);
  const [from, setFrom] = useState(searchParams.get('from') || 'NDLS');
  const [to, setTo] = useState(searchParams.get('to') || 'R');
  const [date, setDate] = useState(searchParams.get('date') || tomorrowDate());
  const [sortBy, setSortBy] = useState('earliest_departure');

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchAlts = async (f = from, t = to, d = date, s = sortBy) => {
    setLoading(true);
    setError('');
    try {
      const res = await journeyApi.findAlternatives({
        from: f,
        to: t,
        date: d,
        sortBy: s,
      });
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    trainsApi.listStations().then(setStations).catch(() => {});
    fetchAlts(from, to, date, sortBy);
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold text-navy-900">Alternative Train Suggestions</h1>
        <p className="text-sm text-slate-600 mt-1">
          Compare direct and connecting recovery trains when your primary service faces delays or interruptions.
        </p>
      </div>

      <div className="card-surface p-6">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchAlts(from, to, date, sortBy);
          }}
          className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">From</label>
            <select value={from} onChange={(e) => setFrom(e.target.value)} className="input-field">
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">To</label>
            <select value={to} onChange={(e) => setTo(e.target.value)} className="input-field">
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Journey Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-field" required />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Filter / Sort</label>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                fetchAlts(from, to, date, e.target.value);
              }}
              className="input-field"
            >
              <option value="earliest_departure">Earliest Departure</option>
              <option value="earliest_arrival">Earliest Arrival</option>
              <option value="shortest">Shortest Journey</option>
              <option value="fewest_connections">Fewest Connections</option>
              <option value="lowest_fare">Lowest Estimated Fare</option>
            </select>
          </div>
          <button type="submit" className="btn-primary py-2.5">
            <Search className="h-4 w-4" />
            Find Alternatives
          </button>
        </form>
      </div>

      <ErrorBanner message={error} />

      {data?.disclaimer && (
        <div className="rounded-xl border border-royal-200 bg-royal-50/70 px-4 py-3 text-xs text-navy-900 flex items-center gap-2">
          <Info className="h-4 w-4 text-royal-600 shrink-0" />
          <span>{data.disclaimer}</span>
        </div>
      )}

      {loading ? (
        <LoadingState message="Scanning direct & connecting alternative routes..." />
      ) : !data?.alternatives?.length ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          <Compass className="h-9 w-9 text-slate-400 mx-auto mb-2" />
          No alternative routes found for {from} → {to}.
        </div>
      ) : (
        <div className="space-y-3">
          {data.alternatives.map((alt, idx) => (
            <div key={idx} className="card-surface p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="rounded bg-navy-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                    {alt.trainNumber}
                  </span>
                  <span className="font-bold text-base text-navy-900">{alt.trainName}</span>
                  <span className="rounded-full bg-royal-50 border border-royal-200 px-2.5 py-0.5 text-[11px] font-bold text-royal-700">
                    {alt.connectionCount === 0 ? 'Direct' : `${alt.connectionCount} Connection`}
                  </span>
                  {alt.liveStatus?.delayMinutes > 0 && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      +{alt.liveStatus.delayMinutes}m Delay
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-600">
                  Dep <strong>{alt.departureTime}</strong> ({alt.fromCode}) → Arr{' '}
                  <strong>{alt.arrivalTime}</strong> ({alt.toCode}) • Duration: {alt.durationLabel}
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="text-xs text-slate-500">Est. Lowest Fare</p>
                  <p className="text-lg font-extrabold font-mono text-navy-900">₹{alt.lowestFare}</p>
                </div>
                {alt.connectionCount === 0 && (
                  <Link
                    to={`/trains/${alt.trainId}/seats?from=${from}&to=${to}&date=${date}`}
                    className="btn-primary py-2 text-xs"
                  >
                    Check Seats
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
