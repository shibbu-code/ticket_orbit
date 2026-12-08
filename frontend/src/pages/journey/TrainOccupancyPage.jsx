import { useEffect, useState } from 'react';
import { BarChart3, Info, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { journeyApi } from '../../api/endpoints';
import { useSocket } from '../../context/SocketContext';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function TrainOccupancyPage() {
  const { socket } = useSocket();
  const [trains, setTrains] = useState([]);
  const [trainId, setTrainId] = useState('');
  const [date, setDate] = useState(tomorrowDate());
  const [occupancy, setOccupancy] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOccupancy = async (tid, d) => {
    if (!tid) return;
    setLoading(true);
    setError('');
    try {
      const res = await journeyApi.getTrainOccupancy(tid, d);
      setOccupancy(res);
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
        const init = list[0]?._id || '';
        setTrainId(init);
        if (init) loadOccupancy(init, date);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!socket || !trainId) return undefined;
    socket.emit('join:train', { trainId, journeyDate: date });
    const handler = () => loadOccupancy(trainId, date);
    socket.on('occupancyUpdated', handler);
    return () => {
      socket.emit('leave:train', { trainId, journeyDate: date });
      socket.off('occupancyUpdated', handler);
    };
  }, [socket, trainId, date]);

  const getColorHex = (color) =>
    color === 'RED' ? '#E11D48' : color === 'ORANGE' ? '#F59E0B' : '#10B981';

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">Real-Time Train Occupancy</h1>
          <p className="text-sm text-slate-600 mt-1">
            Live Part 1 seat inventory across coaches &amp; route segments (auto-refreshes via Socket.IO).
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <select
            value={trainId}
            onChange={(e) => {
              setTrainId(e.target.value);
              loadOccupancy(e.target.value, date);
            }}
            className="input-field w-auto text-xs"
          >
            {trains.map((t) => (
              <option key={t._id} value={t._id}>{t.trainNumber} — {t.name}</option>
            ))}
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              loadOccupancy(trainId, e.target.value);
            }}
            className="input-field w-auto text-xs"
          />
          <button
            type="button"
            onClick={() => loadOccupancy(trainId, date)}
            className="btn-secondary py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        </div>
      </div>

      <ErrorBanner message={error} />

      {loading ? (
        <LoadingState message="Calculating live Part 1 seat occupancy..." />
      ) : occupancy ? (
        <>
          <div className="rounded-xl border border-royal-200 bg-royal-50/70 px-4 py-3 text-xs text-navy-900 flex items-center gap-2">
            <Info className="h-4 w-4 text-royal-600 shrink-0" />
            <span>
              <strong>{occupancy.inventoryCategory}:</strong> {occupancy.dataDisclosure}
            </span>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-slate-500">Total Coaches</p>
              <p className="text-2xl font-extrabold text-navy-900 mt-1">{occupancy.summary.totalCoaches}</p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-slate-500">Total Seats</p>
              <p className="text-2xl font-extrabold text-navy-900 mt-1">{occupancy.summary.totalSeats}</p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-slate-500">Occupied Seats</p>
              <p className="text-2xl font-extrabold text-royal-700 mt-1">{occupancy.summary.occupiedSeats}</p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-slate-500">Available Seats</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">{occupancy.summary.availableSeats}</p>
            </div>
            <div className="card-surface p-5">
              <p className="text-xs font-semibold text-slate-500">Overall Occupancy</p>
              <p className="text-2xl font-extrabold font-mono text-navy-900 mt-1">
                {occupancy.summary.occupancyPercentage}%
              </p>
              <span
                className={`inline-block mt-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  occupancy.summary.indicator.color === 'RED'
                    ? 'bg-rose-100 text-rose-800'
                    : occupancy.summary.indicator.color === 'ORANGE'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {occupancy.summary.indicator.label}
              </span>
            </div>
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="card-surface p-6 space-y-4">
              <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
                <BarChart3 className="h-5 w-5 text-royal-600" />
                Coach-Wise Occupancy (%)
              </h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={occupancy.coachOccupancy}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="coachCode" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="occupancyPercentage" name="Occupancy %" radius={[6, 6, 0, 0]}>
                      {occupancy.coachOccupancy.map((entry) => (
                        <Cell key={entry.coachCode} fill={getColorHex(entry.indicator.color)} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="card-surface p-6 space-y-4">
              <h2 className="text-lg font-bold text-navy-900">Route Segment-Wise Occupancy</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={occupancy.routeSegmentOccupancy}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="segment" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="occupiedSeats" name="Occupied" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="availableSeats" name="Available" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-emerald-500" /> Green (&lt; 60%): Available
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-amber-500" /> Orange (60–84%): Limited Availability
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-rose-600" /> Red (85%+): High Occupancy
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}
