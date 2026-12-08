import { useEffect, useState } from 'react';
import { Info, Radio, RefreshCw } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { useSocket } from '../../context/SocketContext';
import { AdminLayout } from '../../components/AdminLayout';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminOperationsPage() {
  const { socket } = useSocket();
  const [ops, setOps] = useState(null);
  const [occ, setOcc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [oData, occData] = await Promise.all([
        adminApi.getOperations(),
        adminApi.getOperationsOccupancy(),
      ]);
      setOps(oData);
      setOcc(occData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => load();
    socket.on('trainStatusUpdated', refresh);
    socket.on('occupancyUpdated', refresh);
    return () => {
      socket.off('trainStatusUpdated', refresh);
      socket.off('occupancyUpdated', refresh);
    };
  }, [socket]);

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
            <Radio className="h-6 w-6 text-royal-600" />
            Real-Time Operations Monitoring
          </h1>
          <p className="text-xs text-slate-600">
            Socket.IO live status across Part 3 train delays, platforms, occupancy, interruptions, connections, and QR boardings.
          </p>
        </div>
        <button type="button" onClick={load} className="btn-secondary py-2 text-xs">
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState message="Loading real-time operational telemetry..." />
      ) : ops ? (
        <>
          <div className="rounded-xl border border-royal-200 bg-royal-50/70 px-4 py-2.5 text-xs text-navy-900 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <Info className="h-4 w-4 text-royal-600" />
              {ops.disclaimer}
            </span>
            <span className="font-mono text-slate-500">
              Socket: {socket?.connected ? 'CONNECTED' : 'STANDBY'}
            </span>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500 font-semibold">QR Boarding Passes Issued</p>
              <p className="text-2xl font-extrabold font-mono text-navy-900 mt-1">
                {ops.boardingStats?.totalIssuedPasses ?? 0}
              </p>
            </div>
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500 font-semibold">Verified Boardings</p>
              <p className="text-2xl font-extrabold font-mono text-emerald-700 mt-1">
                {ops.boardingStats?.verifiedCount ?? 0}
              </p>
            </div>
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500 font-semibold">Connection Risks (Med/High)</p>
              <p className="text-2xl font-extrabold font-mono text-amber-700 mt-1">
                {ops.connectionRisks?.length ?? 0}
              </p>
            </div>
            <div className="card-surface p-4 text-xs">
              <p className="text-slate-500 font-semibold">Active Interruptions</p>
              <p className="text-2xl font-extrabold font-mono text-rose-700 mt-1">
                {ops.interruptions?.length ?? 0}
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Simulated Train Running Status ({ops.journeyDate})</h2>
              {ops.trainStatuses.map((s) => (
                <div key={s._id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs flex justify-between items-center">
                  <div>
                    <span className="font-mono font-bold text-navy-900">{s.trainNumber}</span> • Station{' '}
                    <strong>{s.currentStationCode}</strong>
                    <p className="text-slate-500 mt-0.5">{s.delayReason || 'On schedule'}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={s.runningState === 'ON_TIME' ? 'CONFIRMED' : 'WAITING'} />
                    <p className="font-mono font-bold text-amber-700 mt-1">+{s.delayMinutes}m</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="card-surface p-5 space-y-3">
              <h2 className="text-sm font-bold text-navy-900">Train-Wise Live Part 1 Occupancy</h2>
              {(occ?.trains || []).map((t) => (
                <div key={t.train._id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs flex justify-between items-center">
                  <div>
                    <p className="font-bold text-navy-900">{t.train.trainNumber} • {t.train.name}</p>
                    <p className="text-slate-500">
                      Occupied: {t.summary.occupiedSeats}/{t.summary.totalSeats} seats
                    </p>
                  </div>
                  <span className="font-mono text-base font-extrabold text-royal-700">
                    {t.summary.occupancyPercentage}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </AdminLayout>
  );
}
