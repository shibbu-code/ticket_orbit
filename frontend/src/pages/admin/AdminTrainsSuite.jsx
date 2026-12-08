import { useEffect, useState } from 'react';
import { Plus, PowerOff, Search, TrainFront } from 'lucide-react';
import { adminApi } from '../../api/endpoints';
import { AdminLayout } from '../../components/AdminLayout';
import { LoadingState } from '../../components/LoadingState';
import { ErrorBanner } from '../../components/ErrorBanner';
import { StatusBadge } from '../../components/StatusBadge';

export function AdminTrainsPage() {
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [newTrain, setNewTrain] = useState({
    trainNumber: '',
    name: '',
    type: 'SUPERFAST',
    baseFarePerKm: 1.3,
    fromCode: 'BPL',
    midCode: 'ET',
    toCode: 'NGP',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [tRes, sList] = await Promise.all([
        adminApi.listTrains({ q }),
        adminApi.listStations(),
      ]);
      setTrains(tRes.trains || []);
      setStations(sList || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.createTrain({
        trainNumber: newTrain.trainNumber,
        name: newTrain.name,
        type: newTrain.type,
        baseFarePerKm: Number(newTrain.baseFarePerKm),
        stops: [
          { stationCode: newTrain.fromCode, departureTime: '07:00', distanceKm: 0, platform: 1 },
          { stationCode: newTrain.midCode, arrivalTime: '08:30', departureTime: '08:35', distanceKm: 95, platform: 2 },
          { stationCode: newTrain.toCode, arrivalTime: '12:45', distanceKm: 390, platform: 3 },
        ],
      });
      setNewTrain({ ...newTrain, trainNumber: '', name: '' });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleActive = async (t) => {
    try {
      if (t.isActive) {
        await adminApi.deactivateTrain(t._id);
      } else {
        await adminApi.updateTrain(t._id, { isActive: true });
      }
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-navy-900">Train Management (Demo Data)</h1>
          <p className="text-xs text-slate-600 mt-1">Create, update, search, and activate/deactivate demo trains and routes.</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search train # or name"
            className="input-field w-52 text-xs"
          />
          <button type="submit" className="btn-secondary py-2 text-xs">
            <Search className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>

      <ErrorBanner message={error} />

      <div className="card-surface p-5 space-y-3">
        <h2 className="text-sm font-bold text-navy-900 flex items-center gap-1.5">
          <Plus className="h-4 w-4 text-royal-600" />
          Add New Demo Train &amp; Route
        </h2>
        <form onSubmit={handleCreate} className="grid sm:grid-cols-3 lg:grid-cols-7 gap-2.5 items-end">
          <input
            type="text"
            required
            placeholder="Train # (e.g. 22999)"
            value={newTrain.trainNumber}
            onChange={(e) => setNewTrain({ ...newTrain, trainNumber: e.target.value })}
            className="input-field text-xs"
          />
          <input
            type="text"
            required
            placeholder="Train Name"
            value={newTrain.name}
            onChange={(e) => setNewTrain({ ...newTrain, name: e.target.value })}
            className="input-field text-xs lg:col-span-2"
          />
          <select
            value={newTrain.fromCode}
            onChange={(e) => setNewTrain({ ...newTrain, fromCode: e.target.value })}
            className="input-field text-xs"
          >
            {stations.map((s) => (
              <option key={s.code} value={s.code}>From {s.code}</option>
            ))}
          </select>
          <select
            value={newTrain.midCode}
            onChange={(e) => setNewTrain({ ...newTrain, midCode: e.target.value })}
            className="input-field text-xs"
          >
            {stations.map((s) => (
              <option key={s.code} value={s.code}>Via {s.code}</option>
            ))}
          </select>
          <select
            value={newTrain.toCode}
            onChange={(e) => setNewTrain({ ...newTrain, toCode: e.target.value })}
            className="input-field text-xs"
          >
            {stations.map((s) => (
              <option key={s.code} value={s.code}>To {s.code}</option>
            ))}
          </select>
          <button type="submit" className="btn-primary py-2 text-xs">
            Create Train
          </button>
        </form>
      </div>

      {loading ? (
        <LoadingState message="Loading demo trains..." />
      ) : (
        <div className="card-surface overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                <th className="p-3">Train</th>
                <th className="p-3">Type</th>
                <th className="p-3">Route</th>
                <th className="p-3">Coaches</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trains.map((t) => (
                <tr key={t._id}>
                  <td className="p-3 font-bold text-navy-900">
                    <span className="font-mono bg-navy-900 text-white px-2 py-0.5 rounded mr-2">{t.trainNumber}</span>
                    {t.name}
                  </td>
                  <td className="p-3">{t.type}</td>
                  <td className="p-3">{t.stops.map((s) => s.stationCode).join(' → ')}</td>
                  <td className="p-3">{t.coaches.length} coaches ({t.classes.join(', ')})</td>
                  <td className="p-3">
                    <StatusBadge status={t.isActive ? 'CONFIRMED' : 'CANCELLED'} />
                  </td>
                  <td className="p-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleToggleActive(t)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold hover:bg-slate-50"
                    >
                      <PowerOff className="h-3.5 w-3.5" />
                      {t.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminRoutesStationsPage() {
  const [stations, setStations] = useState([]);
  const [trains, setTrains] = useState([]);
  const [form, setForm] = useState({ code: '', name: '', city: '', state: '', platformsCount: 4 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const [sList, tRes] = await Promise.all([adminApi.listStations(), adminApi.listTrains()]);
      setStations(sList);
      setTrains(tRes.trains || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAddStation = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.createStation(form);
      setForm({ code: '', name: '', city: '', state: '', platformsCount: 4 });
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <AdminLayout>
      <h1 className="text-2xl font-extrabold text-navy-900">Route &amp; Station Management</h1>
      <ErrorBanner message={error} />

      <div className="card-surface p-5 space-y-3">
        <h2 className="text-sm font-bold text-navy-900">Register Demo Station</h2>
        <form onSubmit={handleAddStation} className="grid sm:grid-cols-5 gap-2.5">
          <input required placeholder="Code (e.g. GWL)" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} className="input-field text-xs" />
          <input required placeholder="Station Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-field text-xs" />
          <input required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="input-field text-xs" />
          <input required placeholder="State" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} className="input-field text-xs" />
          <button type="submit" className="btn-primary py-2 text-xs">Add Station</button>
        </form>
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-bold text-navy-900">Stations Directory ({stations.length})</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {stations.map((s) => (
                <div key={s._id} className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs flex justify-between">
                  <span><strong className="font-mono">{s.code}</strong> — {s.name} ({s.city}, {s.state})</span>
                  <span className="text-slate-500">{s.platformsCount} PFs</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card-surface p-5 space-y-3">
            <h2 className="text-sm font-bold text-navy-900">Train Route Schedules</h2>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {trains.map((t) => (
                <div key={t._id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs">
                  <p className="font-bold text-navy-900">{t.trainNumber} • {t.name}</p>
                  <p className="text-slate-600 mt-1">
                    {t.stops.map((s) => `${s.stationCode}(${s.departureTime || s.arrivalTime})`).join(' → ')}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}

export function AdminCoachesSeatsPage() {
  const [trains, setTrains] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCoaches = async (id) => {
    setLoading(true);
    try {
      const res = await adminApi.getTrainCoaches(id);
      setDetail(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    adminApi.listTrains().then((res) => {
      setTrains(res.trains || []);
      const first = res.trains?.[0]?._id;
      if (first) {
        setSelectedId(first);
        loadCoaches(first);
      } else {
        setLoading(false);
      }
    });
  }, []);

  return (
    <AdminLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-extrabold text-navy-900 flex items-center gap-2">
          <TrainFront className="h-6 w-6 text-royal-600" />
          Coach &amp; Seat Configuration
        </h1>
        <select
          value={selectedId}
          onChange={(e) => {
            setSelectedId(e.target.value);
            loadCoaches(e.target.value);
          }}
          className="input-field w-auto text-xs"
        >
          {trains.map((t) => (
            <option key={t._id} value={t._id}>{t.trainNumber} — {t.name}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : detail ? (
        <div className="space-y-4">
          {detail.coaches.map((c) => {
            const cSeats = detail.seats.filter((s) => String(s.coach) === String(c._id));
            return (
              <div key={c._id} className="card-surface p-5 space-y-3">
                <div className="flex justify-between items-center">
                  <h2 className="text-sm font-bold text-navy-900">
                    Coach {c.coachCode} • Class {c.coachClass}
                  </h2>
                  <span className="text-xs text-slate-500">
                    {c.totalSeats} seats • {c.fareMultiplier}x base fare
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {cSeats.map((s) => (
                    <span
                      key={s._id}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-navy-900"
                    >
                      {s.seatLabel} ({s.berthType})
                    </span>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : null}
    </AdminLayout>
  );
}
