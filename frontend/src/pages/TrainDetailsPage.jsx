import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, History, MapPin, TrainFront } from 'lucide-react';
import { trainsApi } from '../api/endpoints';
import { SegmentTimeline } from '../components/SegmentTimeline';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';
import { StatusBadge } from '../components/StatusBadge';

export function TrainDetailsPage() {
  const { trainId } = useParams();
  const [searchParams] = useSearchParams();
  const from = searchParams.get('from') || '';
  const to = searchParams.get('to') || '';
  const date = searchParams.get('date') || new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const [details, setDetails] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [det, hist] = await Promise.all([
          trainsApi.getTrainDetails(trainId, { from, to, date }),
          trainsApi.getAllocationHistory(trainId, { date }),
        ]);
        setDetails(det);
        setHistory(hist);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [trainId, from, to, date]);

  if (loading) return <LoadingState message="Loading train schedule and allocation logs..." />;
  if (error) return <div className="mx-auto max-w-5xl p-8"><ErrorBanner message={error} /></div>;
  if (!details) return null;

  const { train, stops, coaches, segmentSummary } = details;
  const effFrom = from || stops[0]?.stationCode;
  const effTo = to || stops[stops.length - 1]?.stationCode;
  const fromIdx = stops.find((s) => s.stationCode === effFrom)?.stopOrder ?? 0;
  const toIdx = stops.find((s) => s.stationCode === effTo)?.stopOrder ?? stops.length - 1;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Train Header */}
      <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg bg-royal-600 px-3 py-1 font-mono text-xs font-bold">
              {train.trainNumber}
            </span>
            <span className="text-xs font-semibold uppercase tracking-wider text-royal-300">
              {train.type}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-2">{train.name}</h1>
          <p className="text-xs text-slate-300 mt-1">
            Running Days: {train.runningDays.join(', ')} • Classes: {train.classes.join(', ')}
          </p>
        </div>

        <Link
          to={`/trains/${trainId}/seats?from=${effFrom}&to=${effTo}&date=${date}&class=${train.classes[0]}`}
          className="btn-primary self-start"
        >
          Open Interactive Seat Map
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* Segment Timeline */}
      <div className="card-surface p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-2">
          <TrainFront className="h-4 w-4 text-royal-600" />
          Route Segment Visualization ({effFrom} → {effTo})
        </h2>
        <SegmentTimeline stops={stops} fromIndex={fromIdx} toIndex={toIdx} />
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Route Stops Table */}
        <div className="lg:col-span-7 card-surface p-6">
          <h2 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
            <MapPin className="h-5 w-5 text-royal-600" />
            Complete Station Schedule
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Station</th>
                  <th className="py-2 pr-3">Arr</th>
                  <th className="py-2 pr-3">Dep</th>
                  <th className="py-2 pr-3">Dist</th>
                  <th className="py-2">PF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stops.map((s) => (
                  <tr
                    key={s.stationCode}
                    className={
                      s.stopOrder >= fromIdx && s.stopOrder <= toIdx ? 'bg-royal-50/40' : ''
                    }
                  >
                    <td className="py-2.5 pr-3 font-mono text-slate-500">{s.stopOrder}</td>
                    <td className="py-2.5 pr-3 font-bold text-navy-900">
                      {s.stationCode} — {s.stationName}
                    </td>
                    <td className="py-2.5 pr-3 font-mono">{s.arrivalTime || 'Origin'}</td>
                    <td className="py-2.5 pr-3 font-mono">{s.departureTime || 'Dest'}</td>
                    <td className="py-2.5 pr-3">{s.distanceKm} km</td>
                    <td className="py-2.5">PF {s.platform}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Coaches & Segment Fares */}
        <div className="lg:col-span-5 card-surface p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy-900">Coaches &amp; Classes</h2>
          <div className="space-y-2.5">
            {coaches.map((c) => {
              const segCls = segmentSummary?.classAvailability?.find(
                (ca) => ca.coachClass === c.coachClass
              );
              return (
                <div
                  key={c._id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-bold text-navy-900">
                      Coach {c.coachCode} ({c.coachClass})
                    </p>
                    <p className="text-xs text-slate-500">{c.totalSeats} total berths</p>
                  </div>
                  <div className="text-right">
                    {segCls ? (
                      <>
                        <p className="text-sm font-bold font-mono text-navy-900">₹{segCls.fare}</p>
                        <p className="text-[11px] font-semibold text-emerald-700">
                          {segCls.availableSeats} avl
                        </p>
                      </>
                    ) : (
                      <span className="text-xs text-slate-500">{c.fareMultiplier}x base</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Dynamic Seat Allocation History */}
      <div className="card-surface p-6">
        <h2 className="text-lg font-bold text-navy-900 mb-3 flex items-center gap-2">
          <History className="h-5 w-5 text-royal-600" />
          Dynamic Seat Allocation Audit Log ({date})
        </h2>
        {history.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No allocations recorded for {date} yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">Seat</th>
                  <th className="py-2 pr-3">Segment</th>
                  <th className="py-2 pr-3">Indices</th>
                  <th className="py-2 pr-3">Source</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h._id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-navy-900">{h.seatLabel}</td>
                    <td className="py-2.5 pr-3 font-semibold">
                      {h.fromStationCode} → {h.toStationCode}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-slate-500">
                      [{h.fromIndex}, {h.toIndex})
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{h.allocationSource}</td>
                    <td className="py-2.5">
                      <StatusBadge status={h.status === 'ACTIVE' ? 'CONFIRMED' : h.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
