import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRightLeft, Calendar, Search, Sparkles } from 'lucide-react';
import { trainsApi } from '../api/endpoints';

function tomorrowDate() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function TrainSearchPage() {
  const navigate = useNavigate();
  const [stations, setStations] = useState([]);
  const [from, setFrom] = useState('BPL');
  const [to, setTo] = useState('R');
  const [date, setDate] = useState(tomorrowDate());
  const [coachClass, setCoachClass] = useState('');
  const [trainType, setTrainType] = useState('');

  useEffect(() => {
    trainsApi.listStations().then(setStations).catch(() => {});
  }, []);

  const swapStations = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const params = new URLSearchParams({ from, to, date });
    if (coachClass) params.set('coachClass', coachClass);
    if (trainType) params.set('trainType', trainType);
    navigate(`/results?${params.toString()}`);
  };

  const popularCorridors = [
    { label: 'Bhopal → Raipur (Full Corridor)', from: 'BPL', to: 'R' },
    { label: 'Itarsi → Nagpur (Mid-Journey Showcase)', from: 'ET', to: 'NGP' },
    { label: 'Bhopal → Itarsi (Segment 1)', from: 'BPL', to: 'ET' },
    { label: 'New Delhi → Nagpur (Rajdhani)', from: 'NDLS', to: 'NGP' },
    { label: 'Bengaluru → Chennai', from: 'SBC', to: 'MAS' },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-navy-900">Search Trains &amp; Segments</h1>
        <p className="text-sm text-slate-600 mt-1">
          Find direct trains or mid-journey vacant segments across our smart rail network.
        </p>
      </div>

      <div className="card-surface p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid sm:grid-cols-11 gap-3 items-end">
            <div className="sm:col-span-5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Boarding Station
              </label>
              <select value={from} onChange={(e) => setFrom(e.target.value)} className="input-field">
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1 flex justify-center">
              <button
                type="button"
                onClick={swapStations}
                className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-slate-600 hover:bg-royal-50 hover:text-royal-600"
                title="Swap stations"
              >
                <ArrowRightLeft className="h-4 w-4" />
              </button>
            </div>

            <div className="sm:col-span-5">
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Destination Station
              </label>
              <select value={to} onChange={(e) => setTo(e.target.value)} className="input-field">
                {stations.map((s) => (
                  <option key={s.code} value={s.code}>
                    {s.code} — {s.name} ({s.city})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                <Calendar className="h-3.5 w-3.5 inline mr-1" />
                Journey Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Coach Class (Optional)
              </label>
              <select
                value={coachClass}
                onChange={(e) => setCoachClass(e.target.value)}
                className="input-field"
              >
                <option value="">All Classes</option>
                <option value="1A">First AC (1A)</option>
                <option value="2A">AC 2-Tier (2A)</option>
                <option value="3A">AC 3-Tier (3A)</option>
                <option value="CC">AC Chair Car (CC)</option>
                <option value="SL">Sleeper (SL)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                Train Type (Optional)
              </label>
              <select
                value={trainType}
                onChange={(e) => setTrainType(e.target.value)}
                className="input-field"
              >
                <option value="">All Train Types</option>
                <option value="RAJDHANI">Rajdhani</option>
                <option value="SHATABDI">Shatabdi</option>
                <option value="SUPERFAST">Superfast</option>
                <option value="EXPRESS">Express</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn-primary w-full py-3.5 text-base">
            <Search className="h-5 w-5" />
            Search Trains &amp; Dynamic Availability
          </button>
        </form>
      </div>

      {/* Quick Presets */}
      <div className="card-surface p-6">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 flex items-center gap-2 mb-4">
          <Sparkles className="h-4 w-4 text-royal-600" />
          Popular Demo Corridors &amp; Mid-Journey Tests
        </h2>
        <div className="flex flex-wrap gap-2.5">
          {popularCorridors.map((c) => (
            <button
              key={c.label}
              type="button"
              onClick={() => navigate(`/results?from=${c.from}&to=${c.to}&date=${date}`)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-navy-900 hover:border-royal-400 hover:bg-royal-50 transition"
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
