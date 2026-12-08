import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Plus, RefreshCw } from 'lucide-react';
import { journeyApi } from '../../api/endpoints';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function JourneyInterruptionsPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [interruptions, setInterruptions] = useState([]);
  const [trains, setTrains] = useState([]);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Staff/Admin trigger
  const [form, setForm] = useState({
    trainId: '',
    journeyDate: tomorrowDate(),
    interruptionType: 'TRAIN_DELAY',
    severity: 'HIGH',
    reason: 'Simulated signal failure requiring speed restriction',
    delayMinutes: 45,
  });

  const loadList = async () => {
    setLoading(true);
    setError('');
    try {
      const [list, tList] = await Promise.all([
        journeyApi.listInterruptions(),
        journeyApi.listTrains(),
      ]);
      setInterruptions(list);
      setTrains(tList);
      if (tList.length > 0 && !form.trainId) {
        setForm((prev) => ({ ...prev, trainId: tList[0]._id }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const onInt = () => loadList();
    socket.on('journeyInterruption', onInt);
    return () => socket.off('journeyInterruption', onInt);
  }, [socket]);

  const handleInspect = async (id) => {
    try {
      const det = await journeyApi.getInterruptionDetails(id);
      setSelectedDetail(det);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleReport = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await journeyApi.createInterruption({
        ...form,
        delayMinutes: Number(form.delayMinutes),
        affectedStationCodes: ['BPL', 'ET', 'NGP'],
      });
      await loadList();
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading journey interruption alerts..." />;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Journey Interruption Management</h1>
          <p className="text-sm text-slate-600 mt-1">
            Monitor route disruptions, affected journeys, and alternative options without automatically modifying bookings.
          </p>
        </div>
        <button type="button" onClick={loadList} className="btn-secondary self-start">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </button>
      </div>

      <ErrorBanner message={error} />

      {['STAFF', 'ADMIN'].includes(user?.role) && (
        <div className="card-surface p-6 border-royal-200 bg-royal-50/40 space-y-3">
          <h2 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
            <Plus className="h-4 w-4 text-royal-600" />
            Staff/Admin: Simulate Journey Interruption Event
          </h2>
          <form onSubmit={handleReport} className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <select
              value={form.trainId}
              onChange={(e) => setForm({ ...form, trainId: e.target.value })}
              className="input-field"
            >
              {trains.map((t) => (
                <option key={t._id} value={t._id}>{t.trainNumber} — {t.name}</option>
              ))}
            </select>
            <select
              value={form.interruptionType}
              onChange={(e) => setForm({ ...form, interruptionType: e.target.value })}
              className="input-field"
            >
              <option value="TRAIN_DELAY">Train Delay</option>
              <option value="TRAIN_CANCELLED">Train Cancelled</option>
              <option value="ROUTE_INTERRUPTION">Route Interruption</option>
              <option value="SCHEDULE_CHANGE">Schedule Change</option>
            </select>
            <input
              type="date"
              value={form.journeyDate}
              onChange={(e) => setForm({ ...form, journeyDate: e.target.value })}
              className="input-field"
            />
            <input
              type="text"
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Disruption reason"
              className="input-field"
            />
            <button type="submit" className="btn-primary py-2.5 text-xs">
              Broadcast Interruption
            </button>
          </form>
        </div>
      )}

      {interruptions.length === 0 ? (
        <div className="card-surface p-10 text-center text-sm text-slate-500">
          No active journey interruptions reported.
        </div>
      ) : (
        <div className="space-y-4">
          {interruptions.map((item) => (
            <div key={item._id} className="card-surface p-6 space-y-3 border-l-4 border-l-amber-500">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <AlertTriangle className="h-4 w-4 text-amber-600" />
                    <span className="font-bold text-base text-navy-900">
                      {item.trainNumber} • {item.trainName}
                    </span>
                    <StatusBadge status={item.severity === 'CRITICAL' ? 'CANCELLED' : 'WAITING'} />
                    <span className="text-xs font-mono bg-slate-100 px-2 py-0.5 rounded">
                      {item.interruptionType.replace(/_/g, ' ')}
                    </span>
                  </div>
                  <p className="text-sm text-slate-700 mt-1.5">{item.reason}</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Date: {item.journeyDate} • Affected Bookings: {item.affectedBookingsCount} •{' '}
                    Delay: +{item.delayMinutes}m
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleInspect(item._id)}
                    className="btn-secondary py-2 text-xs"
                  >
                    View Alternatives
                  </button>
                  <Link
                    to={`/journey/alternatives?from=${item.affectedStationCodes?.[0] || 'BPL'}&to=${item.affectedStationCodes?.[item.affectedStationCodes.length - 1] || 'NGP'}&date=${item.journeyDate}`}
                    className="btn-primary py-2 text-xs"
                  >
                    Explore Routes
                  </Link>
                </div>
              </div>

              {selectedDetail?.interruption?._id === item._id && (
                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <p className="text-xs font-bold uppercase text-slate-500">
                    Suggested Alternative Trains (Your original ticket remains untouched)
                  </p>
                  {selectedDetail.alternativeSuggestions?.length === 0 ? (
                    <p className="text-xs text-slate-500">No alternatives matched this exact segment.</p>
                  ) : (
                    <div className="grid sm:grid-cols-3 gap-2.5">
                      {selectedDetail.alternativeSuggestions.map((alt, i) => (
                        <div key={i} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
                          <p className="font-bold text-navy-900">{alt.trainNumber} {alt.trainName}</p>
                          <p className="text-slate-600 mt-0.5">
                            {alt.departureTime} → {alt.arrivalTime} • {alt.durationLabel} • ₹{alt.lowestFare}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
