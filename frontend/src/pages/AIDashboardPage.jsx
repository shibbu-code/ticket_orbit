import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BrainCircuit,
  Calendar,
  Compass,
  Info,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { aiApi, trainsApi } from '../api/endpoints';
import { LoadingState } from '../components/LoadingState';
import { ErrorBanner } from '../components/ErrorBanner';

function offsetDate(days = 2) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function AIDashboardPage() {
  const [stations, setStations] = useState([]);
  const [historical, setHistorical] = useState(null);

  // Interactive Confirmation + WL Trend inputs
  const [wlForm, setWlForm] = useState({
    trainNumber: '22101',
    sourceStation: 'BPL',
    destinationStation: 'R',
    bookingClass: '3A',
    journeyDate: offsetDate(5),
    currentWlPosition: 15,
  });
  const [wlResult, setWlResult] = useState(null);

  // Demand & Availability Forecast inputs
  const [forecastForm, setForecastForm] = useState({
    trainNumber: '22101',
    sourceStation: 'BPL',
    destinationStation: 'NGP',
    bookingClass: '3A',
    startDate: offsetDate(1),
    daysAhead: 7,
  });
  const [demandRes, setDemandRes] = useState(null);
  const [availRes, setAvailRes] = useState(null);

  // AI Recommendation inputs
  const [recForm, setRecForm] = useState({
    sourceStation: 'NDLS',
    destinationStation: 'R',
    journeyDate: offsetDate(2),
    budget: 2800,
    preferredClass: '',
  });
  const [recRes, setRecRes] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const runConfirmationAndWL = async (form = wlForm) => {
    const res = await aiApi.predictWaitlistTrend({
      trainNumber: form.trainNumber,
      journeyDate: form.journeyDate,
      sourceStation: form.sourceStation,
      destinationStation: form.destinationStation,
      bookingClass: form.bookingClass,
      currentWlPosition: Number(form.currentWlPosition),
    });
    setWlResult(res);
  };

  const runDemandAndAvail = async (form = forecastForm) => {
    const [dem, avl] = await Promise.all([
      aiApi.predictDemand(form),
      aiApi.forecastAvailability(form),
    ]);
    setDemandRes(dem);
    setAvailRes(avl);
  };

  const runRecommendations = async (form = recForm) => {
    const res = await aiApi.getRecommendations({
      ...form,
      budget: form.budget ? Number(form.budget) : null,
    });
    setRecRes(res);
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      setError('');
      try {
        const [stList, hist] = await Promise.all([
          trainsApi.listStations(),
          aiApi.getHistoricalAnalytics(),
        ]);
        setStations(stList);
        setHistorical(hist);
        await Promise.all([
          runConfirmationAndWL(wlForm),
          runDemandAndAvail(forecastForm),
          runRecommendations(recForm),
        ]);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  if (loading) return <LoadingState message="Loading AI Prediction Hub & ML forecasts..." />;

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. AI Prediction Overview Banner */}
      <div className="rounded-2xl bg-navy-900 p-6 sm:p-8 text-white space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-royal-600/30 border border-royal-400/40 px-3 py-1 text-xs font-bold text-royal-200 mb-2">
              <BrainCircuit className="h-3.5 w-3.5" />
              Part 2: AI &amp; Intelligent Prediction Hub
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              Predictive Rail Analytics &amp; Smart Recommendations
            </h1>
            <p className="text-sm text-slate-300 mt-1">
              Scikit-learn classification &amp; regression models fused with live Part 1 MongoDB inventory.
            </p>
          </div>
          {historical?.summary && (
            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-navy-800 border border-navy-700 px-4 py-2.5">
                <p className="text-[11px] text-slate-400">Baseline Records</p>
                <p className="text-lg font-extrabold font-mono">
                  {historical.summary.total_historical_records}
                </p>
              </div>
              <div className="rounded-xl bg-navy-800 border border-navy-700 px-4 py-2.5">
                <p className="text-[11px] text-slate-400">Avg Occupancy</p>
                <p className="text-lg font-extrabold font-mono text-royal-300">
                  {historical.summary.avg_occupancy_pct}%
                </p>
              </div>
              <div className="rounded-xl bg-navy-800 border border-navy-700 px-4 py-2.5">
                <p className="text-[11px] text-slate-400">WL Clearance</p>
                <p className="text-lg font-extrabold font-mono text-emerald-400">
                  {historical.summary.wl_confirmation_rate_pct}%
                </p>
              </div>
            </div>
          )}
        </div>
        <div className="flex items-start gap-2 rounded-xl bg-navy-800/80 border border-amber-400/30 px-4 py-2.5 text-xs text-amber-200">
          <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-400" />
          <span>
            Disclosure: Predictions combine live Part 1 database metrics with a structured synthetic historical dataset (2,600 records). Forecasts are probabilistic estimates and never guarantee ticket confirmation.
          </span>
        </div>
      </div>

      <ErrorBanner message={error} />

      {/* 2 & 3. Interactive Ticket Confirmation Probability + Waiting-List Movement */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 card-surface p-6 space-y-4">
          <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-royal-600" />
            Ticket Confirmation Predictor
          </h2>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setError('');
              try {
                await runConfirmationAndWL(wlForm);
              } catch (err) {
                setError(err.message);
              }
            }}
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Train #</label>
                <select
                  value={wlForm.trainNumber}
                  onChange={(e) => setWlForm({ ...wlForm, trainNumber: e.target.value })}
                  className="input-field"
                >
                  <option value="22101">22101 — Deccan Orbit</option>
                  <option value="12061">12061 — Satpura Shatabdi</option>
                  <option value="12952">12952 — Central Rajdhani</option>
                  <option value="11078">11078 — Western Orbit</option>
                  <option value="12608">12608 — Southern Meridian</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Class</label>
                <select
                  value={wlForm.bookingClass}
                  onChange={(e) => setWlForm({ ...wlForm, bookingClass: e.target.value })}
                  className="input-field"
                >
                  <option value="1A">1A</option>
                  <option value="2A">2A</option>
                  <option value="3A">3A</option>
                  <option value="CC">CC</option>
                  <option value="SL">SL</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Source</label>
                <select
                  value={wlForm.sourceStation}
                  onChange={(e) => setWlForm({ ...wlForm, sourceStation: e.target.value })}
                  className="input-field"
                >
                  {stations.map((s) => (
                    <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Destination</label>
                <select
                  value={wlForm.destinationStation}
                  onChange={(e) => setWlForm({ ...wlForm, destinationStation: e.target.value })}
                  className="input-field"
                >
                  {stations.map((s) => (
                    <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Journey Date</label>
                <input
                  type="date"
                  value={wlForm.journeyDate}
                  onChange={(e) => setWlForm({ ...wlForm, journeyDate: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Current WL Position</label>
                <input
                  type="number"
                  min={1}
                  max={250}
                  value={wlForm.currentWlPosition}
                  onChange={(e) => setWlForm({ ...wlForm, currentWlPosition: Number(e.target.value) })}
                  className="input-field"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-primary w-full">
              Calculate Confirmation Probability
            </button>
          </form>
        </div>

        {/* Waiting-List Prediction Result & Curve */}
        <div className="lg:col-span-7 card-surface p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-navy-900">
              Waiting-List Movement &amp; Probability
            </h2>
            {wlResult && (
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  wlResult.category === 'High'
                    ? 'bg-emerald-100 text-emerald-800'
                    : wlResult.category === 'Medium'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                {wlResult.category} Probability ({wlResult.confirmation_probability}%)
              </span>
            )}
          </div>

          {wlResult && (
            <>
              <div className="grid sm:grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                  <p className="text-[11px] text-slate-500 font-semibold">Probability</p>
                  <p className="text-2xl font-extrabold font-mono text-navy-900">
                    {wlResult.confirmation_probability}%
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                  <p className="text-[11px] text-slate-500 font-semibold">Estimated Trend</p>
                  <p className="text-sm font-bold text-royal-700 mt-1">{wlResult.estimated_trend}</p>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
                  <p className="text-[11px] text-slate-500 font-semibold">Projected Final WL</p>
                  <p className="text-2xl font-extrabold font-mono text-navy-900">
                    #{wlResult.projected_final_position}
                  </p>
                </div>
              </div>

              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={wlResult.trajectory || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day_step" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="projected_wl_position"
                      name="Projected WL Position"
                      stroke="#1D4ED8"
                      fill="#DBEAFE"
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">{wlResult.disclaimer}</p>
                  <p className="text-[11px] mt-1 text-slate-600">
                    Factors: {(wlResult.influencing_factors || []).join(' ')}
                  </p>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 4 & 5. Passenger Demand Analytics & Seat Availability Forecast */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 className="text-lg font-bold text-navy-900 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-royal-600" />
              Passenger Demand &amp; Smart Seat Availability Forecast
            </h2>
            <p className="text-xs text-slate-500">
              ML forecasts of future passenger volume and vacant seat outlook (distinct from confirmed live inventory).
            </p>
          </div>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await runDemandAndAvail(forecastForm);
              } catch (err) {
                setError(err.message);
              }
            }}
            className="flex flex-wrap gap-2 items-center"
          >
            <select
              value={forecastForm.sourceStation}
              onChange={(e) => setForecastForm({ ...forecastForm, sourceStation: e.target.value })}
              className="input-field w-auto py-1.5 text-xs"
            >
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code}</option>
              ))}
            </select>
            <span className="text-xs font-bold text-slate-400">→</span>
            <select
              value={forecastForm.destinationStation}
              onChange={(e) => setForecastForm({ ...forecastForm, destinationStation: e.target.value })}
              className="input-field w-auto py-1.5 text-xs"
            >
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code}</option>
              ))}
            </select>
            <select
              value={forecastForm.bookingClass}
              onChange={(e) => setForecastForm({ ...forecastForm, bookingClass: e.target.value })}
              className="input-field w-auto py-1.5 text-xs"
            >
              <option value="1A">1A</option>
              <option value="2A">2A</option>
              <option value="3A">3A</option>
              <option value="CC">CC</option>
              <option value="SL">SL</option>
            </select>
            <button type="submit" className="btn-primary py-1.5 text-xs">
              Update Forecast
            </button>
          </form>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div>
            <h3 className="text-sm font-bold text-navy-900 mb-3">
              7-Day Predicted Passenger Demand Index
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={demandRes?.forecasts || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="day_of_week" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="predicted_passenger_demand" name="Predicted Passengers" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="demand_index" name="Demand Index (0-100)" fill="#0A192F" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-bold text-navy-900 mb-3">
              Seat Availability Forecast (Capacity: {availRes?.total_capacity || 32} seats)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={availRes?.forecasts || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="predicted_available_seats" name="Est. Vacant Seats" fill="#10B981" radius={[6, 6, 0, 0]} />
                  <Line type="monotone" dataKey="predicted_occupancy_pct" name="Predicted Occupancy %" stroke="#F59E0B" strokeWidth={2.5} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* 6 & 7. Popular Route Analysis & Historical Booking Trends */}
      {historical && (
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card-surface p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Popular Route Analysis</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={historical.popular_routes || []} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="route" type="category" width={95} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="bookings" name="Historical Bookings" fill="#2563EB" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card-surface p-6 space-y-4">
            <h2 className="text-lg font-bold text-navy-900">Historical Booking &amp; Cancellation Trends</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={historical.monthly_trends || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="total_bookings" name="Bookings" stroke="#1D4ED8" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="total_cancellations" name="Cancellations" stroke="#F59E0B" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 8. AI Recommendation Panel */}
      <div className="card-surface p-6 space-y-5">
        <div className="flex items-center gap-2">
          <Compass className="h-5 w-5 text-royal-600" />
          <h2 className="text-lg font-bold text-navy-900">AI Travel Recommendation Engine</h2>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await runRecommendations(recForm);
            } catch (err) {
              setError(err.message);
            }
          }}
          className="grid sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">From</label>
            <select
              value={recForm.sourceStation}
              onChange={(e) => setRecForm({ ...recForm, sourceStation: e.target.value })}
              className="input-field"
            >
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">To</label>
            <select
              value={recForm.destinationStation}
              onChange={(e) => setRecForm({ ...recForm, destinationStation: e.target.value })}
              className="input-field"
            >
              {stations.map((s) => (
                <option key={s.code} value={s.code}>{s.code} — {s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
              <Calendar className="h-3 w-3 inline mr-1" />
              Date
            </label>
            <input
              type="date"
              value={recForm.journeyDate}
              onChange={(e) => setRecForm({ ...recForm, journeyDate: e.target.value })}
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Max Budget (₹)</label>
            <input
              type="number"
              min={200}
              value={recForm.budget}
              onChange={(e) => setRecForm({ ...recForm, budget: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Preferred Class</label>
            <select
              value={recForm.preferredClass}
              onChange={(e) => setRecForm({ ...recForm, preferredClass: e.target.value })}
              className="input-field"
            >
              <option value="">Any Class</option>
              <option value="1A">1A</option>
              <option value="2A">2A</option>
              <option value="3A">3A</option>
              <option value="CC">CC</option>
              <option value="SL">SL</option>
            </select>
          </div>
          <button type="submit" className="btn-primary py-2.5">
            Find Best Options
          </button>
        </form>

        {recRes && (
          <div className="grid md:grid-cols-2 gap-4 pt-2">
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Top Direct Train Recommendations
              </h3>
              {recRes.recommendedTrains?.length === 0 ? (
                <p className="text-xs text-slate-500">No direct trains for this corridor — check connecting routes!</p>
              ) : (
                recRes.recommendedTrains.map((opt) => (
                  <div key={`${opt.trainId}_${opt.coachClass}`} className="rounded-xl border border-slate-200 p-4 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-navy-900">
                        {opt.trainNumber} {opt.trainName} ({opt.coachClass})
                      </span>
                      <span className="font-mono text-sm font-extrabold text-royal-700">₹{opt.fare}</span>
                    </div>
                    <p className="text-xs text-slate-600">
                      {opt.departureTime} → {opt.arrivalTime} ({opt.durationLabel}) • AI Score: <strong>{opt.aiScore}</strong>
                    </p>
                    <p className="text-xs text-emerald-700 font-medium">{opt.explanation}</p>
                    <Link
                      to={`/trains/${opt.trainId}/seats?from=${recRes.query.sourceStation}&to=${recRes.query.destinationStation}&date=${recRes.query.journeyDate}&class=${opt.coachClass}`}
                      className="inline-block text-xs font-bold text-royal-600 hover:underline pt-1"
                    >
                      Inspect Seats →
                    </Link>
                  </div>
                ))
              )}
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Smart Connecting Routes &amp; Budget Combos
              </h3>
              {recRes.connectingRoutes?.length === 0 ? (
                <p className="text-xs text-slate-500">No 1-stop connecting options needed for this corridor.</p>
              ) : (
                recRes.connectingRoutes.map((conn, idx) => (
                  <div key={idx} className="rounded-xl border border-royal-200 bg-royal-50/40 p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-royal-800 uppercase">
                        Via {conn.hubStationName} ({conn.hubStationCode})
                      </span>
                      <span className="font-mono text-sm font-extrabold text-navy-900">
                        ₹{conn.totalFare}
                      </span>
                    </div>
                    <p className="text-xs text-slate-700">{conn.explanation}</p>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      {conn.legs.map((leg, li) => (
                        <div key={li} className="rounded-lg bg-white border border-slate-200 p-2">
                          <p className="font-bold text-navy-900">{leg.trainNumber} ({leg.coachClass})</p>
                          <p className="text-slate-600">{leg.from} → {leg.to} • ₹{leg.fare}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
