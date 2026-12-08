import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  BrainCircuit,
  AlertTriangle,
  TrendingUp,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';
import { aiApi, waitingApi } from '../api/endpoints';
import { useSocket } from '../context/SocketContext';
import { StatusBadge } from '../components/StatusBadge';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

export function WaitingListDashboardPage() {
  const { socket } = useSocket();
  const [entries, setEntries] = useState([]);
  const [predictions, setPredictions] = useState({});
  const [predLoadingId, setPredLoadingId] = useState('');
  const [predError, setPredError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchPredictionForEntry = async (entry) => {
    if (!entry?.booking?._id) return;
    setPredLoadingId(entry._id);
    setPredError('');
    try {
      const data = await aiApi.predictWaitlistTrend({
        bookingId: entry.booking._id,
      });
      setPredictions((prev) => ({ ...prev, [entry._id]: data }));
    } catch (err) {
      setPredError(err.message);
    } finally {
      setPredLoadingId('');
    }
  };

  const loadQueue = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await waitingApi.getMyWaitingList();
      setEntries(data);
      const firstWaiting = data.find((e) => e.status === 'WAITING');
      if (firstWaiting) {
        fetchPredictionForEntry(firstWaiting);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadQueue();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onPromoted = () => loadQueue();
    socket.on('waitlist:promoted', onPromoted);
    return () => socket.off('waitlist:promoted', onPromoted);
  }, [socket]);

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Intelligent Waiting Queue</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time queue position tracking, AI confirmation probability, and automatic promotion upon cancellations.
          </p>
        </div>
        <div className="flex items-center gap-2.5 self-start">
          <Link to="/ai-insights" className="btn-secondary text-xs">
            <BrainCircuit className="h-4 w-4 text-royal-600" />
            Full AI Prediction Hub
          </Link>
          <button type="button" onClick={loadQueue} className="btn-secondary text-xs">
            <RefreshCw className="h-4 w-4" />
            Refresh Queue
          </button>
        </div>
      </div>

      <ErrorBanner message={error || predError} onRetry={loadQueue} />

      {loading ? (
        <LoadingState message="Checking live waiting queue positions..." />
      ) : entries.length === 0 ? (
        <div className="card-surface p-12 text-center space-y-3">
          <Clock className="h-10 w-10 text-amber-500 mx-auto" />
          <p className="text-base font-bold text-navy-900">No waiting-list entries found</p>
          <p className="text-xs text-slate-500">
            When a train class is fully booked for your segment, you can join the smart queue and get auto-promoted when seats free up.
          </p>
          <Link to="/search" className="btn-primary inline-flex">
            Search Trains
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {entries.map((entry) => {
            const pred = predictions[entry._id];
            const isLoadingPred = predLoadingId === entry._id;

            return (
              <div key={entry._id} className="card-surface p-6 space-y-5">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="font-mono text-xs font-bold bg-navy-900 text-white px-2.5 py-0.5 rounded">
                        {entry.booking?.pnr}
                      </span>
                      <span className="text-base font-bold text-navy-900">
                        {entry.train?.trainNumber} • {entry.train?.name}
                      </span>
                      <StatusBadge status={entry.status} />
                    </div>

                    <p className="text-sm text-slate-600">
                      Segment: <strong>{entry.fromStationCode} → {entry.toStationCode}</strong> •{' '}
                      {entry.journeyDate} • Class {entry.coachClass} • {entry.passengersCount} passenger(s)
                    </p>

                    {entry.status === 'WAITING' ? (
                      <div className="flex flex-wrap gap-3 text-xs">
                        <span className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1 font-bold text-amber-800">
                          Queue Position: WL #{entry.queueNumber} ({entry.aheadCount} ahead)
                        </span>
                        <span className="rounded-lg bg-slate-100 px-3 py-1 font-semibold text-slate-700">
                          Vacant seats currently on segment: {entry.liveAvailableSeatsForSegment}
                        </span>
                      </div>
                    ) : entry.status === 'PROMOTED' ? (
                      <div className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        Auto-Promoted! Seats Assigned: {entry.promotedSeats.join(', ')}
                      </div>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 self-start md:self-center">
                    {entry.status === 'WAITING' && (
                      <button
                        type="button"
                        disabled={isLoadingPred}
                        onClick={() => fetchPredictionForEntry(entry)}
                        className="btn-secondary py-2 text-xs"
                      >
                        <BrainCircuit className="h-3.5 w-3.5 text-royal-600" />
                        {isLoadingPred ? 'Predicting...' : pred ? 'Refresh AI Prediction' : 'Run AI Prediction'}
                      </button>
                    )}
                    <Link to={`/bookings/${entry.booking?._id}`} className="btn-primary py-2 text-xs">
                      View Booking
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Integrated Part 2 AI Confirmation Prediction Panel */}
                {entry.status === 'WAITING' && pred && (
                  <div className="rounded-2xl border border-royal-200 bg-royal-50/50 p-5 space-y-4">
                    <div className="grid md:grid-cols-12 gap-5 items-center">
                      <div className="md:col-span-7 space-y-3">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-royal-700">
                            <BrainCircuit className="h-4 w-4" />
                            AI Confirmation Forecast
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              pred.category === 'High'
                                ? 'bg-emerald-100 text-emerald-800'
                                : pred.category === 'Medium'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {pred.category} Probability
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            Model: {pred.model_used} v{pred.model_version}
                          </span>
                        </div>

                        <div className="flex items-baseline gap-4">
                          <span className="text-4xl font-extrabold font-mono text-navy-900">
                            {pred.confirmation_probability}%
                          </span>
                          <div className="text-xs text-slate-600">
                            <p className="font-bold text-navy-900 flex items-center gap-1">
                              <TrendingUp className="h-3.5 w-3.5 text-royal-600" />
                              Trend: {pred.estimated_trend}
                            </p>
                            <p>
                              Projected clearance: ~{pred.expected_daily_clearance_rate} seats/day • Timestamp:{' '}
                              {new Date(pred.predicted_at).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        <ul className="space-y-1 text-xs text-slate-700">
                          {(pred.influencing_factors || []).map((f, idx) => (
                            <li key={idx} className="flex items-start gap-1.5">
                              <span className="text-royal-600 font-bold">•</span>
                              <span>{f}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* WL Trajectory Mini Chart */}
                      <div className="md:col-span-5 bg-white rounded-xl border border-slate-200 p-3">
                        <p className="text-[11px] font-bold uppercase text-slate-500 mb-2">
                          Estimated WL Position Movement
                        </p>
                        <div className="h-36 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={pred.trajectory || []}>
                              <XAxis dataKey="day_step" tick={{ fontSize: 10 }} />
                              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
                              <Tooltip />
                              <Area
                                type="monotone"
                                dataKey="projected_wl_position"
                                name="WL Position"
                                stroke="#1D4ED8"
                                fill="#DBEAFE"
                                strokeWidth={2}
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900">
                      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{pred.disclaimer}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
