import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Clock, Info, Radio, RefreshCw } from 'lucide-react';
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

export function TrainLiveStatusPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [searchParams] = useSearchParams();

  const [trains, setTrains] = useState([]);
  const [trainId, setTrainId] = useState(searchParams.get('trainId') || '');
  const [date, setDate] = useState(searchParams.get('date') || tomorrowDate());
  const [statusData, setStatusData] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Staff/Admin simulation controls
  const [simDelay, setSimDelay] = useState(30);
  const [simReason, setSimReason] = useState('Simulated signal & track congestion');
  const [simulating, setSimulating] = useState(false);

  const loadStatus = async (tid, d) => {
    if (!tid) return;
    setLoading(true);
    setError('');
    try {
      const [st, hist] = await Promise.all([
        journeyApi.getTrainStatus(tid, d),
        journeyApi.getTrainStatusHistory(tid, d),
      ]);
      setStatusData(st);
      setHistory(hist.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    journeyApi
      .listTrains()
      .then((list) => {
        setTrains(list);
        const initialId = searchParams.get('trainId') || list[0]?._id || '';
        setTrainId(initialId);
        if (initialId) loadStatus(initialId, date);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!socket || !trainId) return undefined;
    socket.emit('join:train', { trainId, journeyDate: date });
    const onUpdate = (updated) => {
      if (String(updated.train) === String(trainId) && updated.journeyDate === date) {
        setStatusData(updated);
        setHistory(updated.statusHistory || []);
      }
    };
    socket.on('trainStatusUpdated', onUpdate);
    return () => {
      socket.emit('leave:train', { trainId, journeyDate: date });
      socket.off('trainStatusUpdated', onUpdate);
    };
  }, [socket, trainId, date]);

  const handleSimulateDelay = async (e) => {
    e.preventDefault();
    setSimulating(true);
    setError('');
    try {
      const updated = await journeyApi.simulateTrainStatus(trainId, {
        journeyDate: date,
        delayMinutes: Number(simDelay),
        runningState: Number(simDelay) > 0 ? 'DELAYED' : 'ON_TIME',
        delayReason: simReason,
      });
      setStatusData(updated);
      setHistory(updated.statusHistory || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Live Train Status &amp; Delay Alerts</h1>
          <p className="text-sm text-slate-600 mt-1">
            Real-time Socket.IO running status, scheduled vs estimated times, and delay logs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={trainId}
            onChange={(e) => {
              setTrainId(e.target.value);
              loadStatus(e.target.value, date);
            }}
            className="input-field w-auto text-xs"
          >
            {trains.map((t) => (
              <option key={t._id} value={t._id}>
                {t.trainNumber} — {t.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              loadStatus(trainId, e.target.value);
            }}
            className="input-field w-auto text-xs"
          />
          <button
            type="button"
            onClick={() => loadStatus(trainId, date)}
            className="btn-secondary py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState message="Fetching simulated live train telemetry..." />
      ) : statusData ? (
        <>
          {/* Delay Alert Banner */}
          {statusData.delayMinutes > 0 && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3 text-amber-950">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold">
                  Train {statusData.trainNumber} Delayed by {statusData.delayMinutes} Minutes
                </p>
                <p className="text-xs mt-0.5">
                  {statusData.delayReason} • Current location: {statusData.currentStationName} ({statusData.currentStationCode})
                </p>
              </div>
            </div>
          )}

          {/* Running Status Card */}
          <div className="rounded-2xl bg-navy-900 p-6 text-white space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold uppercase text-royal-300">
                  <Radio className="h-4 w-4 animate-pulse" />
                  Train {statusData.trainNumber} • {statusData.journeyDate}
                </div>
                <h2 className="text-2xl font-extrabold mt-1">
                  Current Station: {statusData.currentStationName} ({statusData.currentStationCode})
                </h2>
                <p className="text-xs text-slate-300 mt-1">
                  Next Stop: {statusData.nextStationCode || 'Final Destination'} • Last Updated:{' '}
                  {new Date(statusData.lastUpdatedAt).toLocaleString()}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="text-xs text-slate-400">Delay Duration</p>
                  <p className="text-2xl font-extrabold font-mono text-amber-400">
                    +{statusData.delayMinutes} min
                  </p>
                </div>
                <StatusBadge
                  status={statusData.runningState === 'ON_TIME' ? 'CONFIRMED' : 'WAITING'}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-navy-800/80 border border-navy-700 px-3.5 py-2 text-xs text-slate-300">
              <Info className="h-4 w-4 text-royal-300 shrink-0" />
              <span>{statusData.dataSourceLabel}</span>
            </div>
          </div>

          {/* Staff / Admin Delay Simulator */}
          {(user?.role === 'ADMIN' || user?.role === 'STAFF') && (
            <div className="card-surface p-5 border-royal-200 bg-royal-50/40">
              <h3 className="text-sm font-bold text-navy-900 mb-3">
                Staff/Admin Telemetry Simulator (Broadcasts Socket.IO Alerts)
              </h3>
              <form onSubmit={handleSimulateDelay} className="grid sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Delay (Minutes)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={600}
                    value={simDelay}
                    onChange={(e) => setSimDelay(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Delay Reason
                  </label>
                  <input
                    type="text"
                    value={simReason}
                    onChange={(e) => setSimReason(e.target.value)}
                    className="input-field"
                  />
                </div>
                <button type="submit" disabled={simulating} className="btn-primary py-2.5 text-xs">
                  {simulating ? 'Broadcasting...' : 'Simulate & Notify'}
                </button>
              </form>
            </div>
          )}

          {/* Stop-by-Stop Journey Timeline Table */}
          <div className="card-surface p-6">
            <h3 className="text-lg font-bold text-navy-900 mb-4 flex items-center gap-2">
              <Clock className="h-5 w-5 text-royal-600" />
              Scheduled vs Estimated Arrival &amp; Departure
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase">
                    <th className="py-2 pr-3">Station</th>
                    <th className="py-2 pr-3">Sch Arr / Est Arr</th>
                    <th className="py-2 pr-3">Sch Dep / Est Dep</th>
                    <th className="py-2 pr-3">Platform</th>
                    <th className="py-2 pr-3">Delay</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statusData.stopsStatus.map((s) => (
                    <tr key={s.stationCode}>
                      <td className="py-3 pr-3 font-bold text-navy-900">
                        {s.stationCode} — {s.stationName}
                      </td>
                      <td className="py-3 pr-3 font-mono">
                        {s.scheduledArrival || 'Origin'}{' '}
                        {s.estimatedArrival && s.estimatedArrival !== s.scheduledArrival && (
                          <span className="text-amber-700 font-bold">→ {s.estimatedArrival}</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 font-mono">
                        {s.scheduledDeparture || 'Dest'}{' '}
                        {s.estimatedDeparture && s.estimatedDeparture !== s.scheduledDeparture && (
                          <span className="text-amber-700 font-bold">→ {s.estimatedDeparture}</span>
                        )}
                      </td>
                      <td className="py-3 pr-3 font-semibold">PF {s.platform}</td>
                      <td className="py-3 pr-3 font-mono font-bold text-amber-700">
                        {s.delayMinutes > 0 ? `+${s.delayMinutes}m` : '0m'}
                      </td>
                      <td className="py-3">
                        <StatusBadge
                          status={s.status === 'DELAYED' ? 'WAITING' : s.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED'}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Update History */}
          <div className="card-surface p-6">
            <h3 className="text-base font-bold text-navy-900 mb-3">Status Update History</h3>
            <div className="space-y-2">
              {history.map((h, i) => (
                <div key={i} className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-2.5 text-xs flex flex-wrap justify-between gap-2">
                  <span className="font-semibold text-navy-900">{h.message}</span>
                  <span className="text-slate-500">{new Date(h.updatedAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
